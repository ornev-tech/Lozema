namespace Lozema.Admin.Administration;

/// <summary>A short name for a browser and its system, from what the browser says about itself. It helps to recognize a session and proves nothing.</summary>
public static class BrowserNames
{
    // The order matters: Edge and Opera also call themselves Chrome, Chrome also Safari, Android also Linux, and an iPhone also Mac.
    private static readonly (string Mark, string Name)[] Browsers =
        [("Edg", "Edge"), ("OPR/", "Opera"), ("SamsungBrowser", "Samsung Internet"), ("Firefox/", "Firefox"), ("Chrome/", "Chrome"), ("CriOS/", "Chrome"), ("Safari/", "Safari")];
    private static readonly (string Mark, string Name)[] Systems =
        [("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"), ("Windows", "Windows"), ("Mac OS", "macOS"), ("Linux", "Linux")];

    /// <summary>For example "Chrome, Windows", or null when nothing is recognized.</summary>
    public static string? Of(string? userAgent)
    {
        string?[] found = [Find(Browsers, userAgent), Find(Systems, userAgent)];
        var known = string.Join(", ", found.OfType<string>());
        return known.Length > 0 ? known : null;
    }

    private static string? Find((string Mark, string Name)[] names, string? text) =>
        names.FirstOrDefault(x => text?.Contains(x.Mark, StringComparison.Ordinal) == true).Name;
}
