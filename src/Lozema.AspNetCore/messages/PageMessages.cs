using System.Collections;
using System.Text.Json.Serialization;

namespace Lozema.AspNetCore.Messages;

/// <summary>How serious a message is. The page shows the first of these first.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<MessageTone>))]
public enum MessageTone
{
    /// <summary>The work cannot go on before this is right.</summary>
    [JsonStringEnumMemberName("danger")] Error,
    /// <summary>Unusual, and still allowed.</summary>
    [JsonStringEnumMemberName("warning")] Warning,
    [JsonStringEnumMemberName("info")] Info,
    [JsonStringEnumMemberName("success")] Success,
}

/// <summary>One message in the form that the MessageCenter of the React package reads.</summary>
/// <param name="Message">In the language of the person, without anything the person may not know.</param>
public sealed record PageMessage(
    [property: JsonPropertyName("tone")] MessageTone Tone,
    [property: JsonPropertyName("message")] string Message)
{
    /// <summary>The id of the field on the page.</summary>
    [JsonPropertyName("fieldId"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? FieldId { get; init; }
    /// <summary>Where it belongs, such as a tab or a line.</summary>
    [JsonPropertyName("place"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Place { get; init; }
    /// <summary>What to do about it. Plain text.</summary>
    [JsonPropertyName("details"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Details { get; init; }
    /// <summary>The page of a record that the message is about.</summary>
    [JsonPropertyName("href"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] public string? Href { get; init; }
}

/// <summary>Collects what a service has to say, so that the person gets every problem in one answer and not one after the other.</summary>
public sealed class PageMessages : IReadOnlyList<PageMessage>
{
    private readonly List<PageMessage> all = [];

    /// <summary>Whether something is wrong. Do not save then.</summary>
    [JsonIgnore] public bool HasErrors => all.Exists(one => one.Tone == MessageTone.Error);
    public int Count => all.Count;
    public PageMessage this[int index] => all[index];

    public void Add(PageMessage message)
    {
        ArgumentNullException.ThrowIfNull(message);
        ArgumentException.ThrowIfNullOrWhiteSpace(message.Message);
        all.Add(message);
    }

    public void Error(string message, string? fieldId = null) => Add(new(MessageTone.Error, message) { FieldId = fieldId });
    public void Warning(string message, string? fieldId = null) => Add(new(MessageTone.Warning, message) { FieldId = fieldId });
    public void Info(string message) => Add(new(MessageTone.Info, message));
    public void Success(string message) => Add(new(MessageTone.Success, message));

    public IEnumerator<PageMessage> GetEnumerator() => all.GetEnumerator();
    IEnumerator IEnumerable.GetEnumerator() => GetEnumerator();
}
