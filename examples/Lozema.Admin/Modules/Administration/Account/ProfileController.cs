using System.Net.Mail;
using Lozema.Admin.Audit;
using Lozema.Admin.Host.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Lozema.Admin.Administration;

/// <summary>The own name and email. It needs no right, and touches nobody else's account.</summary>
[Route("account/profile"), Authorize]
public sealed class ProfileController(IUserRetrieveService users, ISqlConnections connections, ITwoLevelCache cache, AuditLog log,
    PasswordSignIn passwords, ITextLocalizer texts) : Controller
{
    private UserDefinition Account => users.ById(User.GetIdentifier()!) as UserDefinition ?? throw new InvalidOperationException("Nobody is signed in.");

    [HttpGet]
    public IActionResult Index() => Show(Account);

    [HttpPost("name"), ValidateAntiForgeryToken]
    public IActionResult Name([FromForm] string? displayName)
    {
        var name = displayName.TrimToNull();
        var problem = name is null ? AccountTexts.NameNeeded : name.Length > UserRow.Fields.DisplayName.Size ? AccountTexts.NameTooLong : null;
        if (problem is null)
            Save(update => update.Set(UserRow.Fields.DisplayName, name));
        return Show(Account, problem, displayName: problem is null ? null : displayName);
    }

    /// <summary>
    /// Asks for the password, because messages about the account will go to this address: an open screen must not be enough to take it over.
    /// Wrong tries count like those of signing in.
    /// </summary>
    [HttpPost("email"), ValidateAntiForgeryToken]
    public IActionResult Email([FromForm] string? email, [FromForm] string? current)
    {
        var wanted = email.TrimToNull();
        var problem = wanted is not null && (wanted.Length > UserRow.Fields.Email.Size || !MailAddress.TryCreate(wanted, out var read) || read.Address != wanted) ? AccountTexts.WrongEmail
            : passwords.Check(Account.Username, current, HttpContext.Connection.RemoteIpAddress) is null ? AccountTexts.WrongCurrentPassword
            : null;
        if (problem is null)
        {
            try
            {
                Save(update => update.Set(UserRow.Fields.Email, wanted)
                    .Set(UserRow.Fields.NormalizedEmail, wanted is null ? null : BaseUserRetrieveService.NormalizeEmail(wanted)));
            }
            // The database decides, so two people who take one address at the same moment cannot both get it.
            catch (Exception error) when (error.GetBaseException() is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                problem = AccessTexts.EmailTaken;
            }
        }
        return Show(Account, problem, email: problem is null ? null : email ?? "");
    }

    private void Save(Action<SqlUpdate> change)
    {
        var account = Account;
        using var connection = connections.NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        var before = AuditLog.Read(connection, new UserRow(), account.UserId);
        var update = new SqlUpdate(UserRow.Fields.TableName).Set(UserRow.Fields.UpdateDate, DateTime.UtcNow).Set(UserRow.Fields.UpdateUserId, account.UserId)
            .WhereEqual(UserRow.Fields.UserId, account.UserId);
        change(update);
        update.Execute(connection, ExpectedRows.One);
        var after = AuditLog.Read(connection, new UserRow(), account.UserId)!;
        log.Write(connection, AuditActions.Update, after, AuditLog.Compare(before, after));
        cache.InvalidateOnCommit(work, UserRow.Fields);
        work.Commit();
    }

    private ViewResult Show(UserDefinition account, LocalText? problem = null, string? displayName = null, string? email = null)
    {
        if (problem is not null)
            Response.StatusCode = StatusCodes.Status400BadRequest;
        var message = problem is not null ? new AccountMessage("danger", problem.ToString(texts))
            : HttpMethods.IsPost(Request.Method) ? new AccountMessage("success", AccountTexts.ProfileSaved.ToString(texts)) : null;
        return View("~/Modules/Administration/Account/Profile.cshtml", new ProfileModel(account.Username, displayName ?? account.DisplayName, email ?? account.Email, message));
    }
}

/// <summary>After a mistake it holds what was typed.</summary>
public sealed record ProfileModel(string Username, string? DisplayName, string? Email, AccountMessage? Message);
