using System.Data.Common;
using Lozema.Admin.AddOns;
using Lozema.Admin.Administration;
using Lozema.Admin.Approvals;
using Lozema.Admin.Audit;
using Lozema.Admin.Dashboard;
using Lozema.Admin.Notices;
using Lozema.Admin.Host.Database;
using Lozema.Admin.Host.Files;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Inventory;
using Lozema.Admin.Jobs;
using Lozema.Admin.Marks;
using Lozema.Admin.Sales;
using Lozema.Admin.Settings;
using Lozema.Admin.Tasks;
using Lozema.Admin.Texts;
using Lozema.AspNetCore;
using Lozema.AspNetCore.Culture;
using Lozema.AspNetCore.Hosting;
using Lozema.Modules.Hosting;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Serenity.Extensions.DependencyInjection;

namespace Lozema.Admin.Host;

/// <summary>Registers the services of the application and the order in which a request passes through them.</summary>
public static class AdminHost
{
    /// <summary>More than the 100 connections to PostgreSQL that Npgsql opens at most, so that some are left when each connection holds one.</summary>
    private const int ReadyThreads = 128;

    public static void AddAdminHost(this WebApplicationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        var services = builder.Services;
        var configuration = builder.Configuration;

        // The framework waits for the database without giving its thread back. When more people than the server has processors wait for one locked row,
        // the one who holds it finds no thread to go on, and the whole server stands still until .NET has added threads, one or two in a second.
        ThreadPool.GetMinThreads(out var workers, out var forInput);
        ThreadPool.SetMinThreads(Math.Max(workers, ReadyThreads), forInput);

        builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);
        builder.WebHost.UseSerenityStaticAssets();
        DbProviderFactories.RegisterFactory("Npgsql", Npgsql.NpgsqlFactory.Instance);

        services.AddApplicationPartsFeatureToggles(configuration, disableUnknown: true);
        services.AddApplicationPartsTypeSource();
        services.ConfigureSections(configuration);
        services.AddForwardedHeadersSettings();

        var keys = services.AddDataProtection().SetApplicationName("Lozema.Admin");
        if (configuration["DataProtection:FolderPath"] is { Length: > 0 } folder)
            keys.PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(builder.Environment.ContentRootPath, folder)));

        // A browser takes a cookie with this beginning only over HTTPS, for the whole site and from this host alone. Development runs without HTTPS.
        var host = builder.Environment.IsDevelopment() ? "" : "__Host-";
        services.AddAntiforgery(options =>
        {
            options.HeaderName = "X-CSRF-TOKEN";
            options.Cookie.Name = host + "lozema-antiforgery";
            options.Cookie.Path = "/";
        });
        services.AddAccountRateLimiter();
        // No body, so that UseLozemaErrorPages answers in the language of the reader.
        services.PostConfigure<RateLimiterOptions>(options => options.OnRejected = (context, _) =>
        {
            context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            context.HttpContext.Response.Headers.RetryAfter = "60";
            return ValueTask.CompletedTask;
        });
        services.Configure<JsonOptions>(options => JSON.Defaults.Populate(options.JsonSerializerOptions));
        services.Configure<UserEntityOptions>(options => options.RowType = typeof(UserRow));
        services.AddControllersWithViews(options =>
        {
            options.Filters.Add<AutoValidateAntiforgeryIgnoreBearerAttribute>();
            options.Filters.Add<AntiforgeryCookieResultFilterAttribute>();
            options.Filters.Add<AccountSetupFilter>();
            options.Filters.Add<RefusalLog.Filter>();
        });
        services.AddServiceEndpointConventions();

        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options =>
        {
            options.Cookie.Name = host + "lozema-session";
            options.Cookie.Path = "/";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Lax;
            options.LoginPath = "/account/sign-in";
            options.ReturnUrlParameter = "returnUrl";
            // The session in the database ends sooner, after the time without use that SystemSettings says.
            options.ExpireTimeSpan = TimeSpan.FromHours(SessionStore.LongestHours);
            options.SlidingExpiration = true;
            // The browser shows the 403 page of UseLozemaErrorPages instead of moving to another address.
            options.Events.OnRedirectToAccessDenied = context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            };
        }).AddCookie(SecondFactorController.BetweenSteps, options =>
        {
            options.Cookie.Name = host + "lozema-between-steps";
            options.Cookie.Path = "/";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.ExpireTimeSpan = TimeSpan.FromMinutes(5);
            options.SlidingExpiration = false;
        });
        // A year. The hosts below this one join only when the settings say so, because they may belong to something else that has no HTTPS yet.
        services.AddHsts(options =>
        {
            options.MaxAge = TimeSpan.FromDays(365);
            options.IncludeSubDomains = configuration.GetValue<bool>("Hsts:IncludeSubDomains");
        });
        services.AddSingleton<SessionStore>();
        services.AddSingleton<IAccountSessionStore>(provider => provider.GetRequiredService<SessionStore>());
        services.AddAccountSessions();

        services.AddSingleton<DatabaseMigrator>();
        services.AddSingleton<FirstAdministrator>();
        services.AddSingleton<DemoData>();
        services.AddSingleton<IPermissionService, PermissionService>();
        services.AddSingleton<PermissionKeyLister>();
        services.AddSingleton<ModulePermissionKeys>();
        services.AddSingleton<IPermissionKeyLister>(provider => provider.GetRequiredService<ModulePermissionKeys>());
        services.AddSingleton<IRolePermissionService, RolePermissionService>();
        services.AddSingleton(new QuickSignIn(builder.Environment, builder.Environment.ContentRootPath));
        services.AddSingleton<PasswordSignIn>();
        services.AddSingleton<PasswordChange>();
        services.AddSingleton<RecentPassword>();
        services.AddSingleton<OwnPasswordRequirement>();
        services.AddSingleton<IAccountSetupRequirement>(provider => provider.GetRequiredService<OwnPasswordRequirement>());
        services.AddSingleton<SystemSettings>();
        services.AddSingleton<IAccountSetupRequirement, SecondStepRequirement>();
        services.AddSingleton<MailSettings>();
        services.AddSingleton<CustomerReach>();
        services.AddSingleton<MailOutbox>();
        services.AddSingleton<MailDelivery>();
        services.AddHostedService(provider => provider.GetRequiredService<MailDelivery>());
        services.AddSingleton<InvitationService>();
        services.AddSingleton<NoticeStore>();
        services.AddSingleton<ApprovalDesk>();
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<SecondFactorService>();
        services.AddSingleton<AccessRules>();
        services.AddSingleton<AuditLog>();
        services.AddSingleton<ListExport>();
        services.AddSingleton<AuditNamesReader>();
        services.AddSingleton<HiddenChanges>();
        services.AddTransient<ProductBulk>();
        services.AddSingleton<ICustomerChannel, CustomerEmail>();
        services.AddSingleton<CustomerNotices>();
        services.AddSingleton<OrderAccess>();
        services.AddTransient<OrderFlow>();
        services.AddTransient<OrderDrafts>();
        services.AddSingleton<OrderMoney>();
        services.AddSingleton<StockLedger>();
        services.AddSingleton<StockDesk>();
        services.AddSingleton<HandledRequests>();
        services.AddTransient<ProductImport>();
        services.AddSingleton<ImportFiles>();
        services.AddSingleton<ProductPictures>();
        services.AddSingleton<IFileScanner, ClamScanner>();
        services.AddSingleton<DashboardFigures>();
        services.AddSingleton<AuditDays>();
        services.AddSingleton<AuditRetention>();
        services.AddSingleton<AuditArchiver>();
        services.AddLozemaThemes();
        services.AddSingleton<Preferences>();
        services.AddSingleton<SavedViews>();
        services.AddSingleton<RecordMarks>();
        services.AddSingleton<IMarkSubject, ProductMarks>();
        services.AddSingleton<DashboardBoards>();
        services.AddUserProvider<UserAccessor, UserRetrieveService>();
        services.AddHttpContextItemsAccessor();
        services.AddPasswordHashing();
        services.AddPasswordStrengthValidator();
        services.AddSingleton<NewPassword>();
        services.AddSingleton<SavedLanguage>();
        services.AddSingleton<ISavedLanguage>(provider => provider.GetRequiredService<SavedLanguage>());
        services.AddLozemaLanguage();
        services.AddLocalTextInitializer();
        services.AddSingleton<SavedTexts>();
        services.AddSingleton<MissingTexts>();
        services.AddHostedService(provider => provider.GetRequiredService<MissingTexts>());
        services.AddSingleton<IJob, OldSessionsJob>();
        services.AddSingleton<IJob, FoundTextsJob>();
        services.AddSingleton<IJob>(provider => provider.GetRequiredService<AuditArchiver>());
        services.AddSingleton<JobRunner>();
        services.AddHostedService(provider => provider.GetRequiredService<JobRunner>());
        services.Replace(ServiceDescriptor.Singleton<ITextLocalizer, NotingTextLocalizer>());
        services.AddDynamicScripts().AddCssAndScriptBundling();
        services.AddSingleton<LocalTextPermissionFilter>();
        services.AddSingleton<ILocalTextPermissionFilter, PageTexts>();
        services.AddServiceHandlers();
        // The save handlers of the framework ask for it, although no field of this application holds a file yet.
        services.AddUploadStorage();
        services.AddSingleton<ModuleKit>();
        services.AddLozemaModules<AdminModuleHost>(configuration, options =>
        {
            options.ConnectionString = configuration["Data:Default:ConnectionString"] ?? "";
            options.MigrationConnectionString = configuration["Data:Migrations:ConnectionString"] ?? "";
        });
        services.AddTasks();
        services.AddSingleton<ModuleNames>();
        services.AddSingleton<IJob, UpdateJob>();
        services.AddSingleton<IJob, ConfigurationJob>();
        services.AddOptions<UsageReportOptions>().Bind(configuration.GetSection(UsageReportOptions.Section));
        // Agreed is one receiver. A redirect would hand the report to another one.
        services.AddHttpClient(UsageReport.ClientName, client => client.Timeout = TimeSpan.FromSeconds(30)).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false });
        services.AddSingleton<UsageReport>();
        services.AddSingleton<IJob, UsageReportJob>();
        services.AddHealthChecks().AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);
    }

    public static void UseAdminHost(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        RowFieldsProvider.SetDefaultFrom(app.Services);
        app.InitializeLocalTexts();
        OwnTexts.Load(app.Services.GetRequiredService<ILocalTextRegistry>());
        app.Services.GetRequiredService<DatabaseMigrator>().PrepareForStart();
        app.Services.GetRequiredService<QuickSignIn>().Prepare(app.Services.GetRequiredService<ISqlConnections>(), app.Services.GetRequiredService<IPasswordHashService>(), app.Services.GetRequiredService<AuditLog>());
        // Before the saved texts, which may replace a name that a module brings.
        app.Services.GetRequiredService<ModuleConfigurations>().LoadAsync(CancellationToken.None).GetAwaiter().GetResult();
        app.Services.GetRequiredService<ModuleRuntime>().RefreshAsync(CancellationToken.None).GetAwaiter().GetResult();
        app.Services.GetRequiredService<ModuleNames>().Follow();
        app.Services.GetRequiredService<UpdateDesk>().NoteCoreAsync(CancellationToken.None).GetAwaiter().GetResult();
        app.Services.GetRequiredService<SavedTexts>().Load();

        if (app.Configuration.GetValue<bool>("UseForwardedHeaders"))
            app.UseForwardedHeaders();
        app.UseLozemaSecurityHeaders();
        app.UseRefusalLog();
        // For every cookie, those of the framework included. Only development may run without HTTPS.
        app.UseCookiePolicy(new CookiePolicyOptions
        {
            Secure = app.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always,
            MinimumSameSitePolicy = SameSiteMode.Lax,
        });
        if (app.Environment.IsDevelopment())
        {
            app.UseDeveloperExceptionPage();
            app.UseLozemaStatusPages(ThemeOf);
        }
        else
        {
            app.UseLozemaErrorPages(ThemeOf);
            app.UseHsts();
            app.UseHttpsRedirection();
        }

        app.UseLozemaStaticFiles();
        app.UseComponentLibrary();
        app.UseRouting();
        app.UseRateLimiter();
        app.UseSessionTime();
        app.UseAuthentication();
        app.UseLozemaLanguage();
        app.UseAuthorization();
        app.UseDynamicScripts();
        app.MapControllers();
        // "live" says that the process answers; "ready" also asks the database.
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains("ready") });
    }

    private static string ThemeOf(HttpContext context) =>
        context.RequestServices.GetRequiredService<Preferences>().ShownTo(context.User).ShownTheme;
}
