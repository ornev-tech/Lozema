using System.Collections.Frozen;
using System.Text;

namespace Lozema.Admin.Tasks;

/// <summary>
/// A word of the search in both languages. These are a language of their own and no texts of the interface: an address or a saved view that
/// holds one has to mean the same tomorrow, so nobody changes them on the page of the texts.
/// </summary>
/// <param name="Id">Understood in every language too.</param>
public sealed record TaskWord(string Id, string Arabic, string English)
{
    public bool Is(string plain) => plain == PlainWords.Of(Id) || plain == PlainWords.Of(Arabic) || plain == PlainWords.Of(English);
}

/// <param name="Takes">The values that have a name.</param>
/// <param name="IsFree">Takes other values as well, such as the name of a person.</param>
public sealed record TaskSearchField(string Id, string Arabic, IReadOnlyList<TaskWord> Takes, bool IsFree)
{
    public TaskWord Name { get; } = new(Id, Arabic, Id);
}

/// <summary>What <c>name:value</c> can say in the search of tasks. The page shows the same list as suggestions.</summary>
public sealed class TaskWords(IEnumerable<ITaskFact> facts)
{
    public const string Status = "status", Priority = "priority", Assignee = "assignee", Owner = "owner", Created = "created", Due = "due", Project = "project", Team = "team", Milestone = "milestone",
        Tag = "tag", Type = "type", Blocked = "blocked", Has = "has";
    public const string Open = "open", Closed = "closed", Me = "me", None = "none", True = "true", False = "false";

    private static readonly TaskWord Nobody = new(None, "لا أحد", "nobody"), Myself = new(Me, "أنا", "me"), Nothing = new(None, "بلا", "none");

    public IReadOnlyList<TaskSearchField> Fields { get; } =
    [
        new(Status, "الحالة",
        [
            new(Open, "مفتوحة", "open"), new(Closed, "منتهية", "closed"), new(TaskState.Backlog, "قائمة الانتظار", "backlog"), new(TaskState.ToDo, "للتنفيذ", "to do"),
            new(TaskState.Active, "قيد التنفيذ", "in progress"), new(TaskState.Review, "قيد المراجعة", "in review"), new(TaskState.Waiting, "بانتظار جهة أخرى", "waiting"),
            new(TaskState.Blocked, "متوقفة", "blocked"), new(TaskState.Done, "مكتملة", "completed"), new(TaskState.Cancelled, "ملغاة", "cancelled"),
        ], true),
        new(Priority, "الأولوية",
        [
            new(TaskPriority.Urgent, "عاجلة", "urgent"), new(TaskPriority.High, "عالية", "high"), new(TaskPriority.Normal, "عادية", "normal"), new(TaskPriority.Low, "منخفضة", "low"),
            new(TaskPriority.None, "بلا أولوية", "no priority"),
        ], false),
        new(Assignee, "المسؤول", [Myself, Nobody], true),
        new(Due, "الاستحقاق",
        [
            new(TaskDue.Today, "اليوم", "today"), new(TaskDue.Overdue, "متأخرة", "overdue"), new(TaskDue.Tomorrow, "غدًا", "tomorrow"), new(TaskDue.Week, "هذا الأسبوع", "this week"),
            new(TaskDue.Upcoming, "القادمة", "upcoming"), new(TaskDue.None, "بلا موعد", "no date"),
        ], true),
        new(Project, "المشروع", [Nothing], true),
        new(Created, "المنشئ", [Myself], true),
        new(Owner, "المالك", [Myself], true),
        new(Team, "الفريق", [Nothing], true),
        new(Milestone, "المرحلة", [Nothing], true),
        new(Tag, "الوسم", [Nothing], true),
        new(Type, "النوع",
        [
            new(TaskKind.Task, "مهمة", "task"), new(TaskKind.Request, "طلب", "request"), new(TaskKind.Issue, "مشكلة", "issue"), new(TaskKind.Meeting, "اجتماع", "meeting"),
            new(TaskKind.Milestone, "مرحلة رئيسية", "milestone"),
        ], false),
        new(Blocked, "عالقة", [new(True, "نعم", "true"), new(False, "لا", "false")], false),
        new(Has, "لها", [.. facts.Select(fact => fact.Word).OfType<TaskWord>()], false),
    ];

    public IReadOnlyList<ITaskFact> Facts { get; } = [.. facts];
}

/// <summary>The searching copy of a word, with the steps of lozema_search_text in the database and of normalize.ts in the browser.</summary>
internal static class PlainWords
{
    private const string From = "أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫", To = "اااايهوي01234567890123456789.";
    private static readonly FrozenDictionary<char, char> Joined = From.Select((letter, at) => (letter, to: To[at])).ToFrozenDictionary(one => one.letter, one => one.to);

    public static string Of(string original)
    {
        var plain = new StringBuilder(original.Length);
        foreach (var letter in original.Normalize(NormalizationForm.FormKC))
            if (!IsDropped(letter))
                plain.Append(char.IsWhiteSpace(letter) ? ' ' : char.ToLowerInvariant(Joined.GetValueOrDefault(letter, letter)));
        return plain.ToString().Trim();
    }

    /// <summary>Vowel marks, tatweel, and marks that only steer direction or joining.</summary>
    private static bool IsDropped(char letter) => letter is (>= '\u064B' and <= '\u065F') or '\u0670' or '\u061C' or '\u0640' or (>= '\u200B' and <= '\u200F') or (>= '\u202A' and <= '\u202E') or (>= '\u2066' and <= '\u2069') or '\uFEFF';
}
