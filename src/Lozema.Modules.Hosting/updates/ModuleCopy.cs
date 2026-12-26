using System.Globalization;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>
/// Copies of the tables of a module, each in a schema of its own beside the module, <c>mod_&lt;id&gt;__copy_&lt;number&gt;</c>. They are made and brought back
/// inside one transaction of PostgreSQL, so no half copy ever exists, and the usual backup of the database holds them too.
/// </summary>
internal static class ModuleCopy
{
    // Not a name that a module can have for a table without meaning it.
    private const string Settings = "lozema__settings";
    private const string Sequences = "lozema__sequences";

    private sealed record Column(string Table, string Name, string Type, bool IsOwnType, bool IsIdentity, string? Default);

    public static string NameOf(string moduleId, int updateId) => $"{ModuleSchema.NameOf(moduleId)}__copy_{updateId.ToString(CultureInfo.InvariantCulture)}";
    /// <summary>Whether a schema is a copy of this module, or what was put aside.</summary>
    public static bool IsNameOf(string moduleId, string schema) => schema.StartsWith(ModuleSchema.NameOf(moduleId) + "__", StringComparison.Ordinal);
    private static string AsideOf(string moduleId, int updateId) => $"{ModuleSchema.NameOf(moduleId)}__aside_{updateId.ToString(CultureInfo.InvariantCulture)}";

    /// <summary>Copies every table and the settings of a module, and compares the copy with them.</summary>
    public static async Task MakeAsync(NpgsqlConnection connection, string moduleId, int updateId, CancellationToken cancellationToken)
    {
        var (own, copy) = (ModuleSchema.NameOf(moduleId), NameOf(moduleId, updateId));
        await ModuleSchema.UnprotectAsync(connection, own, cancellationToken).ConfigureAwait(false);
        await connection.RunAsync($"CREATE SCHEMA {Sql.Name(copy)}", cancellationToken).ConfigureAwait(false);
        foreach (var table in (await ColumnsAsync(connection, own, cancellationToken).ConfigureAwait(false)).GroupBy(column => column.Table))
            // A type of the module as text: otherwise the copy would hold on to a type that the new version may remove.
            await connection.RunAsync($"CREATE TABLE {Sql.Name(copy)}.{Sql.Name(table.Key)} AS SELECT {string.Join(", ", table.Select(one => one.IsOwnType ? $"{Sql.Name(one.Name)}::text AS {Sql.Name(one.Name)}" : Sql.Name(one.Name)))} FROM {Sql.Name(own)}.{Sql.Name(table.Key)}", cancellationToken).ConfigureAwait(false);
        await connection.RunAsync($"""CREATE TABLE {Sql.Name(copy)}.{Settings} AS SELECT "CompanyId", "Key", "Value" FROM "ModuleSettings" WHERE "ModuleId" = '{moduleId}'""", cancellationToken).ConfigureAwait(false);
        await connection.RunAsync($"CREATE TABLE {Sql.Name(copy)}.{Sequences} (name text, value bigint, is_called boolean)", cancellationToken).ConfigureAwait(false);
        foreach (var sequence in await SequencesAsync(connection, own, cancellationToken).ConfigureAwait(false))
            await connection.RunAsync($"INSERT INTO {Sql.Name(copy)}.{Sequences} SELECT $1, last_value, is_called FROM {Sql.Name(own)}.{Sql.Name(sequence)}", cancellationToken, sequence).ConfigureAwait(false);
        if (await FingerprintAsync(connection, moduleId, cancellationToken).ConfigureAwait(false) != await OfCopyAsync(connection, copy, cancellationToken).ConfigureAwait(false))
            throw new ModuleRefusalException(ModuleObstacles.NoCopy, "The copy differs from the tables.");
    }

    /// <summary>
    /// Brings back what a copy holds: the tables as the migrations of the package make them, with the rows of the copy. The tables that stand there now
    /// are not removed, they get another name with the number of the change that needs the copy. Fails when the result differs from the copy in anything.
    /// </summary>
    public static async Task BringBackAsync(ModuleTables to, ModulePackage package, int copyId, int updateId, CancellationToken cancellationToken)
    {
        var connection = to.Connection;
        var id = package.Manifest.Id;
        var (own, copy) = (ModuleSchema.NameOf(id), NameOf(id, copyId));
        await connection.RunAsync($"ALTER SCHEMA {Sql.Name(own)} RENAME TO {Sql.Name(AsideOf(id, updateId))}", cancellationToken).ConfigureAwait(false);
        if (to.Reader != connection.UserName)
            // They may show the rows of every company now.
            await connection.RunAsync($"REVOKE ALL ON SCHEMA {Sql.Name(AsideOf(id, updateId))} FROM {Sql.Name(to.Reader)}", cancellationToken).ConfigureAwait(false);
        await connection.RunAsync("""DELETE FROM "ModuleMigrations" WHERE "ModuleId" = $1""", cancellationToken, id).ConfigureAwait(false);
        await ModuleSchema.MigrateAsync(to, package, cancellationToken).ConfigureAwait(false);
        await ModuleSchema.UnprotectAsync(connection, own, cancellationToken).ConfigureAwait(false);

        var columns = await ColumnsAsync(connection, own, cancellationToken).ConfigureAwait(false);
        var tables = await InOrderAsync(connection, own, columns.Select(one => one.Table).Distinct(), cancellationToken).ConfigureAwait(false);
        if (tables.Count > 0)
            // What the migrations themselves wrote stands in the copy too.
            await connection.RunAsync($"TRUNCATE {string.Join(", ", tables.Select(table => $"{Sql.Name(own)}.{Sql.Name(table)}"))}", cancellationToken).ConfigureAwait(false);
        foreach (var table in tables)
        {
            var name = $"{Sql.Name(own)}.{Sql.Name(table)}";
            var here = columns.Where(one => one.Table == table).ToList();
            await connection.RunAsync($"""
                ALTER TABLE {name} DISABLE TRIGGER USER;
                INSERT INTO {name} ({string.Join(", ", here.Select(one => Sql.Name(one.Name)))}) {(here.Exists(one => one.IsIdentity) ? "OVERRIDING SYSTEM VALUE" : "")}
                    SELECT {string.Join(", ", here.Select(one => one.IsOwnType ? $"{Sql.Name(one.Name)}::{one.Type}" : Sql.Name(one.Name)))} FROM {Sql.Name(copy)}.{Sql.Name(table)};
                """, cancellationToken).ConfigureAwait(false);
            // Not in the same command: rows that were just written may still have checks waiting for the end of it.
            await connection.RunAsync($"SET CONSTRAINTS ALL IMMEDIATE; ALTER TABLE {name} ENABLE TRIGGER USER", cancellationToken).ConfigureAwait(false);
        }
        await connection.RunAsync($"""
            SELECT setval(format('%I.%I', $1::text, name)::regclass, value, is_called) FROM {Sql.Name(copy)}.{Sequences} WHERE to_regclass(format('%I.%I', $1::text, name)) IS NOT NULL
            """, cancellationToken, own).ConfigureAwait(false);
        await connection.RunAsync("""DELETE FROM "ModuleSettings" WHERE "ModuleId" = $1""", cancellationToken, id).ConfigureAwait(false);
        await connection.RunAsync($"""INSERT INTO "ModuleSettings" ("ModuleId", "CompanyId", "Key", "Value") SELECT $1, "CompanyId", "Key", "Value" FROM {Sql.Name(copy)}.{Settings}""", cancellationToken, id).ConfigureAwait(false);
        if (await FingerprintAsync(connection, id, cancellationToken).ConfigureAwait(false) != await OfCopyAsync(connection, copy, cancellationToken).ConfigureAwait(false))
            throw new ModuleRefusalException(ModuleObstacles.NoCopy, "What was brought back differs from the copy.");
        await ModuleSchema.ProtectAsync(to, own, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>One text for everything that the tables and settings of a module hold now. The tables must not be protected.</summary>
    public static async Task<string> FingerprintAsync(NpgsqlConnection connection, string moduleId, CancellationToken cancellationToken)
    {
        var own = ModuleSchema.NameOf(moduleId);
        return await OfTablesAsync(connection, own, await ColumnsAsync(connection, own, cancellationToken).ConfigureAwait(false), cancellationToken).ConfigureAwait(false)
            + await OfSettingsAsync(connection, $"""(SELECT * FROM "ModuleSettings" WHERE "ModuleId" = '{moduleId}') s""", cancellationToken).ConfigureAwait(false);
    }

    /// <summary>
    /// What would be lost when the newest migrations are taken back: tables with rows, columns with anything but their default, and rows that
    /// would change. Leaves everything as it is. Empty when nothing would be lost.
    /// </summary>
    public static async Task<IReadOnlyList<string>> LossesAsync(NpgsqlConnection connection, NpgsqlTransaction transaction, ModulePackage package, int after, CancellationToken cancellationToken)
    {
        var own = ModuleSchema.NameOf(package.Manifest.Id);
        await ModuleSchema.UnprotectAsync(connection, own, cancellationToken).ConfigureAwait(false);
        var before = await ColumnsAsync(connection, own, cancellationToken).ConfigureAwait(false);
        await transaction.SaveAsync("losses", cancellationToken).ConfigureAwait(false);
        await ModuleSchema.GoBackAsync(connection, package, after, cancellationToken).ConfigureAwait(false);
        var left = (await ColumnsAsync(connection, own, cancellationToken).ConfigureAwait(false)).ToLookup(one => one.Table);
        var stays = before.Where(one => left[one.Table].Any(other => other.Name == one.Name)).ToList();
        var contentAfter = new Dictionary<string, string>();
        foreach (var table in stays.GroupBy(one => one.Table))
            contentAfter[table.Key] = await OfTablesAsync(connection, own, [.. table], cancellationToken).ConfigureAwait(false);
        await transaction.RollbackAsync("losses", cancellationToken).ConfigureAwait(false);

        var lost = new List<string>();
        foreach (var table in before.GroupBy(one => one.Table))
        {
            var name = $"{Sql.Name(own)}.{Sql.Name(table.Key)}";
            if (!left.Contains(table.Key))
            {
                if (await connection.OneAsync<bool>($"SELECT EXISTS (SELECT 1 FROM {name})", cancellationToken).ConfigureAwait(false))
                    lost.Add(table.Key);
                continue;
            }
            foreach (var column in table.Except(stays))
                if (await connection.OneAsync<bool>($"SELECT EXISTS (SELECT 1 FROM {name} WHERE {Sql.Name(column.Name)} IS DISTINCT FROM {column.Default ?? "NULL"})", cancellationToken).ConfigureAwait(false))
                    lost.Add($"{table.Key}.{column.Name}");
            var content = await OfTablesAsync(connection, own, [.. table.Intersect(stays)], cancellationToken).ConfigureAwait(false);
            if (contentAfter.GetValueOrDefault(table.Key, "") != content)
                lost.Add(table.Key);
        }
        return [.. lost.Distinct()];
    }

    /// <summary>How the tables are built, one line for each thing. Two states with the same lines are built the same.</summary>
    public static Task<List<string>> ShapeAsync(NpgsqlConnection connection, string moduleId, CancellationToken cancellationToken) => connection.ReadAsync("""
        SELECT line COLLATE "C" FROM (
            SELECT format('%s %s.%s %s %s %s%s %s', c.relkind, c.relname, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid)) AS line
                FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
                WHERE c.relnamespace = to_regnamespace($1) AND c.relkind NOT IN ('i', 'I', 'S')
            UNION ALL SELECT format('table %s', relname) FROM pg_class WHERE relnamespace = to_regnamespace($1) AND relkind NOT IN ('i', 'I')
            UNION ALL SELECT format('constraint %s %s %s', conrelid::regclass, conname, pg_get_constraintdef(oid)) FROM pg_constraint WHERE connamespace = to_regnamespace($1)
            UNION ALL SELECT format('index %s', pg_get_indexdef(oid)) FROM pg_class WHERE relnamespace = to_regnamespace($1) AND relkind IN ('i', 'I')
            UNION ALL SELECT format('trigger %s', pg_get_triggerdef(t.oid)) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = to_regnamespace($1) AND NOT t.tgisinternal
            UNION ALL SELECT format('function %s', pg_get_functiondef(oid)) FROM pg_proc WHERE pronamespace = to_regnamespace($1) AND prokind IN ('f', 'p')
            UNION ALL SELECT format('type %s %s', typname, (SELECT string_agg(enumlabel, ',' ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid = t.oid)) FROM pg_type t WHERE typnamespace = to_regnamespace($1)
        ) lines ORDER BY 1
        """, row => row.GetString(0), cancellationToken, ModuleSchema.NameOf(moduleId));

    /// <summary>Removes a copy, and what was put aside when it was brought back.</summary>
    public static Task RemoveAsync(NpgsqlConnection connection, string moduleId, int updateId, CancellationToken cancellationToken) =>
        connection.RunAsync($"DROP SCHEMA IF EXISTS {Sql.Name(NameOf(moduleId, updateId))} CASCADE; DROP SCHEMA IF EXISTS {Sql.Name(AsideOf(moduleId, updateId))} CASCADE", cancellationToken);

    /// <summary>Removes every copy of a module.</summary>
    public static async Task RemoveAllAsync(NpgsqlConnection connection, string moduleId, CancellationToken cancellationToken)
    {
        // Ids have no underscore, so two of them belong to a copy of exactly this module.
        foreach (var schema in await connection.ReadAsync("SELECT nspname FROM pg_namespace WHERE starts_with(nspname, $1)", row => row.GetString(0), cancellationToken, ModuleSchema.NameOf(moduleId) + "__").ConfigureAwait(false))
            await connection.RunAsync($"DROP SCHEMA {Sql.Name(schema)} CASCADE", cancellationToken).ConfigureAwait(false);
    }

    /// <summary>The columns that hold something themselves, in the order of their names.</summary>
    private static Task<List<Column>> ColumnsAsync(NpgsqlConnection connection, string schema, CancellationToken cancellationToken) => connection.ReadAsync("""
        SELECT c.relname, a.attname, format_type(a.atttypid, a.atttypmod), t.typnamespace = c.relnamespace, a.attidentity <> '', pg_get_expr(d.adbin, d.adrelid)
        FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = '' JOIN pg_type t ON t.oid = a.atttypid
            LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
        WHERE c.relnamespace = to_regnamespace($1) AND c.relkind IN ('r', 'p') AND NOT c.relispartition ORDER BY c.relname COLLATE "C", a.attname COLLATE "C"
        """, row => new Column(row.GetString(0), row.GetString(1), row.GetString(2), row.GetBoolean(3), row.GetBoolean(4), row.IsDBNull(5) ? null : row.GetString(5)), cancellationToken, schema);

    private static Task<List<string>> SequencesAsync(NpgsqlConnection connection, string schema, CancellationToken cancellationToken) =>
        connection.ReadAsync("SELECT relname FROM pg_class WHERE relnamespace = to_regnamespace($1) AND relkind = 'S' ORDER BY relname", row => row.GetString(0), cancellationToken, schema);

    private static async Task<string> OfCopyAsync(NpgsqlConnection connection, string copy, CancellationToken cancellationToken)
    {
        var columns = await ColumnsAsync(connection, copy, cancellationToken).ConfigureAwait(false);
        return await OfTablesAsync(connection, copy, [.. columns.Where(one => one.Table is not Settings and not Sequences)], cancellationToken).ConfigureAwait(false)
            + await OfSettingsAsync(connection, $"{Sql.Name(copy)}.{Settings} s", cancellationToken).ConfigureAwait(false);
    }

    private static async Task<string> OfTablesAsync(NpgsqlConnection connection, string schema, IReadOnlyList<Column> columns, CancellationToken cancellationToken)
    {
        // The same text for the same moment and number, whatever the server is set to.
        await connection.RunAsync("SET LOCAL timezone TO 'UTC'; SET LOCAL datestyle TO 'ISO, YMD'; SET LOCAL intervalstyle TO 'postgres'; SET LOCAL extra_float_digits TO 1; SET LOCAL bytea_output TO 'hex'", cancellationToken).ConfigureAwait(false);
        var text = new System.Text.StringBuilder();
        foreach (var table in columns.GroupBy(column => column.Table))
            text.Append(table.Key).Append(' ').Append(await SumAsync(connection, string.Join(" || ',' || ", table.Select(one => $"quote_nullable({Sql.Name(one.Name)}::text)")), $"{Sql.Name(schema)}.{Sql.Name(table.Key)}", cancellationToken).ConfigureAwait(false)).Append('\n');
        return text.ToString();
    }

    private static async Task<string> OfSettingsAsync(NpgsqlConnection connection, string from, CancellationToken cancellationToken) =>
        "settings " + await SumAsync(connection, """quote_nullable("CompanyId"::text) || quote_nullable("Key") || quote_nullable("Value"::text)""", from, cancellationToken).ConfigureAwait(false);

    /// <summary>The number of rows and a sum over all of them, which does not depend on their order.</summary>
    private static Task<string?> SumAsync(NpgsqlConnection connection, string row, string from, CancellationToken cancellationToken) =>
        connection.OneAsync<string>($"SELECT count(*) || ':' || coalesce(sum(hashtextextended({row}, 0)), 0) || ':' || coalesce(sum(hashtextextended({row}, 1)), 0) FROM {from}", cancellationToken);

    /// <summary>Each table after those that its rows point to.</summary>
    private static async Task<List<string>> InOrderAsync(NpgsqlConnection connection, string schema, IEnumerable<string> tables, CancellationToken cancellationToken)
    {
        var needs = (await connection.ReadAsync("""
            SELECT c.relname, f.relname FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class f ON f.oid = k.confrelid
            WHERE k.contype = 'f' AND k.connamespace = to_regnamespace($1) AND k.conrelid <> k.confrelid
            """, row => (Table: row.GetString(0), Needs: row.GetString(1)), cancellationToken, schema).ConfigureAwait(false)).ToLookup(one => one.Table, one => one.Needs);
        var (done, seen, all) = (new List<string>(), new HashSet<string>(), tables.ToHashSet());
        foreach (var table in all)
            Visit(table);
        return done;

        void Visit(string table)
        {
            if (!all.Contains(table) || !seen.Add(table))
                return;
            foreach (var other in needs[table])
                Visit(other);
            done.Add(table);
        }
    }
}
