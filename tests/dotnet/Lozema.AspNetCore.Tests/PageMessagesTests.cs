using System.Text.Json;
using Xunit;
using Lozema.AspNetCore.Messages;

namespace Lozema.AspNetCore.Tests;

public class PageMessagesTests
{
    [Fact]
    public void The_page_gets_the_names_it_reads_and_nothing_empty()
    {
        var messages = new PageMessages();
        messages.Error("السعر مطلوب.", "Price");
        messages.Add(new(MessageTone.Warning, "Below the cost") { Place = "Line 3", Details = "The cost is 40.", Href = "/products/7" });
        messages.Success("Saved");
        Assert.True(messages.HasErrors);

        /* Also with settings that change names, as a service of the framework has them. */
        foreach (var options in new[] { new JsonSerializerOptions(), new JsonSerializerOptions(JsonSerializerDefaults.Web) })
        {
            using var written = JsonDocument.Parse(JsonSerializer.Serialize(messages, options));
            var all = written.RootElement.EnumerateArray().ToArray();
            Assert.Equal(["danger", "warning", "success"], all.Select(one => one.GetProperty("tone").GetString()));
            Assert.Equal(["tone", "message", "fieldId"], all[0].EnumerateObject().Select(one => one.Name));
            Assert.Equal("Price", all[0].GetProperty("fieldId").GetString());
            Assert.Equal("/products/7", all[1].GetProperty("href").GetString());
        }
    }

    [Fact]
    public void A_warning_does_not_stop_the_work_and_a_message_has_words()
    {
        var messages = new PageMessages();
        messages.Warning("Unusual", "Price");
        messages.Info("Note");
        Assert.False(messages.HasErrors);
        Assert.Equal(2, messages.Count);
        Assert.Throws<ArgumentException>(() => messages.Error(" "));
    }
}
