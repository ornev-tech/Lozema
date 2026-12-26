using System.Collections.Concurrent;
using Lozema.Admin.Administration;
using Lozema.Admin.Host;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.HttpsPolicy;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Serenity.Services;
using Xunit;

namespace Lozema.Admin.Tests;

/// <summary>What the log says when somebody is refused, and what a new password may be.</summary>
public sealed class SecurityLogTests(AdminServer server)
{
    [Fact]
    public async Task A_refused_sign_in_is_in_the_log_without_what_was_typed()
    {
        using var lines = new Lines(server);
        using var browser = server.Browser();
        (await AdminServer.SignInAsync(browser, "My-secret-in-the-wrong-field", "x")).Dispose();
        (await AdminServer.SignInAsync(browser, AdminServer.WithoutRights, "Wrong-password-7310")).Dispose();
        Assert.Contains(lines.All, line => line.Contains("Sign-in with an unknown name", StringComparison.Ordinal));
        Assert.Contains(lines.All, line => line.StartsWith("Password of user ", StringComparison.Ordinal) && line.Contains("wrong password", StringComparison.Ordinal));
        Assert.DoesNotContain(lines.All, line => line.Contains("My-secret", StringComparison.Ordinal) || line.Contains("7310", StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_refused_page_service_and_form_are_in_the_log()
    {
        using var browser = await server.SignedInAsync(AdminServer.WithoutRights);
        using var lines = new Lines(server);
        (await browser.GetAsync(new Uri("/people?search=somebody%0Aelse", UriKind.Relative), TestContext.Current.CancellationToken)).Dispose();
        (await AdminServer.CallAsync(browser, "/Services/Administration/User/List")).Dispose();
        // Everybody may ask this one, and it looks inside whether the list is one of the application.
        (await AdminServer.CallAsync(browser, "/Services/Settings/SavedView/Save", """{"List":"nothing","Name":"x"}""")).Dispose();
        using var empty = new FormUrlEncodedContent([]);
        (await browser.PostAsync(new Uri("/account/language", UriKind.Relative), empty, TestContext.Current.CancellationToken)).Dispose();
        Assert.Contains(lines.All, line => line.StartsWith("Refused, no right: GET /people, user ", StringComparison.Ordinal) && !line.Contains("user none", StringComparison.Ordinal));
        Assert.Contains(lines.All, line => line.StartsWith("Refused, no right: POST /Services/Administration/User/List, user ", StringComparison.Ordinal));
        Assert.Contains(lines.All, line => line.StartsWith("Refused, no right: POST /Services/Settings/SavedView/Save, user ", StringComparison.Ordinal));
        Assert.Contains(lines.All, line => line.StartsWith("Refused, no token: POST /account/language, user ", StringComparison.Ordinal));
        Assert.DoesNotContain(lines.All, line => line.Contains("somebody", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("123qweasdzxc", "PasswordIsKnown")]
    [InlineData("1QAZ2wsx3edc", "PasswordIsKnown")]
    [InlineData("aaaaaaaabbbb", "PasswordIsKnown")]
    [InlineData("Mona.Adel-2026", "PasswordHasName")]
    [InlineData("LozemaLozema!1", "PasswordHasName")]
    [InlineData("short", "MinPasswordLength")]
    [InlineData("قهوة الصباح على الشرفة", null)]
    [InlineData("four small words here", null)]
    [InlineData("mona.adel likes green tea", null)]
    public void A_new_password_is_long_unknown_and_not_the_name(string password, string? problem)
    {
        var rules = server.Services.GetRequiredService<NewPassword>();
        var error = Record.Exception(() => rules.Validate(password, "mona.adel"));
        Assert.Equal(problem, (error as ValidationError)?.ErrorCode);
    }

    [Fact]
    public void Browsers_remember_for_a_year_that_this_host_has_https()
    {
        var hsts = server.Services.GetRequiredService<IOptions<HstsOptions>>().Value;
        Assert.True(hsts.MaxAge >= TimeSpan.FromDays(365));
        Assert.False(hsts.IncludeSubDomains);
    }

    /// <summary>The lines of the two parts that watch for this, while it lives. Other tests run beside it, so nothing is counted.</summary>
    private sealed class Lines : ILoggerProvider
    {
        private readonly ConcurrentQueue<string> lines = [];
        private volatile bool over;

        public Lines(AdminServer server) => server.Services.GetRequiredService<ILoggerFactory>().AddProvider(this);

        public IReadOnlyCollection<string> All => lines;

        public ILogger CreateLogger(string categoryName) => new Watched(this, categoryName == typeof(RefusalLog).FullName || categoryName == typeof(PasswordSignIn).FullName || categoryName == typeof(SecondFactorService).FullName);

        public void Dispose() => over = true;

        private sealed class Watched(Lines owner, bool isWanted) : ILogger
        {
            public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
            public bool IsEnabled(LogLevel logLevel) => isWanted && !owner.over;
            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
                owner.lines.Enqueue(formatter(state, exception));
        }
    }
}
