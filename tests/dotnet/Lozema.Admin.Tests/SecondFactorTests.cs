using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Identity;
using Microsoft.Extensions.DependencyInjection;
using Serenity.Abstractions;
using Serenity.Extensions;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>SEC-03: used and late codes fail, and nothing in the database is enough to sign in.</summary>
public sealed partial class SecondFactorTests(AdminServer server)
{
    private static readonly Uri Home = new("/account/profile", UriKind.Relative);

    /// <summary>The examples of RFC 6238, appendix B, cut to six digits.</summary>
    [Theory]
    [InlineData(59, "287082")]
    [InlineData(1111111109, "081804")]
    [InlineData(1234567890, "005924")]
    [InlineData(20000000000, "353130")]
    public void Codes_are_those_of_the_standard(long seconds, string code) =>
        Assert.Equal(code, TimeCode.At(Encoding.ASCII.GetBytes("12345678901234567890"), TimeCode.StepAt(DateTimeOffset.FromUnixTimeSeconds(seconds))));

    [Fact]
    public void The_key_is_written_as_apps_expect() => Assert.Equal("MZXW6YTBOI", TimeCode.ToBase32("foobar"u8));

    [Fact]
    public void A_code_works_once_and_only_around_its_time()
    {
        var (account, clock, factors) = Person("test-factor-once");
        var secret = TurnOn(factors, account, clock).Secret;

        // The code that turned it on is used up.
        Assert.False(factors.Check(account, clock.Code(secret), null));
        clock.Forward(60);
        Assert.False(factors.Check(account, clock.Code(secret, -2), null));
        Assert.False(factors.Check(account, clock.Code(secret, 2), null));
        var code = clock.Code(secret);
        Assert.True(factors.Check(account, code, null));
        Assert.False(factors.Check(account, code, null));
        // An earlier code, still within its time, is refused after a later one.
        Assert.False(factors.Check(account, clock.Code(secret, -1), null));
    }

    [Fact]
    public async Task The_same_code_sent_many_times_at_once_works_once()
    {
        var (account, clock, factors) = Person("test-factor-race");
        var (secret, recovery) = TurnOn(factors, account, clock);
        clock.Forward(60);
        foreach (var code in new[] { clock.Code(secret), recovery[0] })
        {
            var answers = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => Task.Run(() => factors.Check(account, code, null))));
            Assert.Single(answers, ok => ok);
        }
    }

    [Fact]
    public void Recovery_codes_work_once_however_they_are_typed()
    {
        var (account, clock, factors) = Person("test-factor-recovery");
        var codes = TurnOn(factors, account, clock).Recovery;
        Assert.Equal(SecondFactorService.RecoveryCodeCount, codes.Distinct().Count());
        Assert.True(factors.Check(account, $" {codes[0].ToUpperInvariant().Replace('-', ' ')} ", null));
        Assert.False(factors.Check(account, codes[0], null));
        Assert.Equal(SecondFactorService.RecoveryCodeCount - 1, factors.RecoveryCodesLeft(account.UserId));

        var fresh = factors.NewRecoveryCodes(account);
        Assert.False(factors.Check(account, codes[1], null));
        Assert.True(factors.Check(account, fresh[1], null));
    }

    [Fact]
    public async Task A_shorter_code_from_before_still_works_once()
    {
        var (account, clock, factors) = Person("test-factor-old-code");
        TurnOn(factors, account, clock);
        var hash = Convert.ToHexStringLower(SHA256.HashData("abcdefghjkmnpqrs"u8));
        await server.Database.ReadAsync<int>($"""INSERT INTO "RecoveryCodes" ("UserId", "CodeHash") VALUES ({account.UserId}, '{hash}') RETURNING 1""");
        Assert.True(factors.Check(account, "abcd-efgh-jkmn-pqrs", null));
        Assert.False(factors.Check(account, "abcd-efgh-jkmn-pqrs", null));
    }

    [Fact]
    public void Codes_of_one_person_do_not_work_for_another()
    {
        var (first, clock, factors) = Person("test-factor-first");
        var (second, _, _) = Person("test-factor-second");
        var (_, recovery) = TurnOn(factors, first, clock);
        TurnOn(factors, second, clock);
        Assert.False(factors.Check(second, recovery[0], null));
        Assert.True(factors.Check(first, recovery[0], null));
    }

    [Fact]
    public void Arabic_digits_are_accepted()
    {
        var (account, clock, factors) = Person("test-factor-digits");
        var secret = TurnOn(factors, account, clock).Secret;
        clock.Forward(60);
        Assert.True(factors.Check(account, string.Concat(clock.Code(secret).Select(c => (char)(c - '0' + '٠'))), null));
    }

    [Fact]
    public void Guessing_is_blocked_for_the_right_code_too()
    {
        var (account, clock, factors) = Person("test-factor-guess");
        var secret = TurnOn(factors, account, clock).Secret;
        clock.Forward(60);
        for (var i = 0; i < 10; i++)
            Assert.False(factors.Check(account, "wrong", null));
        Assert.False(factors.Check(account, clock.Code(secret), null));
    }

    [Fact]
    public async Task The_database_holds_no_readable_secret_or_code()
    {
        var (account, clock, factors) = Person("test-factor-stored");
        var (secret, recovery) = TurnOn(factors, account, clock);
        var stored = Convert.FromBase64String((await server.Database.ReadAsync<string>($"""SELECT "ProtectedSecret" FROM "SecondFactors" WHERE "UserId" = {account.UserId}"""))!);
        Assert.Equal(-1, stored.AsSpan().IndexOf(secret));
        var hashes = await server.Database.ReadAsync<string>($"""SELECT string_agg("CodeHash", ' ') FROM "RecoveryCodes" WHERE "UserId" = {account.UserId}""");
        Assert.DoesNotContain(recovery, code => hashes!.Contains(code.Replace("-", "", StringComparison.Ordinal), StringComparison.Ordinal));
    }

    [Fact]
    public async Task The_password_alone_opens_nothing_and_the_code_finishes_the_sign_in()
    {
        const string name = "test-factor-page";
        server.AddPerson(name);
        using var browser = await server.SignedInAsync(name);
        using var elsewhere = await server.SignedInAsync(name);

        using var refused = await AdminServer.PostAsync(browser, "/account/second-factor/begin", ("password", "wrong"));
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        using var begun = await AdminServer.PostAsync(browser, "/account/second-factor/begin", ("password", AdminServer.Password));
        Assert.True(begun.Headers.CacheControl!.NoStore);
        var setup = await begun.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        var secret = FromBase32(Key().Match(setup).Groups[1].Value);
        // The picture stands inside the page. As a file of its own it would have an address, and the key with it.
        Assert.Matches("<svg class=\"host-qr\"[^>]*><path d=\"M[^\"]{500,}\"", setup);
        Assert.DoesNotContain("<img", setup, StringComparison.Ordinal);
        Assert.DoesNotContain("host-qr", await browser.GetStringAsync(new Uri("/account/second-factor", UriKind.Relative), TestContext.Current.CancellationToken), StringComparison.Ordinal);
        using var wrong = await AdminServer.PostAsync(browser, "/account/second-factor/confirm", ("code", "000"));
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        using var confirmed = await AdminServer.PostAsync(browser, "/account/second-factor/confirm", ("code", TimeCode.At(secret, TimeCode.StepAt(DateTimeOffset.UtcNow))));
        var codes = Recovery().Matches(await confirmed.Content.ReadAsStringAsync(TestContext.Current.CancellationToken)).Select(m => m.Value).ToList();
        Assert.Equal(SecondFactorService.RecoveryCodeCount, codes.Count);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(browser));
        Assert.Equal(HttpStatusCode.Redirect, await StatusAsync(elsewhere));

        using var again = server.Browser();
        using var password = await AdminServer.SignInAsync(again, name, AdminServer.Password, "/account/sessions");
        Assert.Equal("/account/second-step?returnUrl=%2Faccount%2Fsessions", password.Headers.Location!.OriginalString);
        Assert.DoesNotContain(password.Headers.GetValues("Set-Cookie"), c => c.StartsWith("__Host-lozema-session=", StringComparison.Ordinal));
        Assert.Equal(HttpStatusCode.Redirect, await StatusAsync(again));
        using var turnOff = await AdminServer.PostAsync(again, "/account/second-factor/off", ("password", AdminServer.Password), ("code", codes[0]));
        Assert.Equal("/account/sign-in", turnOff.Headers.Location!.AbsolutePath);

        using var bad = await AdminServer.PostAsync(again, "/account/second-step", ("code", "123456"), ("returnUrl", "/account/sessions"));
        Assert.Equal(HttpStatusCode.Unauthorized, bad.StatusCode);
        using var good = await AdminServer.PostAsync(again, "/account/second-step", ("code", codes[0]), ("returnUrl", "/account/sessions"));
        Assert.Equal("/account/sessions", good.Headers.Location!.OriginalString);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(again));

        using var off = await AdminServer.PostAsync(again, "/account/second-factor/off", ("password", AdminServer.Password), ("code", codes[1]));
        Assert.Equal(HttpStatusCode.Redirect, off.StatusCode);
        (await server.SignedInAsync(name)).Dispose();
    }

    [Fact]
    public async Task Without_a_password_there_is_no_second_step()
    {
        using var browser = server.Browser();
        using var answer = await AdminServer.PostAsync(browser, "/account/second-step", ("code", "123456"));
        Assert.Equal("/account/sign-in", answer.Headers.Location!.OriginalString);
    }

    [Fact]
    public async Task An_administrator_turns_it_off_for_somebody_who_lost_everything()
    {
        var (account, clock, factors) = Person("test-second-lost");
        using var theirs = await server.SignedInAsync(account.Username);
        TurnOn(factors, account, clock);
        using var admin = await server.SignedInAsync(AdminServer.Administrator);
        using var officer = await server.WithRightsAsync("test-second-officer", AdministrationPermissions.Security);
        using var stranger = await server.SignedInAsync(AdminServer.WithoutRights);
        var chief = await server.Database.ReadAsync<int>($"""SELECT "UserId" FROM "Users" WHERE "Username" = '{AdminServer.Administrator}'""");

        Assert.NotEqual(HttpStatusCode.OK, (await TurnOffAsync(stranger, account.UserId)).Status);
        Assert.Contains("\"MoreThanOwn\"", (await TurnOffAsync(officer, chief)).Body, StringComparison.Ordinal);
        Assert.Contains("\"OwnAccess\"", (await TurnOffAsync(admin, chief)).Body, StringComparison.Ordinal);
        Assert.Contains("\"EntityNotFound\"", (await TurnOffAsync(admin, 999_999_999)).Body, StringComparison.Ordinal);
        Assert.True(factors.IsOn(account.UserId));

        Assert.Equal(HttpStatusCode.OK, (await TurnOffAsync(officer, account.UserId)).Status);
        Assert.False(factors.IsOn(account.UserId));
        Assert.Equal(0, factors.RecoveryCodesLeft(account.UserId));
        Assert.NotEqual(HttpStatusCode.OK, await StatusAsync(theirs));
        // The log names who did it, and a second time changes nothing.
        Assert.Equal(HttpStatusCode.OK, (await TurnOffAsync(admin, account.UserId)).Status);
        Assert.Equal("test-second-officer", await server.Database.ReadAsync<string>($"""
            SELECT string_agg("Username", ' ') FROM "AuditEntries"
            WHERE "RecordType" = 'Administration.User' AND "RecordId" = '{account.UserId}' AND "Action" = '{AuditActions.ForAccountEvent(AccountEventKind.TwoFactorDisabled)}'
            """));
        using var again = await server.SignedInAsync(account.Username);
        Assert.Equal(HttpStatusCode.OK, await StatusAsync(again));

        static async Task<(HttpStatusCode Status, string Body)> TurnOffAsync(HttpClient person, int userId)
        {
            using var answer = await AdminServer.CallAsync(person, "/Services/Administration/User/TurnOffSecondStep", $$"""{"UserId":{{userId}}}""");
            return (answer.StatusCode, await answer.Content.ReadAsStringAsync());
        }
    }

    private (UserDefinition Account, TestClock Clock, SecondFactorService Factors) Person(string name)
    {
        server.AddPerson(name);
        var clock = new TestClock();
        return ((UserDefinition)server.Services.GetRequiredService<IUserRetrieveService>().ByUsername(name)!, clock,
            ActivatorUtilities.CreateInstance<SecondFactorService>(server.Services, clock));
    }

    private static (byte[] Secret, IReadOnlyList<string> Recovery) TurnOn(SecondFactorService factors, UserDefinition account, TestClock clock)
    {
        var secret = FromBase32(factors.Begin(account.UserId)!);
        var codes = factors.Confirm(account, clock.Code(secret), null, null);
        Assert.NotNull(codes);
        Assert.Null(factors.Begin(account.UserId));
        return (secret, codes);
    }

    internal static byte[] FromBase32(string text)
    {
        var bits = string.Concat(text.Select(c => Convert.ToString("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(c, StringComparison.Ordinal), 2).PadLeft(5, '0')));
        return [.. bits.Chunk(8).Where(b => b.Length == 8).Select(b => Convert.ToByte(new string(b), 2))];
    }

    private static async Task<HttpStatusCode> StatusAsync(HttpClient browser)
    {
        using var answer = await browser.GetAsync(Home);
        return answer.StatusCode;
    }

    [GeneratedRegex("secret=([A-Z2-7]+)&")]
    private static partial Regex Key();

    [GeneratedRegex("[a-z2-9]{4}(-[a-z2-9]{4}){5}")]
    private static partial Regex Recovery();

    private sealed class TestClock : TimeProvider
    {
        private DateTimeOffset now = DateTimeOffset.UtcNow;

        public override DateTimeOffset GetUtcNow() => now;

        public void Forward(int seconds) => now = now.AddSeconds(seconds);

        public string Code(byte[] secret, int stepsAway = 0) => TimeCode.At(secret, TimeCode.StepAt(now) + stepsAway);
    }
}
