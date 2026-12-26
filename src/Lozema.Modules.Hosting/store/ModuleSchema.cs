using System.Data.Common;
using Npgsql;

namespace Lozema.Modules.Hosting;

/// <summary>
/// The place of a module in the database: the schema <c>mod_&lt;id&gt;</c> with its tables. Every table with a column <c>company_id</c> shows only the rows
/// of the company that a call is for, which PostgreSQL checks itself (row level security).
/// </summary>
public static class ModuleSchema
{
    /// <summary>The function in each schema that says which company a call is for. It is also the default of <c>company_id</c>.</summary>
    public const string CompanyFunction = "lozema_company";
    /// <summary>The setting of the transaction that holds the company.</summary>
    internal const string CompanySetting = "lozema.company";
    private const string Policy = "lozema_company_only";

    /// <summary>Ids hold no underscores, so two modules never share a name.</summary>
    public static string NameOf(string moduleId)
    {
        ArgumentNullException.ThrowIfNull(moduleId);
        return ModuleManifest.IsId(moduleId) ? "mod_" + moduleId.Replace('.', '_') : throw new ArgumentException("This is not the id of a module.", nameof(moduleId));
    }

    /// <summary>The name of the lock that a change of the tables holds alone.</summary>
    internal static string LockOf(string moduleId) => "lozema-module-tables:" + moduleId;

    /// <summary>The numbers and checksums of the migrations that ran, in their order.</summary>
    public static Task<List<(int Number, string Checksum)>> AppliedAsync(DbConnection connection, string moduleId, CancellationToken cancellationToken) =>
        connection.ReadAsync("""SELECT "Number", "Checksum" FROM "ModuleMigrations" WHERE "ModuleId" = $1 ORDER BY "Number" """, row => (row.GetInt32(0), row.GetString(1)), cancellationToken, moduleId);

    /// <summary>
    /// Brings the tables of a module to the state of this package, inside the transaction of the connection: after an error nothing has changed.
    /// </summary>
    internal static async Task MigrateAsync(ModuleTables tables, ModulePackage package, CancellationToken cancellationToken)
    {
        var connection = tables.Connection;
        var id = package.Manifest.Id;
        var schema = Sql.Name(NameOf(id));
        var applied = await AppliedAsync(connection, id, cancellationToken).ConfigureAwait(false);
        if (applied.Count > package.Migrations.Count || applied.Where((one, i) => one != (package.Migrations[i].Number, package.Migrations[i].Checksum)).Any())
            throw new ModuleRefusalException(ModuleObstacles.OtherTables);

        await connection.RunAsync($"""
            CREATE SCHEMA IF NOT EXISTS {schema};
            {CompanyFunctionOf(NameOf(id), tables.IsIsolated)}
            """, cancellationToken).ConfigureAwait(false);
        await UnprotectAsync(connection, NameOf(id), cancellationToken).ConfigureAwait(false);
        foreach (var migration in package.Migrations.Skip(applied.Count))
        {
            await RunScriptAsync(connection, NameOf(id), migration.Number, migration.Name, migration.Up, cancellationToken).ConfigureAwait(false);
            await connection.RunAsync("""INSERT INTO "ModuleMigrations" ("ModuleId", "Number", "Name", "Checksum", "AppliedDate") VALUES ($1, $2, $3, $4, now())""",
                cancellationToken, id, migration.Number, migration.Name, migration.Checksum).ConfigureAwait(false);
        }
        await ProtectAsync(tables, NameOf(id), cancellationToken).ConfigureAwait(false);
    }

    /// <summary>
    /// A module inside the application gets the company from the application, in a setting of the transaction. One that is not trusted could change a setting,
    /// but not the user that it is signed in as.
    /// </summary>
    private static string CompanyFunctionOf(string schema, bool isIsolated) => $"CREATE OR REPLACE FUNCTION {Sql.Name(schema)}.{CompanyFunction}() RETURNS integer LANGUAGE sql STABLE AS $$ SELECT "
        + (isIsolated ? $"pg_catalog.substring(session_user::text, '{ModuleRoles.OfCompany}([0-9]+)$')::integer" : $"NULLIF(current_setting('{CompanySetting}', true), '')::integer") + " $$;";

    /// <summary>
    /// Takes back every migration after a number, the newest first, inside the transaction of the connection. What was stored in the tables and
    /// columns that go away is lost, so whoever calls has made sure that this is wanted. <see cref="MigrateAsync"/> with the older package must follow,
    /// because until then the tables do not separate companies.
    /// </summary>
    internal static async Task GoBackAsync(NpgsqlConnection connection, ModulePackage package, int after, CancellationToken cancellationToken)
    {
        var id = package.Manifest.Id;
        await UnprotectAsync(connection, NameOf(id), cancellationToken).ConfigureAwait(false);
        foreach (var (number, checksum) in (await AppliedAsync(connection, id, cancellationToken).ConfigureAwait(false)).Where(one => one.Number > after).Reverse())
        {
            var migration = package.Migrations.FirstOrDefault(one => one.Number == number && one.Checksum == checksum) ?? throw new ModuleRefusalException(ModuleObstacles.OtherTables);
            await RunScriptAsync(connection, NameOf(id), number, migration.Name, migration.Down, cancellationToken).ConfigureAwait(false);
            await connection.RunAsync("""DELETE FROM "ModuleMigrations" WHERE "ModuleId" = $1 AND "Number" = $2""", cancellationToken, id, number).ConfigureAwait(false);
        }
    }

    /// <summary>Removes the tables of a module with everything in them.</summary>
    internal static async Task EraseAsync(NpgsqlConnection connection, string moduleId, CancellationToken cancellationToken)
    {
        await connection.RunAsync($"DROP SCHEMA IF EXISTS {Sql.Name(NameOf(moduleId))} CASCADE", cancellationToken).ConfigureAwait(false);
        await connection.RunAsync("""DELETE FROM "ModuleMigrations" WHERE "ModuleId" = $1""", cancellationToken, moduleId).ConfigureAwait(false);
    }

    internal static async Task RunScriptAsync(NpgsqlConnection connection, string schema, int number, string name, string sql, CancellationToken cancellationToken)
    {
        try
        {
            // The own schema only, so that a name without a schema never means a table of the application.
            await connection.RunAsync($"SET LOCAL search_path TO {Sql.Name(schema)}", cancellationToken).ConfigureAwait(false);
            // From inside PostgreSQL, because there a script cannot end the transaction that it runs in.
            await connection.RunAsync("SELECT set_config('lozema.script', $1, true)", cancellationToken, sql).ConfigureAwait(false);
            await connection.RunAsync("DO $$ BEGIN EXECUTE current_setting('lozema.script'); END $$; SELECT set_config('lozema.script', '', true)", cancellationToken).ConfigureAwait(false);
            await connection.RunAsync("RESET search_path", cancellationToken).ConfigureAwait(false);
        }
        catch (PostgresException error)
        {
            throw new ModuleRefusalException(ModuleObstacles.Migration, $"{number:0000}_{name}: {error.MessageText}");
        }
    }

    /// <summary>
    /// Lets the rest of the transaction see and change the rows of every company, as a migration and a copy must. <see cref="ProtectAsync"/> ends it, or
    /// the end of a transaction that is taken back.
    /// </summary>
    internal static async Task UnprotectAsync(NpgsqlConnection connection, string schema, CancellationToken cancellationToken)
    {
        foreach (var table in await connection.ReadAsync("SELECT c.relname FROM pg_class c JOIN pg_policy p ON p.polrelid = c.oid WHERE c.relnamespace = to_regnamespace($1) AND p.polname = $2",
            row => $"{Sql.Name(schema)}.{Sql.Name(row.GetString(0))}", cancellationToken, schema, Policy).ConfigureAwait(false))
            await connection.RunAsync($"DROP POLICY {Policy} ON {table}; ALTER TABLE {table} NO FORCE ROW LEVEL SECURITY; ALTER TABLE {table} DISABLE ROW LEVEL SECURITY", cancellationToken).ConfigureAwait(false);
    }

    internal static async Task ProtectAsync(ModuleTables to, string schema, CancellationToken cancellationToken)
    {
        var connection = to.Connection;
        if (to.IsIsolated)
            await SeparateAsync(connection, schema, to.Reader, cancellationToken).ConfigureAwait(false);
        var tables = await connection.ReadAsync("""
            SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_attribute a ON a.attrelid = c.oid
            WHERE n.nspname = $1 AND c.relkind IN ('r', 'p') AND a.attname = 'company_id' AND NOT a.attisdropped
            """, row => row.GetString(0), cancellationToken, schema).ConfigureAwait(false);
        // PostgreSQL leaves out the owner of a table unless it is forced to. That is needed when the application is the owner. Otherwise it must not be:
        // pg_dump refuses tables that hide rows from the user who makes the backup.
        var force = to.Reader == connection.UserName ? "FORCE" : "NO FORCE";
        foreach (var table in tables.Select(name => $"{Sql.Name(schema)}.{Sql.Name(name)}"))
            await connection.RunAsync($"""
                ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;
                ALTER TABLE {table} {force} ROW LEVEL SECURITY;
                DROP POLICY IF EXISTS {Policy} ON {table};
                CREATE POLICY {Policy} ON {table} USING (company_id = {Sql.Name(schema)}.{CompanyFunction}());
                """, cancellationToken).ConfigureAwait(false);
        // Otherwise a view reads the tables as its owner, who sees every company.
        foreach (var view in await connection.ReadAsync("SELECT c.relname FROM pg_class c WHERE c.relnamespace = to_regnamespace($1) AND c.relkind = 'v'", row => $"{Sql.Name(schema)}.{Sql.Name(row.GetString(0))}", cancellationToken, schema).ConfigureAwait(false))
            await connection.RunAsync($"ALTER VIEW {view} SET (security_invoker = true)", cancellationToken).ConfigureAwait(false);
        await connection.RunAsync($"""
            GRANT USAGE ON SCHEMA {Sql.Name(schema)} TO {Sql.Name(to.Reader)};
            GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA {Sql.Name(schema)} TO {Sql.Name(to.Reader)};
            GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA {Sql.Name(schema)} TO {Sql.Name(to.Reader)};
            """, cancellationToken).ConfigureAwait(false);
        if (to.IsIsolated)
            // A table without companies is the same for all of them, so one company must not write what the others read.
            foreach (var shared in await connection.ReadAsync("SELECT relname FROM pg_class WHERE relnamespace = to_regnamespace($1) AND relkind IN ('r', 'p')", row => row.GetString(0), cancellationToken, schema).ConfigureAwait(false))
                if (!tables.Contains(shared))
                    await connection.RunAsync($"REVOKE INSERT, UPDATE, DELETE ON {Sql.Name(schema)}.{Sql.Name(shared)} FROM {Sql.Name(to.Reader)}", cancellationToken).ConfigureAwait(false);
    }

    /// <summary>
    /// Refuses everything through which the tables of a module could show one company the rows of another one. PostgreSQL runs some of what a module can
    /// leave in its tables as their owner, who sees all of them: functions of its own, triggers behind a foreign key, expressions in constraints.
    /// </summary>
    private static async Task SeparateAsync(NpgsqlConnection connection, string schema, string reader, CancellationToken cancellationToken)
    {
        var found = await connection.ReadAsync($"""
            SELECT DISTINCT what FROM (
                SELECT format('function %s', proname) AS what FROM pg_proc WHERE pronamespace = to_regnamespace($1) AND NOT (proname = '{CompanyFunction}' AND pronargs = 0)
                UNION ALL SELECT format('trigger %s', t.tgname) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE c.relnamespace = to_regnamespace($1) AND NOT t.tgisinternal
                UNION ALL SELECT format('rule %s', r.rulename) FROM pg_rewrite r JOIN pg_class c ON c.oid = r.ev_class WHERE c.relnamespace = to_regnamespace($1) AND NOT (c.relkind = 'v' AND r.rulename = '_RETURN')
                UNION ALL SELECT format('policy %s', p.polname) FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid WHERE c.relnamespace = to_regnamespace($1) AND p.polname <> '{Policy}'
                UNION ALL SELECT format('%s, which is no ordinary table or view', relname) FROM pg_class WHERE relnamespace = to_regnamespace($1) AND relkind NOT IN ('r', 'p', 'v', 'i', 'I', 'S', 'c')
                UNION ALL SELECT format('%s.company_id, which must be an integer and NOT NULL', c.relname) FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
                    WHERE c.relnamespace = to_regnamespace($1) AND c.relkind IN ('r', 'p') AND a.attname = 'company_id' AND NOT a.attisdropped AND NOT (a.attnotnull AND a.atttypid = 'integer'::regtype)
                UNION ALL SELECT format('the extension %s', extname) FROM pg_extension WHERE extowner = current_user::regrole
                UNION ALL SELECT format('the publication %s', pubname) FROM pg_publication WHERE pubowner = current_user::regrole
                UNION ALL SELECT 'default privileges' FROM pg_default_acl WHERE defaclrole = current_user::regrole
                UNION ALL SELECT format('a right for %s on %s', CASE WHEN a.grantee = 0 THEN 'everybody' ELSE a.grantee::regrole::text END, c.relname) FROM pg_class c
                        CROSS JOIN LATERAL (SELECT * FROM aclexplode(c.relacl) UNION ALL SELECT x.* FROM pg_attribute t CROSS JOIN LATERAL aclexplode(t.attacl) x WHERE t.attrelid = c.oid) a
                    WHERE c.relnamespace = to_regnamespace($1) AND a.grantee <> ALL (ARRAY[current_user::regrole::oid, to_regrole($2)::oid])
                UNION ALL SELECT format('a right for %s', CASE WHEN a.grantee = 0 THEN 'everybody' ELSE a.grantee::regrole::text END) FROM pg_namespace n CROSS JOIN LATERAL aclexplode(n.nspacl) a
                    WHERE n.nspname = $1 AND a.grantee <> ALL (ARRAY[current_user::regrole::oid, to_regrole($2)::oid])
                UNION ALL SELECT format('%s in %s', p.proname, used.place) FROM (
                        SELECT format('the constraint %s', conname) AS place, conbin::text AS tree FROM pg_constraint WHERE connamespace = to_regnamespace($1) AND conbin IS NOT NULL
                        UNION ALL SELECT format('the default of %s.%s', c.relname, a.attname), d.adbin::text FROM pg_attrdef d JOIN pg_class c ON c.oid = d.adrelid JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = d.adnum
                            WHERE c.relnamespace = to_regnamespace($1)
                        UNION ALL SELECT format('the default of %s', typname), typdefaultbin::text FROM pg_type WHERE typnamespace = to_regnamespace($1) AND typdefaultbin IS NOT NULL
                    ) used CROSS JOIN LATERAL regexp_matches(used.tree, ':(funcid|opfuncid|opno) ([0-9]+)', 'g') one LEFT JOIN pg_operator o ON one[1] = 'opno' AND o.oid = one[2]::oid
                    JOIN pg_proc p ON p.oid = CASE WHEN one[1] = 'opno' THEN o.oprcode::oid ELSE one[2]::oid END
                    WHERE p.provolatile <> 'i' AND NOT (p.pronamespace = to_regnamespace($1) AND p.proname = '{CompanyFunction}')
                        AND NOT (p.pronamespace = 'pg_catalog'::regnamespace AND p.proname = ANY ($3))
            ) things ORDER BY what LIMIT 10
            """, row => row.GetString(0), cancellationToken, schema, reader, HarmlessFunctions).ConfigureAwait(false);
        if (found.Count > 0)
            throw new ModuleRefusalException(ModuleObstacles.NotSeparated, string.Join("; ", found));
        // Its migrations may have changed it.
        await connection.RunAsync($"{CompanyFunctionOf(schema, true)} ALTER FUNCTION {Sql.Name(schema)}.{CompanyFunction}() SECURITY INVOKER RESET ALL", cancellationToken).ConfigureAwait(false);
    }

    /// <summary>Functions whose result changes and that read no table. They may stand in defaults and constraints.</summary>
    private static readonly string[] HarmlessFunctions =
    [
        "now", "clock_timestamp", "statement_timestamp", "transaction_timestamp", "timeofday", "nextval", "random", "gen_random_uuid", "uuidv4", "uuidv7",
        "to_char", "to_date", "to_timestamp", "date", "time", "timestamp", "timestamptz", "timezone", "date_trunc", "date_part", "extract", "age", "concat", "concat_ws", "format",
        "to_json", "to_jsonb", "json_build_object", "jsonb_build_object", "json_build_array", "jsonb_build_array",
        // Comparing a day with a moment depends on the time zone.
        "date_lt_timestamptz", "date_le_timestamptz", "date_eq_timestamptz", "date_gt_timestamptz", "date_ge_timestamptz", "date_ne_timestamptz",
        "timestamptz_lt_date", "timestamptz_le_date", "timestamptz_eq_date", "timestamptz_gt_date", "timestamptz_ge_date", "timestamptz_ne_date",
        "timestamptz_pl_interval", "timestamptz_mi_interval",
    ];
}
