using System.Collections;
using System.Data;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using NpgsqlTypes;

namespace Lozema.Modules.Hosting;

/// <summary>Runs the commands of a module in its own schema, for one company.</summary>
/// <param name="roles">Set for a module that runs in a process of its own. It is signed in as its own user then, and is not trusted with anything here.</param>
/// <param name="version">The version that runs the commands. When another one is installed by now, they are refused, because the tables may be others too.</param>
internal sealed class ModuleDatabase(ModuleStore store, ModuleRoles? roles, string moduleId, int companyId, SemanticVersion? version = null) : IModuleDatabase
{
    /// <summary>A module that needs more rows reads them in parts.</summary>
    public const int MostRows = 10_000;
    /// <summary>All results of one <see cref="RunAsync(IReadOnlyList{ModuleCommand}, CancellationToken)"/> together.</summary>
    public const int MostBytes = 8_000_000;
    private const int MostCommands = 100;
    private const int StatementSeconds = 10;

    public async Task<IReadOnlyList<ModuleResult>> RunAsync(IReadOnlyList<ModuleCommand> commands, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(commands);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(commands.Count, MostCommands);
        await using var connection = roles is null ? await store.OpenAsync(cancellationToken).ConfigureAwait(false) : await roles.OpenForCompanyAsync(moduleId, companyId, cancellationToken).ConfigureAwait(false);
        var (user, process) = (connection.UserName!, connection.ProcessID);
        try
        {
            return await RunAsync(connection, commands, cancellationToken).ConfigureAwait(false);
        }
#pragma warning disable CA1031 // Whatever it was, it goes on from here.
        catch (Exception error) when (roles is not null)
#pragma warning restore CA1031
        {
            // A command can be written so that it goes on when it is asked to end. Then its connection is ended.
            if (cancellationToken.IsCancellationRequested || connection.State != ConnectionState.Open)
                await roles.EndAsync(user, process).ConfigureAwait(false);
            // The module may have ended the transaction itself, so what failed is not always taken back.
            if (await roles.CleanAsync(user).ConfigureAwait(false) || error is ModuleMisuseException)
                throw new ModuleMisuseException("It tried to leave something in the database outside of its tables.");
            System.Runtime.ExceptionServices.ExceptionDispatchInfo.Throw(Said(error));
            throw;
        }
        catch (PostgresException error)
        {
            throw Said(error);
        }

        static Exception Said(Exception error) => error is PostgresException problem ? new ModuleDatabaseException(problem.MessageText, problem.SqlState, problem.ConstraintName, problem) : error;
    }

    private async Task<IReadOnlyList<ModuleResult>> RunAsync(NpgsqlConnection connection, IReadOnlyList<ModuleCommand> commands, CancellationToken cancellationToken)
    {
        await using var transaction = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        // Many calls of a module run beside each other, and none beside a change of its tables.
        await connection.RunAsync("SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 0))", cancellationToken, ModuleSchema.LockOf(moduleId)).ConfigureAwait(false);
        if (version is not null && await connection.OneAsync<string>("""SELECT "Version" FROM "Modules" WHERE "ModuleId" = $1""", cancellationToken, moduleId).ConfigureAwait(false) is { } installed && installed != version.ToString())
            throw new InvalidOperationException($"Version {version} of the module was replaced by {installed}.");
        await connection.RunAsync($"SELECT set_config('search_path', $1, true), set_config('{ModuleSchema.CompanySetting}', $2, true), set_config('statement_timeout', $3, true)",
            cancellationToken, Sql.Name(ModuleSchema.NameOf(moduleId)), companyId.ToString(CultureInfo.InvariantCulture), $"{StatementSeconds}s").ConfigureAwait(false);
        var results = new List<ModuleResult>();
        long left = MostBytes;
        foreach (var command in commands)
        {
            var (result, size) = await RunAsync(connection, command, left, cancellationToken).ConfigureAwait(false);
            results.Add(result);
            left -= size;
        }
        if (roles is not null && await connection.OneAsync<bool>(ModuleRoles.LeavesTraces("session_user"), cancellationToken).ConfigureAwait(false))
            throw new ModuleMisuseException("");
        await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
        return results;
    }

    private static async Task<(ModuleResult Result, long Size)> RunAsync(NpgsqlConnection connection, ModuleCommand asked, long most, CancellationToken cancellationToken)
    {
#pragma warning disable CA2100 // The text comes from the code of the module, and its values are parameters.
        await using var command = new NpgsqlCommand(asked.Sql, connection);
#pragma warning restore CA2100
        foreach (var (name, value) in asked.Values)
            // PostgreSQL reads the text as the type that stands at this place.
            command.Parameters.Add(new NpgsqlParameter(name, NpgsqlDbType.Unknown) { Value = (object?)TextOf(value) ?? DBNull.Value });
        // One value after the other, so that a huge one is noticed before it takes the memory of the application.
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SequentialAccess, cancellationToken).ConfigureAwait(false);
        var rows = new List<JsonObject>();
        long size = 0;
        while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            if (rows.Count == MostRows)
                throw new InvalidOperationException($"A query of a module may return at most {MostRows} rows. Add LIMIT.");
            var row = new JsonObject();
            for (var i = 0; i < reader.FieldCount; i++)
            {
                JsonNode? value = null;
                if (!await reader.IsDBNullAsync(i, cancellationToken).ConfigureAwait(false))
                {
                    // Each value costs something, also an empty one.
                    if ((size += 16 + reader.GetBytes(i, 0, null, 0, 0)) > most)
                        throw new InvalidOperationException($"The queries of a module may return at most {MostBytes / 1_000_000} MB at once. Read less, or in parts.");
                    value = reader.GetDataTypeName(i) is "jsonb" or "json" ? JsonNode.Parse(reader.GetString(i)) : NodeOf(reader.GetValue(i));
                }
                row[reader.GetName(i)] = value;
            }
            rows.Add(row);
        }
        return (new(rows, Math.Max(0, reader.RecordsAffected)), size);
    }

    /// <summary>A value as PostgreSQL reads it. A list becomes an array, for <c>= ANY(@ids)</c>, and an object stays JSON.</summary>
    private static string? TextOf(JsonNode? value) => value switch
    {
        null => null,
        JsonArray list => ArrayOf(list),
        JsonValue one when one.GetValueKind() == JsonValueKind.String => one.GetValue<string>(),
        _ => value.ToJsonString(ModuleJson.Options),
    };

    private static string ArrayOf(JsonArray list)
    {
        var text = new StringBuilder("{");
        foreach (var one in list)
        {
            if (text.Length > 1)
                text.Append(',');
            if (TextOf(one) is { } value)
                text.Append('"').Append(value.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("\"", "\\\"", StringComparison.Ordinal)).Append('"');
            else
                text.Append("NULL");
        }
        return text.Append('}').ToString();
    }

    private static JsonNode? NodeOf(object value) => value switch
    {
        string text => JsonValue.Create(text),
        // Every moment is in UTC.
        DateTime time => JsonValue.Create(time.Kind == DateTimeKind.Utc ? time.ToString("yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'", CultureInfo.InvariantCulture) : time.ToString("yyyy-MM-dd'T'HH:mm:ss.FFFFFFF", CultureInfo.InvariantCulture)),
        byte[] bytes => JsonValue.Create(Convert.ToBase64String(bytes)),
        IEnumerable list => new JsonArray([.. list.Cast<object?>().Select(one => one is null ? null : NodeOf(one))]),
        _ => JsonSerializer.SerializeToNode(value, value.GetType(), ModuleJson.Options),
    };
}

/// <summary>A module tried something that no mistake explains. Its process is ended.</summary>
internal sealed class ModuleMisuseException(string message) : Exception(message);
