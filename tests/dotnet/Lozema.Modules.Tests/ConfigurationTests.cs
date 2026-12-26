using System.Text.Json;
using Xunit;

namespace Lozema.Modules.Tests;

/// <summary>Features in a manifest, and the signed values that a publisher gives them.</summary>
public sealed class ConfigurationTests
{
    private const string Place = "installation-1";
    private const string Module = "test.probe";
    private static readonly (string Private, string Public) Key = PublisherKey.Create();
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 12, 0, 0, TimeSpan.Zero);
    private static readonly ModuleFeature Board = new("new-board", ModuleFeatureKind.Switch, new("لوحة", "Board"), Json(false));
    private static readonly ModuleFeature Rows = new("most-rows", ModuleFeatureKind.Number, new("الصفوف", "Rows"), Json(20)) { Least = 1, Most = 100 };

    [Fact]
    public void A_file_counts_only_with_its_key_for_its_installation_and_as_what_it_is()
    {
        var file = With(new ManagedFeature(Module, "new-board") { Value = Json(true) }) with { Notes = new("جديد", "New") };
        var read = ManagedConfiguration.Read(file.ToArray(Key.Private), Key.Public, Place);
        Assert.Equal((7L, "New", true), (read.Version, read.Notes!.En, read.ValueOf(Module, Board, 1, Now).Value.GetBoolean()));
        Refused("not signed with the key", () => ManagedConfiguration.Read(file.ToArray(PublisherKey.Create().Private), Key.Public, Place));
        Refused("another installation", () => ManagedConfiguration.Read(file.ToArray(Key.Private), Key.Public, "installation-2"));
        // The same key may sign a list of releases, which means nothing here, and the other way round.
        Refused("not a configuration", () => ManagedConfiguration.Read(new ReleaseList(Now, []).ToArray(Key.Private), Key.Public, Place));
        Assert.Throws<ModulePackageException>(() => ReleaseList.Read(file.ToArray(Key.Private), Key.Public));
        Refused("damaged", () => ManagedConfiguration.Read("{}x"u8, Key.Public, Place));
        Refused("too large", () => ManagedConfiguration.Read(new byte[ManagedConfiguration.LargestFile + 1], Key.Public, Place));
    }

    [Theory]
    [InlineData("core"), InlineData("core.sales"), InlineData("Orders"), InlineData("../x"), InlineData("")]
    public void Nothing_but_a_module_can_be_named(string name) =>
        Refused("is not the feature of a module", () => With(new ManagedFeature(name, "new-board")).ToArray(Key.Private));

    [Fact]
    public void A_wrong_configuration_is_never_signed()
    {
        var feature = new ManagedFeature(Module, "new-board");
        Refused("twice", () => With(feature, feature).ToArray(Key.Private));
        Refused("no group", () => With(feature with { Rules = [new(Json(true)) { Groups = ["beta"] }] }).ToArray(Key.Private));
        Refused("between 0 and 100", () => With(feature with { Rules = [new(Json(true)) { Percent = 101 }] }).ToArray(Key.Private));
        Refused("ends before", () => With(feature with { Rules = [new(Json(true)) { From = Now, Until = Now }] }).ToArray(Key.Private));
        Refused("1 or more", () => (With() with { Version = 0 }).ToArray(Key.Private));
        Refused("needs a name", () => (With() with { Installation = "a/../b/c/d" }).ToArray(Key.Private));
    }

    [Fact]
    public void The_first_rule_that_fits_counts()
    {
        var all = With(new ManagedFeature(Module, "most-rows")
        {
            Value = Json(30),
            Rules = [new(Json(40)) { Companies = [2] }, new(Json(50)) { Groups = ["beta"], Companies = [5] }, new(Json(60)) { Companies = [2, 6] }, new(Json(999)) { Companies = [7] }],
        }) with { Groups = new Dictionary<string, IReadOnlyList<int>> { ["beta"] = [3, 4] } };
        Assert.Equal([30, 40, 50, 50, 50, 60, 30], Enumerable.Range(1, 7).Select(company => all.ValueOf(Module, Rows, company, Now).Value.GetInt32()));
        Assert.Equal((FeatureSource.Everybody, FeatureSource.Rule), (all.ValueOf(Module, Rows, 1, Now).Source, all.ValueOf(Module, Rows, 2, Now).Source));
        // Another module, or a feature that it does not name.
        Assert.Equal((20, FeatureSource.Default), (all.ValueOf("test.other", Rows, 2, Now).Value.GetInt32(), all.ValueOf(Module, Board, 2, Now).Source));
        // A value that does not fit is as good as none.
        Assert.Equal((20, FeatureSource.Default), Read(With(new ManagedFeature(Module, "most-rows") { Value = Json("many") }).ValueOf(Module, Rows, 1, Now)));
    }

    [Fact]
    public void A_schedule_begins_and_ends_by_itself()
    {
        var planned = With(new ManagedFeature(Module, "new-board") { Rules = [new(Json(true)) { From = Now, Until = Now.AddDays(1) }] });
        Assert.Equal([false, true, true, false], new[] { Now.AddSeconds(-1), Now, Now.AddDays(1).AddSeconds(-1), Now.AddDays(1) }.Select(time => planned.ValueOf(Module, Board, 1, time).Value.GetBoolean()));
    }

    [Fact]
    public void A_percentage_grows_without_taking_anything_back()
    {
        HashSet<int> Having(int percent, string feature = "new-board")
        {
            var some = With(new ManagedFeature(Module, feature) { Rules = [new(Json(true)) { Percent = percent }] });
            return [.. Enumerable.Range(1, 2000).Where(company => some.ValueOf(Module, Board with { Key = feature }, company, Now).Value.GetBoolean())];
        }
        Assert.Empty(Having(0));
        Assert.Equal(2000, Having(100).Count);
        Assert.InRange(Having(25).Count, 400, 600);
        Assert.Subset(Having(26), Having(25));
        Assert.Equal(Having(25), Having(25));
        // Another feature begins with other companies.
        Assert.NotEqual(Having(25), Having(25, "other-board"));
    }

    [Fact]
    public void An_emergency_wins_over_everything_and_outlasts_the_configuration()
    {
        var on = new ManagedFeature(Module, "new-board") { Value = Json(true), Rules = [new(Json(true)) { Companies = [1] }] };
        var stopped = With(on with { IsDisabled = true }, new ManagedFeature(Module, "most-rows") { Value = Json(50), IsDisabled = true }) with { Expires = Now };
        foreach (var time in new[] { Now.AddDays(-1), Now.AddYears(1) })
        {
            Assert.Equal((false, FeatureSource.Disabled), (stopped.ValueOf(Module, Board with { Default = Json(true) }, 1, time).Value.GetBoolean(), stopped.ValueOf(Module, Board, 1, time).Source));
            Assert.Equal((20, FeatureSource.Disabled), Read(stopped.ValueOf(Module, Rows, 1, time)));
        }
        var ending = With(on) with { Expires = Now };
        Assert.True(ending.ValueOf(Module, Board, 1, Now.AddSeconds(-1)).Value.GetBoolean());
        Assert.Equal((false, FeatureSource.Default), (ending.ValueOf(Module, Board, 1, Now).Value.GetBoolean(), ending.ValueOf(Module, Board, 1, Now).Source));
    }

    [Theory]
    [InlineData("""{"key":"New","kind":"switch","name":{"ar":"أ","en":"a"},"default":true}""", "small letters")]
    [InlineData("""{"key":"a","kind":"switch","name":{"ar":"أ","en":""},"default":true}""", "needs a name")]
    [InlineData("""{"key":"a","kind":"switch","name":{"ar":"أ","en":"a"},"default":"yes"}""", "does not fit")]
    [InlineData("""{"key":"a","kind":"number","name":{"ar":"أ","en":"a"},"default":5,"most":4}""", "does not fit")]
    [InlineData("""{"key":"a","kind":"text","name":{"ar":"أ","en":"a"},"default":"x","most":4}""", "only a number")]
    [InlineData("""{"key":"a","kind":"choice","name":{"ar":"أ","en":"a"},"default":"x","choices":["x"]}""", "two or more")]
    [InlineData("""{"key":"a","kind":"choice","name":{"ar":"أ","en":"a"},"default":"z","choices":["x","y"]}""", "does not fit")]
    [InlineData("""{"key":"a","kind":"text","name":{"ar":"أ","en":"a"},"default":"x"},{"key":"a","kind":"text","name":{"ar":"أ","en":"a"},"default":"x"}""", "twice")]
    [InlineData("""{"key":"a","kind":"script","name":{"ar":"أ","en":"a"},"default":"x"}""", "module.json")]
    public void A_wrong_feature_is_refused_with_the_manifest(string feature, string problem) => Refused(problem, () => Manifest(feature));

    [Fact]
    public void A_module_reads_only_what_it_declares_and_only_what_fits()
    {
        var manifest = Manifest("""{"key":"new-board","kind":"switch","name":{"ar":"أ","en":"a"},"default":false},{"key":"look","kind":"choice","name":{"ar":"أ","en":"a"},"default":"list","choices":["list","cards"]}""");
        var features = new ModuleFeatures(manifest, new Dictionary<string, JsonElement> { ["new-board"] = Json(true), ["look"] = Json("<script>"), ["other"] = Json(1) });
        Assert.Equal((true, "list", """{"new-board":true,"look":"list"}"""), (features.IsOn("new-board"), features.Text("look"), features.ToJson().ToJsonString()));
        Assert.Throws<ArgumentException>(() => features.IsOn("other"));
        Assert.Throws<ArgumentException>(() => features.IsOn("look"));
        Assert.False(new ModuleFeatures(manifest, null).IsOn("new-board"));
    }

    private static ModuleManifest Manifest(string features) => ModuleManifest.Read(System.Text.Encoding.UTF8.GetBytes($$"""
        {"schema":1,"id":"test.probe","version":"1.0.0","name":{"ar":"أ","en":"a"},"description":{"ar":"أ","en":"a"},"publisher":"Tests","license":"MIT","core":"*","assembly":"Probe.dll","features":[{{features}}]}
        """));
    private static ManagedConfiguration With(params ManagedFeature[] features) => ManagedConfiguration.For(Place, 7, Now) with { Features = features };
    private static (int, FeatureSource) Read((JsonElement Value, FeatureSource Source) one) => (one.Value.GetInt32(), one.Source);
    private static JsonElement Json(object value) => JsonSerializer.SerializeToElement(value);
    private static void Refused(string reason, Func<object> read) => Assert.Contains(reason, Assert.Throws<ModulePackageException>(read).Message, StringComparison.Ordinal);
}
