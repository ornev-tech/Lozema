using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Lozema.Admin.Host.Database;

/// <summary>Ready means that the database answers and has every migration this version needs.</summary>
public sealed class DatabaseHealthCheck(DatabaseMigrator migrator) : IHealthCheck
{
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            var pending = migrator.Pending().Count;
            return Task.FromResult(pending == 0 ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy($"{pending} migrations are missing"));
        }
        catch (Npgsql.NpgsqlException error)
        {
            return Task.FromResult(HealthCheckResult.Unhealthy("The database does not answer", error));
        }
    }
}
