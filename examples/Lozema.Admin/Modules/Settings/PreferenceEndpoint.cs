using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Settings;

public sealed class PreferenceRequest : ServiceRequest
{
    /// <summary>Only what changes. The rest stays as it is.</summary>
    public PreferenceChoices? Choices { get; set; }
    /// <summary>Names of choices that go back to the default.</summary>
    public List<string>? Reset { get; set; }
}

public sealed class PreferenceResponse : ServiceResponse
{
    /// <summary>Null where the person has the default.</summary>
    public required PreferenceChoices Choices { get; init; }
    public required Appearance Shown { get; init; }
    public required Appearance Defaults { get; init; }
}

/// <summary>The choices of the signed-in person, and never of somebody else. Everyone may use it, so it needs no right.</summary>
[Route("Services/Settings/Preference/[action]")]
[ConnectionKey("Default"), ServiceAuthorize]
public sealed class PreferenceEndpoint(Preferences preferences) : ServiceEndpoint
{
    [HttpPost]
    public PreferenceResponse Retrieve(ServiceRequest request)
    {
        var chosen = preferences.Find(User) ?? new();
        return new() { Choices = chosen, Shown = preferences.Defaults.With(chosen), Defaults = preferences.Defaults };
    }

    [HttpPost]
    public PreferenceResponse Update(PreferenceRequest request)
    {
        preferences.Save(User, request?.Choices, request?.Reset);
        return Retrieve(new());
    }
}
