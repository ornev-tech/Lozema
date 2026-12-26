using System.Data.Common;
using System.Reflection;
using System.Text.Json;
using Lozema.Admin.Administration;
using Lozema.Admin.Audit;
using Lozema.Admin.Settings;
using Lozema.AspNetCore.Culture;
using Lozema.AspNetCore.Hosting;
using Lozema.Modules;
using Lozema.Modules.Hosting;

namespace Lozema.Admin.AddOns;

/// <summary>Connects the modules with the audit log, the rights and the texts of this application.</summary>
public sealed class AdminModuleHost(AuditLog audit) : IModuleHost
{
    /// <summary>How the audit log names what was changed.</summary>
    public const string RecordType = "Module";
    public const string VersionField = "ModuleVersion";
    public const string ConfigurationField = "ModuleConfiguration";
    public const string FeaturesField = "ModuleFeatures";

    public SemanticVersion CoreVersion { get; } = SemanticVersion.Parse(LozemaBuild.Of(Assembly.GetExecutingAssembly()).Version);

    public void Record(DbConnection connection, string action, ModuleManifest module, SemanticVersion? before, SemanticVersion? after)
    {
        ArgumentNullException.ThrowIfNull(module);
        audit.Write(connection, action, RecordType, module.Id, module.Name.Ar, before == after ? [] : [new() { Field = VersionField, Old = before?.ToString(), New = after?.ToString() }]);
    }

    public void RecordConfiguration(DbConnection connection, string publisher, ManagedConfiguration? before, ManagedConfiguration after, IReadOnlyList<string> changes)
    {
        ArgumentNullException.ThrowIfNull(after);
        foreach (var module in changes.Select(one => one.Split('/')).GroupBy(one => one[0], one => one[1]))
            audit.Write(connection, ModuleActions.Configure, RecordType, module.Key, module.Key,
            [
                new() { Field = ConfigurationField, Old = before is null ? null : $"{publisher} {before.Version}", New = $"{publisher} {after.Version}" },
                new() { Field = FeaturesField, New = string.Join(", ", module) },
            ]);
    }

    public void ForgetRights(DbConnection connection, ModuleManifest module)
    {
        ArgumentNullException.ThrowIfNull(module);
        // The id holds no sign that means something in a pattern.
        foreach (var table in new[] { "RolePermissions", "UserPermissions" })
            connection.Execute($"""DELETE FROM "{table}" WHERE "PermissionKey" LIKE @keys""", new { keys = module.RightName("") + "%" });
    }

    public Task<IReadOnlyList<NumberedEvent>> CoreEventsAsync(DbConnection connection, long after, int most, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<NumberedEvent>>([.. connection.Query<Entry>($"""
            SELECT "AuditEntryId", "Time", "Action", "RecordType", "RecordId", "UserId" FROM "AuditEntries"
            WHERE "AuditEntryId" > @after AND {ModuleEventPump.OnlySettled} ORDER BY "AuditEntryId" LIMIT @most
            """, new { after, most }).Select(entry => new NumberedEvent(entry.AuditEntryId, CompanyRow.FirstId, new($"core-{entry.AuditEntryId}", CoreEvents.NameOf(entry.RecordType, entry.Action),
            new DateTimeOffset(DateTime.SpecifyKind(entry.Time, DateTimeKind.Utc)), JsonSerializer.SerializeToElement(new CoreRecordEvent(entry.RecordType, entry.RecordId, entry.Action, entry.UserId), ModuleJson.Options))))]);

    public Task<long> LastCoreEventAsync(DbConnection connection, CancellationToken cancellationToken) =>
        Task.FromResult(connection.Query<long>("""SELECT coalesce(max("AuditEntryId"), 0) FROM "AuditEntries" """).Single());

    private sealed class Entry
    {
        public long AuditEntryId { get; set; }
        public DateTime Time { get; set; }
        public string Action { get; set; } = "";
        public string RecordType { get; set; } = "";
        public string RecordId { get; set; } = "";
        public int? UserId { get; set; }
    }
}

/// <summary>Puts the names of modules, their menu lines and their rights among the texts of the application, whenever another set of modules is installed.</summary>
public sealed class ModuleNames(ModuleRuntime modules, ILocalTextRegistry registry, Texts.SavedTexts saved, IDynamicScriptManager scripts, ITwoLevelCache cache)
{
    public static string NameKey(ModuleManifest module) => $"Module.{module?.Id}.Name";
    public static string MenuKey(ModuleManifest module, ModuleMenuLine line) => $"Module.{module?.Id}.Menu.{(line?.Page is { Length: > 0 } page ? page : "start")}";

    public void Follow()
    {
        modules.Changed += Put;
        Put(modules.Current);
    }

    private void Put(ModuleSnapshot now)
    {
        // The heading above their rights on the pages for roles and people.
        Add("Permission.Module:", new("صلاحيات الوحدات", "Rights of modules"));
        foreach (var module in now.Installed)
        {
            Add(NameKey(module), module.Name);
            foreach (var line in module.Menu)
                Add(MenuKey(module, line), line.Name);
            foreach (var right in module.Rights)
                Add("Permission." + module.RightName(right.Key), new($"{module.Name.Ar}: {right.Name.Ar}", $"{module.Name.En}: {right.Name.En}"));
        }
        // Rights may have come or gone.
        foreach (var fields in new RowFieldsBase[] { RoleRow.Fields, UserPermissionRow.Fields, RolePermissionRow.Fields })
            cache.ExpireGroupItems(fields.GenerationKey);
        scripts.Reset();

        void Add(string key, ModuleText text)
        {
            foreach (var (language, words) in new[] { (LozemaCultures.Arabic, text.Ar), (LozemaCultures.English, text.En) })
                if (!saved.IsSaved(language, key))
                    registry.Add(language, key, words);
        }
    }
}
