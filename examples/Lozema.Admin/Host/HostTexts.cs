namespace Lozema.Admin.Host;

/// <summary>Arabic is written here, English in texts/resources/site.texts.en.json. A missing English text shows the Arabic one.</summary>
[NestedLocalTexts(Prefix = "Site.Host.")]
public static class HostTexts
{
    /// <summary>How many rows of a group the page of a list has.</summary>
    public static readonly LocalText OnThisPage = "{0} في هذه الصفحة";
}
