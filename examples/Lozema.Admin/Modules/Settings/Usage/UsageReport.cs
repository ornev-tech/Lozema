using System.Reflection;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Lozema.Admin.Audit;
using Lozema.AspNetCore.Hosting;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.Settings;

/// <summary>The section <c>UsageReport</c> of the settings. Without an address no report can be sent, whatever anybody agrees to.</summary>
public sealed class UsageReportOptions
{
    public const string Section = "UsageReport";

    /// <summary>Where the report goes. It must begin with https://, except on the same machine.</summary>
    public string Address { get; set; } = "";

    /// <summary>Null when there is no address, or none that may be used.</summary>
    public Uri? Receiver => Uri.TryCreate(Address, UriKind.Absolute, out var address) && Address.Length <= UsageReportRow.LongestAddress
        && (address.Scheme == Uri.UriSchemeHttps || (address.Scheme == Uri.UriSchemeHttp && address.IsLoopback)) ? address : null;
}

/// <summary>The one row with the consent.</summary>
[ConnectionKey("Default"), Module("Settings"), TableName("UsageReport")]
[DisplayText("تقرير الاستخدام"), InstanceName("تقرير الاستخدام")]
[DataAuditLog, ReadPermission(SettingsPermissions.System), ModifyPermission(SettingsPermissions.System)]
public sealed class UsageReportRow : Row<UsageReportRow.RowFields>, IIdRow
{
    public const int OnlyId = 1;
    public const int LongestAddress = 500;

    [DisplayText("الرقم"), PrimaryKey, IdProperty, NotNull]
    public int? UsageReportId { get => fields.UsageReportId[this]; set => fields.UsageReportId[this] = value; }

    [DisplayText("إرسال تقرير الاستخدام"), NotNull]
    public bool? IsOn { get => fields.IsOn[this]; set => fields.IsOn[this] = value; }

    [DisplayText("مع أسماء الوحدات"), NotNull]
    public bool? WithModules { get => fields.WithModules[this]; set => fields.WithModules[this] = value; }

    [DisplayText("الدولة"), Size(2)]
    public string? Country { get => fields.Country[this]; set => fields.Country[this] = value; }

    /// <summary>The consent holds for this receiver only.</summary>
    [DisplayText("المستلم"), Size(LongestAddress)]
    public string? AgreedAddress { get => fields.AgreedAddress[this]; set => fields.AgreedAddress[this] = value; }

    /// <summary>The consent holds for this content only. A later version that sends more has to ask again.</summary>
    [DisplayText("شكل التقرير"), Size(50)]
    public string? AgreedKind { get => fields.AgreedKind[this]; set => fields.AgreedKind[this] = value; }

    /// <summary>The audit log notes that it changed and not the number, which is to be forgotten.</summary>
    [DisplayText("رقم التركيب"), Audited(KeepValues = false)]
    public Guid? Installation { get => fields.Installation[this]; set => fields.Installation[this] = value; }

    [DisplayText("آخر إرسال"), Insertable(false), Updatable(false)]
    public DateTime? SentDate { get => fields.SentDate[this]; set => fields.SentDate[this] = value; }

    [DisplayText("المشكلة"), Size(500), Insertable(false), Updatable(false)]
    public string? Problem { get => fields.Problem[this]; set => fields.Problem[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field UsageReportId = null!;
        public BooleanField IsOn = null!;
        public BooleanField WithModules = null!;
        public StringField Country = null!;
        public StringField AgreedAddress = null!;
        public StringField AgreedKind = null!;
        public GuidField Installation = null!;
        public DateTimeField SentDate = null!;
        public StringField Problem = null!;
    }
}

/// <summary>
/// Everything that a report holds. Nothing else is sent. A new field is a new content: change <see cref="CurrentKind"/> with it, so that every
/// administrator is asked again.
/// </summary>
/// <param name="Installation">A random number that is made at the consent and forgotten when it ends. Null in a preview before that.</param>
/// <param name="Accounts">Accounts of people, which is not the number of installations.</param>
/// <param name="Modules">Null unless the administrator chose to name them.</param>
/// <param name="Country">Two letters that the administrator typed. It is never guessed.</param>
public sealed record UsageReportContent(string Kind, Guid? Installation, string Version, ActiveAccounts Accounts, IReadOnlyList<UsedModule>? Modules, string? Country)
{
    public const string CurrentKind = "lozema-usage-1";

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    /// <summary>The text that is sent, letter for letter, and shown on the page.</summary>
    public string ToJson() => JsonSerializer.Serialize(this, Json);
}

/// <summary>How many accounts were used in the last 24 hours and in the last 30 days.</summary>
public sealed record ActiveAccounts(int Day, int Month);

public sealed record UsedModule(string Id, string Version);

/// <summary>The optional usage report: off at the start, sent only while the consent of an administrator holds.</summary>
public sealed partial class UsageReport(ISqlConnections connections, IOptions<UsageReportOptions> options, ModuleRuntime modules, IHttpClientFactory clients, AuditLog log,
    ILogger<UsageReport> diary)
{
    /// <summary>The name of the client, for an application that must send it through a proxy.</summary>
    public const string ClientName = "lozema-usage-report";

    public Uri? Receiver => options.Value.Receiver;

    public UsageReportRow Read()
    {
        using var connection = connections.NewFor<UsageReportRow>();
        return connection.ById<UsageReportRow>(UsageReportRow.OnlyId);
    }

    /// <summary>Whether a report may leave now: agreed, to this receiver, with this content.</summary>
    public bool MaySend(UsageReportRow consent)
    {
        ArgumentNullException.ThrowIfNull(consent);
        return consent.IsOn == true && Receiver is { } receiver && consent.AgreedAddress == receiver.AbsoluteUri && consent.AgreedKind == UsageReportContent.CurrentKind;
    }

    /// <summary>The next report. Before a consent it is the fullest one, so that nobody agrees to something unseen.</summary>
    public UsageReportContent Next(UsageReportRow consent)
    {
        ArgumentNullException.ThrowIfNull(consent);
        using var connection = connections.NewFor<UsageReportRow>();
        var accounts = connection.Query<ActiveAccounts>("""
            SELECT count(DISTINCT "UserId") FILTER (WHERE "LastSeenDate" > now() - interval '1 day')::int AS "Day", count(DISTINCT "UserId")::int AS "Month"
            FROM "Sessions" WHERE "LastSeenDate" > now() - interval '30 days'
            """).Single();
        var used = consent.WithModules == true || !MaySend(consent)
            ? modules.Current.Running.Values.OrderBy(module => module.Manifest.Id, StringComparer.Ordinal).Select(module => new UsedModule(module.Manifest.Id, module.Manifest.Version.ToString())).ToList()
            : null;
        return new(UsageReportContent.CurrentKind, consent.Installation, LozemaBuild.Of(Assembly.GetExecutingAssembly()).Version, accounts, used, consent.Country);
    }

    /// <summary>Agrees, or changes what was agreed to. The number stays as long as the consent goes on for the same receiver.</summary>
    public void Agree(bool withModules, string? country)
    {
        var receiver = Receiver ?? throw new InvalidOperationException("There is no receiver to agree to.");
        Change(before => new()
        {
            UsageReportId = UsageReportRow.OnlyId,
            IsOn = true,
            WithModules = withModules,
            Country = country,
            AgreedAddress = receiver.AbsoluteUri,
            AgreedKind = UsageReportContent.CurrentKind,
            // Another receiver must not be able to join its reports with those of the one before.
            Installation = before.AgreedAddress == receiver.AbsoluteUri && before.Installation is { } number ? number : Guid.NewGuid(),
        });
    }

    /// <summary>Ends the consent and forgets the number. Returns it, for whoever wants the receiver to delete the earlier reports.</summary>
    public Guid? Withdraw() => Change(_ => new()
    {
        UsageReportId = UsageReportRow.OnlyId,
        IsOn = false,
        WithModules = false,
        Country = null,
        AgreedAddress = null,
        AgreedKind = null,
        Installation = null,
    }).Installation;

    /// <summary>Sends one report when it may. Returns how many left.</summary>
    public async Task<int> SendAsync(CancellationToken cancellationToken)
    {
        var consent = Read();
        if (!MaySend(consent))
            return 0;
        var receiver = Receiver!;
        string? problem = null;
        try
        {
            using var client = clients.CreateClient(ClientName);
            using var content = new StringContent(Next(consent).ToJson(), System.Text.Encoding.UTF8, "application/json");
            using var question = new HttpRequestMessage(HttpMethod.Post, receiver) { Content = content };
            // What the receiver answers is not read: nothing from outside changes this application.
            using var answer = await client.SendAsync(question, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
            if (!answer.IsSuccessStatusCode)
                problem = $"{receiver.Host} answered {(int)answer.StatusCode}.";
        }
        catch (Exception error) when (error is HttpRequestException || (error is TaskCanceledException && !cancellationToken.IsCancellationRequested))
        {
            LogNotReached(error, receiver.Host);
            problem = $"{receiver.Host} does not answer.";
        }
        using var connection = connections.NewFor<UsageReportRow>();
        // Not on the row of a consent that ended, or began anew, in the meantime.
        connection.Execute("""
            UPDATE "UsageReport" SET "Problem" = @problem, "SentDate" = CASE WHEN @problem::text IS NULL THEN now() ELSE "SentDate" END WHERE "Installation" = @number
            """, new { problem, number = consent.Installation });
        return problem is null ? 1 : 0;
    }

    private UsageReportRow Change(Func<UsageReportRow, UsageReportRow> change)
    {
        using var connection = connections.NewFor<UsageReportRow>();
        using var work = new UnitOfWork(connection);
        connection.Execute("""SELECT 1 FROM "UsageReport" FOR UPDATE""");
        // What the log reads does not hold the number.
        var before = connection.ById<UsageReportRow>(UsageReportRow.OnlyId);
        var logged = AuditLog.Read(connection, new UsageReportRow(), UsageReportRow.OnlyId)!;
        var next = change(before);
        connection.UpdateById(next);
        if (next.Installation != before.Installation)
            connection.Execute("""UPDATE "UsageReport" SET "SentDate" = NULL, "Problem" = NULL""");
        var after = AuditLog.Read(connection, new UsageReportRow(), UsageReportRow.OnlyId)!;
        log.Write(connection, AuditActions.Update, after, AuditLog.Compare(logged, after));
        work.Commit();
        return before;
    }

    [LoggerMessage(1, LogLevel.Warning, "The usage report did not reach {Host}")]
    private partial void LogNotReached(Exception error, string host);
}
