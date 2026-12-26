using Lozema.Admin.Host;
using Lozema.Admin.Host.Commands;

var builder = WebApplication.CreateBuilder(args);
// Settings for this application only, such as Lozema_Data__Default__ConnectionString.
builder.Configuration.AddEnvironmentVariables("Lozema_");
builder.AddAdminHost();

var app = builder.Build();
if (await AdminCommands.RunAsync(app, args) is int exitCode)
    return exitCode;

app.UseAdminHost();
await app.RunAsync();
return 0;
