using System.Globalization;
using Lozema.Admin.Host.Identity;
using Lozema.Admin.Inventory;
using Lozema.Admin.Settings;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Serenity.Extensions;

namespace Lozema.Admin.Administration;

public sealed class RightsGroup
{
    public required string Name { get; init; }
    /// <summary>The key of each right, and its name in the language of the reader.</summary>
    public required IReadOnlyDictionary<string, string> Rights { get; init; }
}

/// <summary>One rule in the words of the reader, and as a regular expression that a script can test.</summary>
public sealed record PasswordRule(string Text, string Pattern);

/// <summary>What the scripts of the pages need to know of the server.</summary>
public sealed class PeoplePageModel
{
    /// <summary>Nobody changes their own access, so the page does not offer it.</summary>
    public required int OwnId { get; init; }
    public required string AdministratorKey { get; init; }
    public required IReadOnlyList<RightsGroup> Groups { get; init; }
    /// <summary>What a new password needs, as the server checks it.</summary>
    public required IReadOnlyList<PasswordRule> PasswordRules { get; init; }
    /// <summary>The number of each warehouse and its name. Only for the list of people, like the views.</summary>
    public IReadOnlyDictionary<int, string>? Warehouses { get; init; }
    public SavedViewsResponse? Views { get; init; }
}

[PageAuthorize(AdministrationPermissions.Security)]
public sealed class PeoplePages(ITextLocalizer texts, IPermissionKeyLister rights, SavedViews views, ISqlConnections connections, IOptions<MembershipSettings> membership) : Controller
{
    [HttpGet("~/people")]
    public IActionResult People() => View("~/Modules/Administration/Users/PeoplePage.cshtml", Model(views.Read(User, "people"), Warehouses()));

    [HttpGet("~/roles")]
    public IActionResult Roles() => View("~/Modules/Administration/Roles/RolesPage.cshtml", Model());

    private PeoplePageModel Model(SavedViewsResponse? seen = null, IReadOnlyDictionary<int, string>? warehouses = null) => new()
    {
        OwnId = int.Parse(User.GetIdentifier()!, CultureInfo.InvariantCulture),
        AdministratorKey = RoleKeys.Administrator,
        PasswordRules = [.. PasswordRules()],
        Views = seen,
        Warehouses = warehouses,
        Groups = [.. rights.ListPermissionKeys(includeRoles: false).Order(StringComparer.Ordinal).GroupBy(key => key[..(key.IndexOf(':', StringComparison.Ordinal) + 1)])
            .Select(group => new RightsGroup
            {
                Name = texts.TryGet("Permission." + group.Key) ?? group.Key.TrimEnd(':'),
                Rights = group.ToDictionary(key => key, key => texts.TryGet("Permission." + key) ?? key),
            })],
    };

    private Dictionary<int, string> Warehouses()
    {
        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "en";
        using var connection = connections.NewFor<WarehouseRow>();
        return connection.List<WarehouseRow>(query => query.Select(WarehouseRow.Fields.WarehouseId, WarehouseRow.Fields.ArabicName, WarehouseRow.Fields.EnglishName).OrderBy(WarehouseRow.Fields.Code))
            .ToDictionary(one => one.WarehouseId!.Value, one => (isEnglish ? one.EnglishName.TrimToNull() : null) ?? one.ArabicName!);
    }

    private IEnumerable<PasswordRule> PasswordRules()
    {
        var rules = membership.Value;
        yield return new(string.Format(CultureInfo.CurrentCulture, PeopleTexts.RuleLength.ToString(texts), rules.MinPasswordLength), $"^[^]{{{rules.MinPasswordLength.ToString(CultureInfo.InvariantCulture)},}}$");
        if (rules.RequireDigit)
            yield return new(PeopleTexts.RuleDigit.ToString(texts), "[0-9]");
        if (rules.RequireLowercase)
            yield return new(PeopleTexts.RuleLower.ToString(texts), "[a-z]");
        if (rules.RequireUppercase)
            yield return new(PeopleTexts.RuleUpper.ToString(texts), "[A-Z]");
        if (rules.RequireNonAlphanumeric)
            yield return new(PeopleTexts.RuleSymbol.ToString(texts), "[^A-Za-z0-9]");
    }
}
