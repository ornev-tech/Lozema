using System.Text;
using System.Text.Json;

namespace Lozema.Modules.Probe;

/// <summary>Packages of the probe with another name, version or content for each test.</summary>
public static class ProbePackage
{
    public static Dictionary<string, byte[]> Files(string id = "test.probe", string version = "1.0.0", string core = "*", object? dependencies = null, object? texts = null, object? network = null, object? features = null)
    {
        var assembly = typeof(ProbePackage).Assembly.Location;
        var words = JsonSerializer.SerializeToUtf8Bytes(texts ?? new { });
        return new()
        {
            [ModuleManifest.FileName] = JsonSerializer.SerializeToUtf8Bytes(new
            {
                schema = 1,
                id,
                version,
                name = new { ar = "مسبار", en = "Probe" },
                description = new { ar = "للاختبار", en = "For tests" },
                publisher = "Tests",
                license = "MIT",
                core,
                dependencies = dependencies ?? new { },
                assembly = Path.GetFileName(assembly),
                rights = new object[]
                {
                    new { key = "See", name = new { ar = "عرض", en = "See" } },
                    new { key = "Do", name = new { ar = "تنفيذ", en = "Do" }, implies = new[] { "See" } },
                },
                menu = new[] { new { page = "", name = new { ar = "صفحة المسبار", en = "Probe page" }, icon = "box", right = "See" } },
                access = new { network = network ?? Array.Empty<object>(), events = new[] { "core/administration.role/*", "test.other/told" } },
                features = features ?? Array.Empty<object>(),
            }),
            ["lib/" + Path.GetFileName(assembly)] = File.ReadAllBytes(assembly),
            ["web/probe.js"] = Encoding.UTF8.GetBytes("export default () => {};"),
            ["web/page.html"] = Encoding.UTF8.GetBytes("<script>alert(1)</script>"),
            ["texts/ar.json"] = words,
            ["texts/en.json"] = words,
            ["migrations/0001_steps.up.sql"] = Encoding.UTF8.GetBytes("CREATE TABLE steps (step_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, step text NOT NULL);"),
            ["migrations/0001_steps.down.sql"] = Encoding.UTF8.GetBytes("DROP TABLE steps;"),
        };
    }

    /// <summary>Adds a migration, or changes one.</summary>
    public static Dictionary<string, byte[]> With(this Dictionary<string, byte[]> files, string migration, string up, string down)
    {
        ArgumentNullException.ThrowIfNull(files);
        files[$"migrations/{migration}.up.sql"] = Encoding.UTF8.GetBytes(up);
        files[$"migrations/{migration}.down.sql"] = Encoding.UTF8.GetBytes(down);
        return files;
    }
}
