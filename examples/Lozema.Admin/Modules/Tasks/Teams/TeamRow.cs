using Serenity.Extensions.Entities;

namespace Lozema.Admin.Tasks;

public sealed class TeamMember
{
    public int UserId { get; set; }
    public bool IsLead { get; set; }
    /// <summary>In an answer.</summary>
    public string? Name { get; set; }
}

/// <summary>A group of people who work together, for the whole application. <see cref="TeamDesk"/> writes it.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("Teams")]
[DisplayText("الفرق"), InstanceName("فريق")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.Teams)]
public sealed class TeamRow : LoggingRow<TeamRow.RowFields>, IIdRow, INameRow, IIsActiveRow, IConcurrencyVersionRow
{
    [DisplayText("رقم الفريق"), Identity, IdProperty]
    public int? TeamId { get => fields.TeamId[this]; set => fields.TeamId[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(100), NotNull, QuickSearch, NameProperty, SortOrder(1)]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    [DisplayText("الاسم بالإنجليزية"), Size(100), QuickSearch]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    [DisplayText("ملاحظة"), Size(300)]
    public string? Note { get => fields.Note[this]; set => fields.Note[this] = value; }

    [DisplayText("مفعّل"), NotNull]
    public short? IsActive { get => fields.IsActive[this]; set => fields.IsActive[this] = value; }

    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    [DisplayText("عدد الأعضاء"), MinSelectLevel(SelectLevel.List), Expression("(SELECT COUNT(*) FROM [TeamMembers] m WHERE m.[TeamId] = T0.[TeamId])")]
    public int? MemberCount { get => fields.MemberCount[this]; set => fields.MemberCount[this] = value; }

    /// <summary>Only <see cref="TeamListHandler"/> fills these two, with what the reader may see.</summary>
    [DisplayText("المهام المفتوحة"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? OpenTasks { get => fields.OpenTasks[this]; set => fields.OpenTasks[this] = value; }

    [DisplayText("عدد المشاريع"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? ProjectCount { get => fields.ProjectCount[this]; set => fields.ProjectCount[this] = value; }

    /// <summary>In a request the whole new list.</summary>
    [DisplayText("الأعضاء"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<TeamMember>? Members { get => fields.Members[this]; set => fields.Members[this] = value; }

    Int16Field IIsActiveRow.IsActiveField => fields.IsActive;
    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field TeamId = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public StringField Note = null!;
        public Int16Field IsActive = null!;
        public Int32Field Version = null!;
        public Int32Field MemberCount = null!;
        public Int32Field OpenTasks = null!;
        public Int32Field ProjectCount = null!;
        public ListField<TeamMember> Members = null!;
    }
}
