using System.Data;
using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using MimeKit;
using Serenity;
using Serenity.Data;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>What customers are told about their orders, in which words, and that only the live server ever tells them.</summary>
public sealed class CustomerNoticeTests(AdminServer server)
{
    private const string Customer = "customer@example.org";

    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Each_step_of_an_order_writes_to_its_customer_in_the_language_of_the_customer()
    {
        await using var shop = await Shop.OpenAsync("Production");
        await using var post = new MailServerForTests();
        await shop.TurnMailOnAsync(post.Port);
        var order = await shop.OrderAsync(Customer, "en", 5);

        await shop.StepAsync(order, "Confirm");
        await shop.StepAsync(order, "StepBack");
        Assert.Equal("order.confirmed cancelled", await shop.LettersAsync(order));
        await shop.StepAsync(order, "Confirm");
        // It waits, so that a mistake can be taken back.
        await shop.SendAsync();
        Assert.Empty(post.Letters);

        await shop.StepAsync(order, "StartPacking");
        await shop.StepAsync(order, "Ship", 2);
        await shop.StepAsync(order, "Cancel", 1);
        await shop.StepAsync(order, "Ship", 2);
        await shop.StepAsync(order, "Deliver");
        await shop.StepAsync(order, "ExpectReturn", 1);
        await shop.StepAsync(order, "ReceiveReturn");
        await shop.StepAsync(order, "InspectReturn", 1);
        await shop.StepAsync(order, "ApproveReturn");
        await shop.StepAsync(order, "ExpectReturn", 1);
        await shop.StepAsync(order, "RefuseReturn");
        Assert.Equal("order.confirmed, order.partShipped, order.partCancelled, order.shipped, order.delivered, order.returnRequested, order.returnApproved, order.returnRequested, order.returnRefused",
            await shop.Database.ReadAsync<string>("""SELECT string_agg("Kind", ', ' ORDER BY "MailMessageId") FROM "MailMessages" WHERE "CancelledDate" IS NULL"""));

        await shop.SendAsync();
        await shop.EventuallyAsync("""SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 9);
        var letters = post.Letters.Select(Read).ToList();
        Assert.All(letters, letter => Assert.Equal(Customer, letter.To.Mailboxes.Single().Address));
        var first = letters.Single(letter => letter.Subject == $"Your order {order} is confirmed");
        Assert.Contains("Hello Sami", first.TextBody!, StringComparison.Ordinal);
        Assert.Contains("\u2068Chair\u2069 × 5", first.TextBody!, StringComparison.Ordinal);
        Assert.Contains("57.50 SAR", first.TextBody!, StringComparison.Ordinal);
        Assert.Contains("dir=\"ltr\"", first.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("× 1", letters.Single(letter => letter.Subject == $"Part of your order {order} was cancelled").TextBody, StringComparison.Ordinal);
        // A reason that somebody types is for the house.
        Assert.DoesNotContain(letters, letter => letter.TextBody!.Contains("secret reason", StringComparison.Ordinal));
        letters.ForEach(letter => letter.Dispose());
    }

    [Fact]
    public async Task A_cancelled_order_is_told_once_and_a_draft_or_an_order_without_an_address_never()
    {
        await using var shop = await Shop.OpenAsync("Production");
        var order = await shop.OrderAsync(Customer, "ar", 2);
        await shop.StepAsync(order, "Confirm");
        await shop.StepAsync(order, "Cancel");
        Assert.Equal("order.confirmed cancelled, order.cancelled waiting", await shop.LettersAsync(order));
        Assert.Equal($"أُلغي طلبك رقم {order}", await shop.Database.ReadAsync<string>("""SELECT "Subject" FROM "MailMessages" WHERE "Kind" = 'order.cancelled'"""));

        var draft = await shop.OrderAsync(Customer, "ar", 1);
        await shop.StepAsync(draft, "Cancel");
        Assert.Null(await shop.LettersAsync(draft));
        var silent = await shop.OrderAsync(null, "ar", 1);
        await shop.StepAsync(silent, "Confirm");
        Assert.Null(await shop.LettersAsync(silent));
    }

    /// <summary>The owner, 2026-12-23: "Do not send messages to real customers in staging." It holds with a mail server that works and is turned on.</summary>
    [Theory, InlineData("Staging"), InlineData("Development")]
    public async Task Nothing_leaves_for_a_customer_from_a_server_that_is_not_live(string environment)
    {
        await using var database = await TestDatabase.CreateAsync();
        await using var post = new MailServerForTests();
        // A letter that the live server wrote and did not send yet. Then its database is copied to the other server.
        int old;
        await using (var live = await Shop.OpenAsync("Production", database))
        {
            old = await live.OrderAsync(Customer, "ar", 1);
            await live.StepAsync(old, "Confirm");
            Assert.Equal("order.confirmed waiting", await live.LettersAsync(old));
        }
        await using (var shop = await Shop.OpenAsync(environment, database, isNew: false))
        {
            await shop.TurnMailOnAsync(post.Port);
            var order = await shop.OrderAsync(Customer, "ar", 2);
            foreach (var step in new[] { "Confirm", "StartPacking", "Ship", "Deliver" })
                await shop.StepAsync(order, step, step == "Ship" ? 2 : null);
            Assert.Equal("order.confirmed held, order.shipped held, order.delivered held", await shop.LettersAsync(order));

            await database.ReadAsync<int>("""UPDATE "MailMessages" SET "NextTryDate" = now()""");
            // The mail server works: a letter to a colleague arrives.
            using (var connection = shop.Connection())
                shop.Get<MailOutbox>().Add(connection, new("staff", 1, "colleague@example.com", null, "For the house", new("en", ["Hello"])));
            await shop.SendAsync();
            await shop.EventuallyAsync("""SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 1);
            Assert.DoesNotContain(Customer, Assert.Single(post.Letters), StringComparison.Ordinal);
            Assert.Equal("order.confirmed held", await shop.LettersAsync(old));
            Assert.Equal(0L, await database.ReadAsync<long>("""SELECT count(*) FROM "MailMessages" WHERE "IsToCustomer" AND ("ProtectedContent" IS NOT NULL OR "Tries" > 0)"""));
            Assert.Contains("محجوبة عن العميل", WebUtility.HtmlDecode(await shop.Admin.GetStringAsync(new Uri($"/orders/{order}/messages", UriKind.Relative), Cancel)), StringComparison.Ordinal);
        }
        // What was held stays so, also when this database goes live one day.
        await using var again = await Shop.OpenAsync("Production", database, isNew: false);
        await again.SendAsync();
        Assert.Single(post.Letters);
    }

    /// <summary>.NET calls a server live when nobody says what it is. A forgotten line in its setup must not write to customers.</summary>
    [Theory, InlineData(false), InlineData(true, "--environment=Production"), InlineData(false, "--environment=Staging"), InlineData(false, "--environment=")]
    public void Only_a_server_that_was_named_live_reaches_customers(bool expected, params string[] arguments)
    {
        Assert.Null(Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT"));
        var builder = WebApplication.CreateBuilder(arguments);
        builder.Services.AddSingleton<CustomerReach>();
        using var services = builder.Services.BuildServiceProvider();
        Assert.Equal(expected, services.GetRequiredService<CustomerReach>().IsOpen);
    }

    /// <summary>A mail server may look at a letter for a while before it says that it took it. Whoever hangs up then sends it again later.</summary>
    [Fact]
    public async Task A_letter_that_is_on_its_way_ends_before_the_server_stops_and_is_not_sent_twice()
    {
        await using var shop = await Shop.OpenAsync("Production");
        await using var post = new MailServerForTests();
        await shop.TurnMailOnAsync(post.Port);
        var order = await shop.OrderAsync(Customer, "en", 1);
        await shop.StepAsync(order, "Confirm");
        await shop.StepAsync(order, "Cancel");
        using var stop = new CancellationTokenSource();
        post.BeforeAnswer = async () =>
        {
            await stop.CancelAsync();
            await Task.Delay(TimeSpan.FromSeconds(21), Cancel);
        };
        await shop.Get<MailDelivery>().SendDueAsync(stop.Token);
        await shop.EventuallyAsync("""SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL AND "Tries" = 1""", 1);
        Assert.Single(post.Letters);
    }

    /// <summary>If the server dies between sending and writing that down, the letter goes again. Mail programs show one of two with the same mark.</summary>
    [Fact]
    public async Task A_letter_that_goes_again_carries_the_same_mark()
    {
        await using var shop = await Shop.OpenAsync("Production");
        await using var post = new MailServerForTests();
        await shop.TurnMailOnAsync(post.Port);
        for (var i = 0; i < 2; i++)
        {
            var order = await shop.OrderAsync(Customer, "en", 1);
            await shop.StepAsync(order, "Confirm");
            await shop.StepAsync(order, "Cancel");
        }
        var content = await shop.Database.ReadAsync<string>("""SELECT "ProtectedContent" FROM "MailMessages" WHERE "CancelledDate" IS NULL LIMIT 1""");
        for (var i = 1; i <= 2; i++)
        {
            await shop.SendAsync();
            await shop.EventuallyAsync("""SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 2);
            Assert.Equal(2 * i, post.Letters.Count);
            await shop.Database.ReadAsync<int>($"""UPDATE "MailMessages" SET "SentDate" = NULL, "NextTryDate" = now(), "ProtectedContent" = '{content}' WHERE "CancelledDate" IS NULL RETURNING 1""");
        }
        var marks = post.Letters.Select(letter =>
        {
            using var read = Read(letter);
            Assert.EndsWith("@example.com", read.MessageId, StringComparison.Ordinal);
            return read.MessageId;
        }).ToList();
        Assert.Equal(2, marks.Distinct().Count());
        Assert.Equal(marks[..2].Order(StringComparer.Ordinal), marks[2..].Order(StringComparer.Ordinal));
    }

    /// <summary>The letter is taken. A server that says nothing more must not hold up the others, or let it go again.</summary>
    [Fact]
    public async Task A_mail_server_that_falls_silent_after_a_letter_does_not_stop_the_outbox()
    {
        await using var shop = await Shop.OpenAsync("Production");
        await using var post = new MailServerForTests { SaysGoodbye = false };
        await shop.TurnMailOnAsync(post.Port);
        var order = await shop.OrderAsync(Customer, "en", 1);
        await shop.StepAsync(order, "Confirm");
        await shop.StepAsync(order, "Cancel");
        await shop.SendAsync().WaitAsync(TimeSpan.FromSeconds(30), Cancel);
        await shop.EventuallyAsync("""SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 1);
        Assert.Single(post.Letters);
    }

    [Fact]
    public async Task A_letter_that_was_leaving_while_the_address_changed_says_where_it_went()
    {
        await using var shop = await Shop.OpenAsync("Production");
        await using var post = new MailServerForTests();
        await shop.TurnMailOnAsync(post.Port);
        var order = await shop.OrderAsync(Customer, "en", 1);
        await shop.StepAsync(order, "Confirm");
        await shop.StepAsync(order, "Cancel");
        post.BeforeAnswer = () => shop.PostAsync($"/orders/{order}/messages", ("email", "right@example.org"), ("language", "en"));
        await shop.SendAsync();
        await shop.EventuallyAsync("""SELECT count(*) FROM "MailMessages" WHERE "SentDate" IS NOT NULL""", 1);
        Assert.Contains(Customer, Assert.Single(post.Letters), StringComparison.Ordinal);
        Assert.Equal(Customer, await shop.Database.ReadAsync<string>("""SELECT "ToAddress" FROM "MailMessages" WHERE "SentDate" IS NOT NULL"""));
    }

    /// <summary>WhatsApp and SMS come later. A channel that says nothing about being held is not even asked on staging.</summary>
    [Theory, InlineData("Staging", 0), InlineData("Production", 1)]
    public async Task Another_channel_joins_with_a_row_and_is_not_used_on_staging(string environment, int expected)
    {
        var other = new OtherChannel();
        await using var shop = await Shop.OpenAsync(environment, channel: other);
        await shop.Database.ReadAsync<int>("""INSERT INTO "CustomerNotices" ("Kind", "Channel", "IsOn") VALUES ('order.confirmed', 'other', true) RETURNING 1""");
        var order = await shop.OrderAsync(Customer, "en", 3);
        await shop.StepAsync(order, "Confirm");
        Assert.Equal(expected, other.Messages.Count);
        if (expected == 1)
            Assert.Equal(("Sami", $"{order}", "34.50 SAR"), (other.Messages[0].Values["customer"], other.Messages[0].Values["order"], other.Messages[0].Values["total"]));
        Assert.Contains("order.confirmed other", await shop.Admin.GetStringAsync(new Uri("/settings/customer-notices", UriKind.Relative), Cancel), StringComparison.Ordinal);
    }

    [Fact]
    public async Task What_is_told_and_its_words_are_set_on_a_page_and_every_change_is_in_the_log()
    {
        await using var shop = await Shop.OpenAsync("Production");
        Assert.Equal(CustomerNoticeKinds.All.Select(kind => kind.Key).Order(StringComparer.Ordinal), (await shop.Database.ReadAsync<string>("""SELECT string_agg("Kind", ' ') FROM "CustomerNotices" """))!.Split(' ').Order(StringComparer.Ordinal));
        const string all = "/settings/customer-notices", one = all + "/order.confirmed/email";
        (string, string)[] own = [("ArabicSubject", "طلبك {order} عندنا"), ("ArabicText", "أهلًا {customer}\r\n{goods}"), ("EnglishSubject", ""), ("EnglishText", "")];

        Assert.Equal(HttpStatusCode.BadRequest, await shop.PostAsync(one, ("ArabicSubject", "{amount}")));
        Assert.Equal(HttpStatusCode.BadRequest, await shop.PostAsync(one, ("ArabicSubject", "{goods}")));
        Assert.Equal(HttpStatusCode.BadRequest, await shop.PostAsync(one, ("EnglishText", new string('x', 2001))));
        Assert.Equal(HttpStatusCode.OK, await shop.PostAsync(one, [.. own, ("preview", "true")]));
        Assert.Equal(0L, await shop.Database.ReadAsync<long>("""SELECT count(*) FROM "CustomerNotices" WHERE "ArabicText" IS NOT NULL OR "ArabicSubject" IS NOT NULL"""));
        Assert.Equal(HttpStatusCode.OK, await shop.PostAsync(one, own));

        var order = await shop.OrderAsync(Customer, "ar", 1, "{total} <b>");
        await shop.StepAsync(order, "Confirm");
        Assert.Equal($"طلبك {order} عندنا", await shop.Database.ReadAsync<string>("""SELECT "Subject" FROM "MailMessages" """));
        // Braces in the name of a customer are only a name.
        Assert.Equal("أهلًا {total} <b>|• \u2068كرسي\u2069 × 1", string.Join('|', shop.Get<MailOutbox>().Open(await shop.Database.ReadAsync<string>("""SELECT "ProtectedContent" FROM "MailMessages" """) ?? "")!.Paragraphs));

        // The original text is not stored as a text of one's own.
        var notices = shop.Get<CustomerNotices>();
        await shop.PostAsync(one, ("ArabicSubject", notices.DefaultSubject(CustomerNoticeKinds.Confirmed, "ar")), ("ArabicText", notices.DefaultText(CustomerNoticeKinds.Confirmed, "ar").ReplaceLineEndings("\r\n")));
        Assert.Equal(0L, await shop.Database.ReadAsync<long>("""SELECT count(*) FROM "CustomerNotices" WHERE num_nonnulls("ArabicSubject", "ArabicText", "EnglishSubject", "EnglishText") > 0"""));

        // Only this one stays on.
        await shop.PostAsync(all, ("on", "order.shipped email"));
        Assert.Equal("order.shipped", await shop.Database.ReadAsync<string>("""SELECT string_agg("Kind", ' ') FROM "CustomerNotices" WHERE "IsOn" """));
        var quiet = await shop.OrderAsync(Customer, "ar", 1);
        await shop.StepAsync(quiet, "Confirm");
        Assert.Null(await shop.LettersAsync(quiet));
        Assert.Equal(12L, await shop.Database.ReadAsync<long>("""SELECT count(*) FROM "AuditEntries" WHERE "RecordType" = 'Sales.CustomerNotice'"""));
    }

    [Fact]
    public async Task A_wrong_address_is_put_right_on_the_order_and_what_waits_follows_it()
    {
        await using var shop = await Shop.OpenAsync("Production");
        var order = await shop.OrderAsync(Customer, "ar", 1);
        await shop.StepAsync(order, "Confirm");
        var page = $"/orders/{order}/messages";
        Assert.Equal(HttpStatusCode.BadRequest, await shop.PostAsync(page, ("email", "nobody"), ("language", "ar")));
        Assert.Equal(HttpStatusCode.BadRequest, await shop.PostAsync(page, ("email", Customer), ("language", "fr")));
        Assert.Equal(HttpStatusCode.OK, await shop.PostAsync(page, ("email", "right@example.org"), ("language", "en")));
        Assert.Equal("right@example.org", await shop.Database.ReadAsync<string>("""SELECT "ToAddress" FROM "MailMessages" WHERE "CancelledDate" IS NULL"""));
        Assert.Contains("right@example.org", await shop.Database.ReadAsync<string>($"""SELECT string_agg("Changes"::text, '') FROM "AuditEntries" WHERE "RecordType" = 'Sales.Order' AND "RecordId" = '{order}'"""), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.OK, await shop.PostAsync(page, ("email", ""), ("language", "en")));
        Assert.Equal("order.confirmed cancelled", await shop.LettersAsync(order));
        Assert.Equal(HttpStatusCode.NotFound, await shop.PostAsync("/orders/999999/messages", ("email", ""), ("language", "en")));
    }

    /// <summary>A part of a draft can be cancelled before it is confirmed. The customer reads what is to be paid, not what was once in the draft.</summary>
    [Fact]
    public async Task The_confirmation_names_the_total_without_what_was_cancelled_in_the_draft()
    {
        await using var shop = await Shop.OpenAsync("Production");
        var order = await shop.OrderAsync(Customer, "en", 5);
        await shop.StepAsync(order, "Cancel", 2);
        await shop.StepAsync(order, "Confirm");
        var letter = string.Join('|', shop.Get<MailOutbox>().Open(await shop.Database.ReadAsync<string>("""SELECT "ProtectedContent" FROM "MailMessages" """) ?? "")!.Paragraphs);
        Assert.Contains("\u2068Chair\u2069 × 3", letter, StringComparison.Ordinal);
        Assert.Contains("34.50 SAR", letter, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Who_only_reads_orders_changes_no_address_and_no_notice()
    {
        using var reader = await server.WithRightsAsync("notice-reader", OrderPermissions.All);
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        var order = await server.Database.ReadAsync<int>("""INSERT INTO "Orders" ("CustomerName", "OrderDate", "Payment", "Total", "InsertDate", "InsertUserId") VALUES ('قارئ', now(), 'cash', 1, now(), 0) RETURNING "OrderId" """);
        Assert.DoesNotContain("name=\"email\"", await reader.GetStringAsync(new Uri($"/orders/{order}/messages", UriKind.Relative), Cancel), StringComparison.Ordinal);
        using var changed = await AdminServer.PostAsync(reader, $"/orders/{order}/messages", ("email", Customer), ("language", "ar"));
        Assert.Equal(HttpStatusCode.Forbidden, changed.StatusCode);
        using var settings = await reader.GetAsync(new Uri("/settings/customer-notices", UriKind.Relative), Cancel);
        Assert.Equal(HttpStatusCode.Forbidden, settings.StatusCode);
        // The draft form refuses it too.
        using var draft = await AdminServer.CallAsync(admin, "/Services/Sales/Order/SaveDraft", JsonSerializer.Serialize(new { RequestId = Guid.NewGuid(), CustomerName = "x", CustomerEmail = "nobody", Payment = "card" }));
        Assert.Contains("WrongCustomerEmail", await draft.Content.ReadAsStringAsync(Cancel), StringComparison.Ordinal);
    }

    private static MimeMessage Read(string letter)
    {
        using var stream = new MemoryStream(Encoding.Latin1.GetBytes(letter));
        return MimeMessage.Load(stream, Cancel);
    }

    private sealed class OtherChannel : ICustomerChannel
    {
        public List<CustomerMessage> Messages { get; } = [];
        public string Key => "other";
        public LocalText Name => CustomerNoticeTexts.Email;
        public string? ReachedAt(CustomerContact contact) => "0500000000";
        public void Put(IDbConnection connection, CustomerMessage message) => Messages.Add(message);
    }

    /// <summary>A server of its own with one product, in the environment that a test wants.</summary>
    private sealed class Shop : IAsyncDisposable
    {
        private bool ownsDatabase;
        private WebApplicationFactory<Program> factory = null!;
        private int product;

        public TestDatabase Database { get; private set; } = null!;
        public HttpClient Admin { get; private set; } = null!;

        public static async Task<Shop> OpenAsync(string environment, TestDatabase? database = null, bool isNew = true, ICustomerChannel? channel = null)
        {
            var shop = new Shop { ownsDatabase = database is null, Database = database ?? await TestDatabase.CreateAsync() };
            shop.factory = AdminServer.For(shop.Database.ConnectionString, migrate: true).WithWebHostBuilder(host => host.UseEnvironment(environment).ConfigureTestServices(services =>
            {
                if (channel is not null)
                    services.AddSingleton(channel);
            }));
            if (isNew)
                shop.Get<FirstAdministrator>().Create(AdminServer.Administrator, AdminServer.Password);
            shop.Admin = shop.factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
            shop.Admin.DefaultRequestHeaders.Add("Accept", "text/html");
            using var answer = await AdminServer.SignInAsync(shop.Admin, AdminServer.Administrator, AdminServer.Password);
            Assert.Equal(HttpStatusCode.Redirect, answer.StatusCode);
            if (isNew)
            {
                var category = (await shop.AskAsync("Sales/Category/Create", new { Entity = new { ArabicName = "أثاث" } })).GetProperty("EntityId").GetInt32();
                await shop.AskAsync("Sales/Product/Create", new { Entity = new { Code = "FU-1001", ArabicName = "كرسي", EnglishName = "Chair", CategoryId = category, Price = 10, OpeningStock = 100, Status = "active" } });
            }
            shop.product = await shop.Database.ReadAsync<int>("""SELECT "ProductId" FROM "Products" """);
            return shop;
        }

        public T Get<T>() where T : notnull => factory.Services.GetRequiredService<T>();

        public IDbConnection Connection() => Get<ISqlConnections>().NewFor<MailSettingsRow>();

        public Task<int> SendAsync() => Get<MailDelivery>().SendDueAsync(Cancel);

        public async Task TurnMailOnAsync(int port) =>
            Assert.Equal(HttpStatusCode.OK, await PostAsync("/settings/mail", ("IsOn", "true"), ("Host", "127.0.0.1"), ("Port", $"{port}"), ("Security", "none"), ("FromAddress", "lozema@example.com"), ("current", AdminServer.Password)));

        public async Task<HttpStatusCode> PostAsync(string path, params (string Name, string Value)[] fields)
        {
            using var answer = await AdminServer.PostAsync(Admin, path, fields);
            return answer.StatusCode;
        }

        public async Task<int> OrderAsync(string? email, string language, int quantity, string customer = "Sami") => (await AskAsync("Sales/Order/SaveDraft", new
        {
            RequestId = Guid.NewGuid(), CustomerName = customer, CustomerEmail = email, CustomerLanguage = language, Payment = "card", Lines = new[] { new { ProductId = product, Quantity = quantity } },
        })).GetProperty("OrderId").GetInt32();

        /// <summary>The next step of an order, about its latest shipment or return.</summary>
        public async Task StepAsync(int order, string step, int? quantity = null)
        {
            var by = CultureInfo.InvariantCulture;
            var version = await Database.ReadAsync<int>(string.Create(by, $"""SELECT "Version" FROM "Orders" WHERE "OrderId" = {order}"""));
            var line = await Database.ReadAsync<long>(string.Create(by, $"""SELECT "OrderLineId" FROM "OrderLines" WHERE "OrderId" = {order}"""));
            await AskAsync($"Sales/Order/{step}", new
            {
                RequestId = Guid.NewGuid(), OrderId = order, Version = version, Reason = "secret reason",
                WarehouseId = await Database.ReadAsync<int>("""SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault" """),
                ShipmentId = await Database.ReadAsync<int?>(string.Create(by, $"""SELECT max("ShipmentId") FROM "Shipments" WHERE "OrderId" = {order}""")),
                ReturnId = await Database.ReadAsync<int?>(string.Create(by, $"""SELECT max("ReturnId") FROM "Returns" WHERE "OrderId" = {order}""")),
                Lines = quantity is int some ? new[] { new { OrderLineId = line, Quantity = some } } : null,
            });
        }

        /// <summary>Each letter about an order with its state, or null.</summary>
        public Task<string?> LettersAsync(int order) => Database.ReadAsync<string?>(string.Create(CultureInfo.InvariantCulture,
            $"""SELECT string_agg("Kind" || ' ' || ({MailOutbox.StateOf}), ', ' ORDER BY "MailMessageId") FROM "MailMessages" WHERE "RecordId" = {order} AND "Kind" LIKE 'order.%'"""));

        /// <summary>The server sends by itself too, so a letter may be on its way when the test looks.</summary>
        public async Task EventuallyAsync(string query, long expected)
        {
            for (var i = 0; i < 50 && await Database.ReadAsync<long>(query) != expected; i++)
                await Task.Delay(100, Cancel);
            Assert.Equal(expected, await Database.ReadAsync<long>(query));
        }

        private async Task<JsonElement> AskAsync(string service, object request)
        {
            using var answer = await AdminServer.CallAsync(Admin, "/Services/" + service, JsonSerializer.Serialize(request));
            var body = await answer.Content.ReadAsStringAsync(Cancel);
            Assert.True(answer.StatusCode == HttpStatusCode.OK, $"{service}: {body}");
            return JsonDocument.Parse(body).RootElement;
        }

        public async ValueTask DisposeAsync()
        {
            Admin.Dispose();
            await factory.DisposeAsync();
            if (ownsDatabase)
                await Database.DisposeAsync();
        }
    }
}
