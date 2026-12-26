using System.Security.Claims;
using Lozema.Admin.Administration;
using Lozema.AspNetCore.Culture;

namespace Lozema.Admin.Host.Identity;

/// <summary>Keeps the chosen language with the account, so it follows the person to another device.</summary>
public sealed class SavedLanguage(IUserRetrieveService users, ISqlConnections connections, ITwoLevelCache cache) : ISavedLanguage
{
    /// <summary>Asks for one answer in a language without changing the choice of the person: the check of staging reads every page in both.</summary>
    public const string OnceHeader = "Lozema-Language-Once";

    public string? Find(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        return LozemaCultures.Known(context.Request.Headers[OnceHeader]) ?? (Account(context.User) as UserDefinition)?.Language;
    }

    /// <summary>Does nothing for a visitor.</summary>
    public void Save(ClaimsPrincipal person, string language)
    {
        if (Account(person) is not UserDefinition account || account.Language == language)
            return;
        var fields = UserRow.Fields;
        using var connection = connections.NewFor<UserRow>();
        using var work = new UnitOfWork(connection);
        new SqlUpdate(fields.TableName).Set(fields.Language, language).WhereEqual(fields.UserId, account.UserId).Execute(connection, ExpectedRows.One);
        cache.InvalidateOnCommit(work, fields);
        work.Commit();
    }

    private IUserDefinition? Account(ClaimsPrincipal person) => person.GetIdentifier() is { Length: > 0 } id ? users.ById(id) : null;
}
