using System.Security.Claims;
using Lozema.Admin.Settings;

namespace Lozema.Admin.Host.Identity;

/// <summary>When the second step is asked of everyone, a person without it sets it up before anything else opens. The own password comes first.</summary>
public sealed class SecondStepRequirement(SystemSettings settings) : IAccountSetupRequirement
{
    public int Order => 20;

    public string SetupUrl => "~/account/second-factor";

    public bool IsRequired(ClaimsPrincipal user) => settings.MustSetUpSecondStep(user);

    public string GetMessage(ITextLocalizer localizer) => SystemSettingsTexts.SetUpNow.ToString(localizer);
}
