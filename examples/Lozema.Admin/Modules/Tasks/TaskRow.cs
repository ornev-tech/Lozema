using Serenity.Extensions.Entities;

namespace Lozema.Admin.Tasks;

/// <summary>
/// A task. <see cref="TaskDesk"/> alone writes it, and it takes a row as the wish of a person: only the fields that are named in the request
/// change. Names of the project and of the task above are left out for whoever may not see those, see <see cref="TaskListHandler"/>.
/// </summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("Tasks")]
[DisplayText("المهام"), InstanceName("مهمة")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.View)]
public sealed class TaskRow : LoggingRow<TaskRow.RowFields>, IIdRow, INameRow, IConcurrencyVersionRow
{
    private const string Project = "jProject", Status = "jStatus", Owner = "jOwner", Assignee = "jAssignee", Team = "jTeam", Section = "jSection", Milestone = "jMilestone", Category = "jCategory";

    /// <summary>People read it with a T in front: T-1042.</summary>
    [DisplayText("رقم المهمة"), Identity, IdProperty, QuickSearch(SearchType.Equals), SortOrder(1, true)]
    public int? TaskId { get => fields.TaskId[this]; set => fields.TaskId[this] = value; }

    [DisplayText("العنوان"), Size(300), NotNull, QuickSearch, NameProperty]
    public string? Title { get => fields.Title[this]; set => fields.Title[this] = value; }

    /// <summary>HTML with the tags of <see cref="Host.Services.RichText"/> and no others.</summary>
    [DisplayText("الوصف"), MinSelectLevel(SelectLevel.Details)]
    public string? Description { get => fields.Description[this]; set => fields.Description[this] = value; }

    [DisplayText("النوع"), Size(10), NotNull]
    public string? Kind { get => fields.Kind[this]; set => fields.Kind[this] = value; }

    [DisplayText("المشروع"), ForeignKey("Projects", "ProjectId"), LeftJoin(Project), TextualField(nameof(ProjectName))]
    public int? ProjectId { get => fields.ProjectId[this]; set => fields.ProjectId[this] = value; }

    [DisplayText("اسم المشروع"), MinSelectLevel(SelectLevel.List), Expression($"{Project}.[Name]")]
    public string? ProjectName { get => fields.ProjectName[this]; set => fields.ProjectName[this] = value; }

    [DisplayText("رمز المشروع"), MinSelectLevel(SelectLevel.List), Expression($"{Project}.[Code]")]
    public string? ProjectCode { get => fields.ProjectCode[this]; set => fields.ProjectCode[this] = value; }

    [DisplayText("القسم"), ForeignKey("ProjectSections", "SectionId"), LeftJoin(Section), TextualField(nameof(SectionName))]
    public int? SectionId { get => fields.SectionId[this]; set => fields.SectionId[this] = value; }

    [DisplayText("اسم القسم"), MinSelectLevel(SelectLevel.List), Expression($"{Section}.[Name]")]
    public string? SectionName { get => fields.SectionName[this]; set => fields.SectionName[this] = value; }

    [DisplayText("المرحلة"), ForeignKey("ProjectMilestones", "MilestoneId"), LeftJoin(Milestone), TextualField(nameof(MilestoneName))]
    public int? MilestoneId { get => fields.MilestoneId[this]; set => fields.MilestoneId[this] = value; }

    [DisplayText("اسم المرحلة"), MinSelectLevel(SelectLevel.List), Expression($"{Milestone}.[Name]")]
    public string? MilestoneName { get => fields.MilestoneName[this]; set => fields.MilestoneName[this] = value; }

    [DisplayText("المهمة الأعلى")]
    public int? ParentId { get => fields.ParentId[this]; set => fields.ParentId[this] = value; }

    /// <summary>Only <see cref="TaskListHandler"/> fills it, with what the reader may see. The same holds for the two counts of subtasks.</summary>
    [DisplayText("عنوان المهمة الأعلى"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS varchar(300))")]
    public string? ParentTitle { get => fields.ParentTitle[this]; set => fields.ParentTitle[this] = value; }

    [DisplayText("التصنيف"), ForeignKey("TaskCategories", "CategoryId"), LeftJoin(Category), TextualField(nameof(CategoryArabicName))]
    public int? CategoryId { get => fields.CategoryId[this]; set => fields.CategoryId[this] = value; }

    [DisplayText("التصنيف بالعربية"), MinSelectLevel(SelectLevel.List), Expression($"{Category}.[ArabicName]")]
    public string? CategoryArabicName { get => fields.CategoryArabicName[this]; set => fields.CategoryArabicName[this] = value; }

    [DisplayText("التصنيف بالإنجليزية"), MinSelectLevel(SelectLevel.List), Expression($"{Category}.[EnglishName]")]
    public string? CategoryEnglishName { get => fields.CategoryEnglishName[this]; set => fields.CategoryEnglishName[this] = value; }

    /// <summary>Without it a new task gets the first status of its workflow.</summary>
    [DisplayText("الحالة"), NotNull, ForeignKey("TaskStatuses", "StatusId"), LeftJoin(Status), TextualField(nameof(StatusArabicName))]
    public int? StatusId { get => fields.StatusId[this]; set => fields.StatusId[this] = value; }

    [DisplayText("الحالة بالعربية"), MinSelectLevel(SelectLevel.List), Expression($"{Status}.[ArabicName]")]
    public string? StatusArabicName { get => fields.StatusArabicName[this]; set => fields.StatusArabicName[this] = value; }

    [DisplayText("الحالة بالإنجليزية"), MinSelectLevel(SelectLevel.List), Expression($"{Status}.[EnglishName]")]
    public string? StatusEnglishName { get => fields.StatusEnglishName[this]; set => fields.StatusEnglishName[this] = value; }

    [DisplayText("لون الحالة"), MinSelectLevel(SelectLevel.List), Expression($"{Status}.[Tone]")]
    public string? StatusTone { get => fields.StatusTone[this]; set => fields.StatusTone[this] = value; }

    /// <summary>The category of the status.</summary>
    [DisplayText("معنى الحالة"), Size(10), NotNull, Insertable(false), Updatable(false), Audited(false)]
    public string? State { get => fields.State[this]; set => fields.State[this] = value; }

    [DisplayText("الأولوية"), Size(10), NotNull]
    public string? Priority { get => fields.Priority[this]; set => fields.Priority[this] = value; }

    [DisplayText("من يراها"), Size(10), NotNull]
    public string? Visibility { get => fields.Visibility[this]; set => fields.Visibility[this] = value; }

    [DisplayText("صاحب المهمة"), NotNull, ForeignKey("Users", "UserId"), LeftJoin(Owner), TextualField(nameof(OwnerName))]
    public int? OwnerId { get => fields.OwnerId[this]; set => fields.OwnerId[this] = value; }

    [DisplayText("اسم صاحب المهمة"), MinSelectLevel(SelectLevel.List), Expression($"{Owner}.[DisplayName]")]
    public string? OwnerName { get => fields.OwnerName[this]; set => fields.OwnerName[this] = value; }

    [DisplayText("المسند إليه"), ForeignKey("Users", "UserId"), LeftJoin(Assignee), TextualField(nameof(AssigneeName))]
    public int? AssigneeId { get => fields.AssigneeId[this]; set => fields.AssigneeId[this] = value; }

    [DisplayText("اسم المسند إليه"), MinSelectLevel(SelectLevel.List), Expression($"{Assignee}.[DisplayName]")]
    public string? AssigneeName { get => fields.AssigneeName[this]; set => fields.AssigneeName[this] = value; }

    [DisplayText("الفريق"), ForeignKey("Teams", "TeamId"), LeftJoin(Team), TextualField(nameof(TeamArabicName))]
    public int? TeamId { get => fields.TeamId[this]; set => fields.TeamId[this] = value; }

    [DisplayText("الفريق بالعربية"), MinSelectLevel(SelectLevel.List), Expression($"{Team}.[ArabicName]")]
    public string? TeamArabicName { get => fields.TeamArabicName[this]; set => fields.TeamArabicName[this] = value; }

    [DisplayText("الفريق بالإنجليزية"), MinSelectLevel(SelectLevel.List), Expression($"{Team}.[EnglishName]")]
    public string? TeamEnglishName { get => fields.TeamEnglishName[this]; set => fields.TeamEnglishName[this] = value; }

    [DisplayText("تاريخ البداية")]
    public DateOnly? StartDate { get => fields.StartDate[this]; set => fields.StartDate[this] = value; }

    /// <summary>Such as 16:30, in the zone of <see cref="TimeZone"/>, as is <see cref="DueTime"/>.</summary>
    [DisplayText("وقت البداية"), Size(5)]
    public string? StartTime { get => fields.StartTime[this]; set => fields.StartTime[this] = value; }

    /// <summary>A day, the same for every reader. With <see cref="DueTime"/> it is a moment, see <see cref="DueAt"/>.</summary>
    [DisplayText("تاريخ الاستحقاق")]
    public DateOnly? DueDate { get => fields.DueDate[this]; set => fields.DueDate[this] = value; }

    [DisplayText("وقت الاستحقاق"), Size(5)]
    public string? DueTime { get => fields.DueTime[this]; set => fields.DueTime[this] = value; }

    [DisplayText("المنطقة الزمنية"), Size(60)]
    public string? TimeZone { get => fields.TimeZone[this]; set => fields.TimeZone[this] = value; }

    [DisplayText("لحظة الاستحقاق"), DateTimeKind(DateTimeKind.Utc), Insertable(false), Updatable(false), Audited(false)]
    public DateTime? DueAt { get => fields.DueAt[this]; set => fields.DueAt[this] = value; }

    [DisplayText("الوقت المقدر بالدقائق")]
    public int? EstimatedMinutes { get => fields.EstimatedMinutes[this]; set => fields.EstimatedMinutes[this] = value; }

    [DisplayText("نسبة الإنجاز"), NotNull]
    public short? Progress { get => fields.Progress[this]; set => fields.Progress[this] = value; }

    [DisplayText("اكتملت في"), DateTimeKind(DateTimeKind.Utc), Insertable(false), Updatable(false)]
    public DateTime? CompletedDate { get => fields.CompletedDate[this]; set => fields.CompletedDate[this] = value; }

    [DisplayText("أُرشفت في"), DateTimeKind(DateTimeKind.Utc), Insertable(false), Updatable(false)]
    public DateTime? ArchivedDate { get => fields.ArchivedDate[this]; set => fields.ArchivedDate[this] = value; }

    /// <summary>Sent back with a change, so that nobody saves over a change they have not seen.</summary>
    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    [DisplayText("أنشأها"), MinSelectLevel(SelectLevel.List), Expression("(SELECT u.[DisplayName] FROM [Users] u WHERE u.[UserId] = T0.[InsertUserId])")]
    public string? CreatorName { get => fields.CreatorName[this]; set => fields.CreatorName[this] = value; }

    [DisplayText("آخر تعديل"), MinSelectLevel(SelectLevel.List), Expression("COALESCE(T0.[UpdateDate], T0.[InsertDate])"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? LastChanged { get => fields.LastChanged[this]; set => fields.LastChanged[this] = value; }

    [DisplayText("المهام الفرعية"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? Subtasks { get => fields.Subtasks[this]; set => fields.Subtasks[this] = value; }

    [DisplayText("المهام الفرعية المكتملة"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? SubtasksDone { get => fields.SubtasksDone[this]; set => fields.SubtasksDone[this] = value; }

    /// <summary>These four belong to the reader, see <see cref="MarkEndpoint"/>.</summary>
    [DisplayText("في المفضلة"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS boolean)")]
    public bool? IsFavorite { get => fields.IsFavorite[this]; set => fields.IsFavorite[this] = value; }

    [DisplayText("بلا إشعارات"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS boolean)")]
    public bool? IsMuted { get => fields.IsMuted[this]; set => fields.IsMuted[this] = value; }

    [DisplayText("آخر مشاهدة"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS timestamptz)"), DateTimeKind(DateTimeKind.Utc)]
    public DateTime? SeenAt { get => fields.SeenAt[this]; set => fields.SeenAt[this] = value; }

    [DisplayText("ترتيبها عندي"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? MyPlace { get => fields.MyPlace[this]; set => fields.MyPlace[this] = value; }

    // In a request each of these is the whole new list. In an answer they are filled for one task and for the rows of a page.
    [DisplayText("مسند إليهم أيضًا"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<int>? AssigneeIds { get => fields.AssigneeIds[this]; set => fields.AssigneeIds[this] = value; }

    [DisplayText("المراجعون"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<int>? ReviewerIds { get => fields.ReviewerIds[this]; set => fields.ReviewerIds[this] = value; }

    [DisplayText("المتابعون"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<int>? FollowerIds { get => fields.FollowerIds[this]; set => fields.FollowerIds[this] = value; }

    [DisplayText("الوسوم"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<string>? Tags { get => fields.Tags[this]; set => fields.Tags[this] = value; }

    /// <summary>In an answer: whether the reader may.</summary>
    [DisplayText("يمكن تعديلها"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public bool? MayEdit { get => fields.MayEdit[this]; set => fields.MayEdit[this] = value; }

    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field TaskId = null!;
        public StringField Title = null!;
        public StringField Description = null!;
        public StringEnumField<TaskKind> Kind = null!;
        public Int32Field ProjectId = null!;
        public StringField ProjectName = null!;
        public StringField ProjectCode = null!;
        public Int32Field SectionId = null!;
        public StringField SectionName = null!;
        public Int32Field MilestoneId = null!;
        public StringField MilestoneName = null!;
        public Int32Field ParentId = null!;
        public StringField ParentTitle = null!;
        public Int32Field CategoryId = null!;
        public StringField CategoryArabicName = null!;
        public StringField CategoryEnglishName = null!;
        public Int32Field StatusId = null!;
        public StringField StatusArabicName = null!;
        public StringField StatusEnglishName = null!;
        public StringField StatusTone = null!;
        public StringEnumField<TaskState> State = null!;
        public StringEnumField<TaskPriority> Priority = null!;
        public StringEnumField<TaskVisibility> Visibility = null!;
        public Int32Field OwnerId = null!;
        public StringField OwnerName = null!;
        public Int32Field AssigneeId = null!;
        public StringField AssigneeName = null!;
        public Int32Field TeamId = null!;
        public StringField TeamArabicName = null!;
        public StringField TeamEnglishName = null!;
        public DateOnlyField StartDate = null!;
        public StringField StartTime = null!;
        public DateOnlyField DueDate = null!;
        public StringField DueTime = null!;
        public StringField TimeZone = null!;
        public DateTimeField DueAt = null!;
        public Int32Field EstimatedMinutes = null!;
        public Int16Field Progress = null!;
        public DateTimeField CompletedDate = null!;
        public DateTimeField ArchivedDate = null!;
        public Int32Field Version = null!;
        public StringField CreatorName = null!;
        public DateTimeField LastChanged = null!;
        public Int32Field Subtasks = null!;
        public Int32Field SubtasksDone = null!;
        public BooleanField IsFavorite = null!;
        public BooleanField IsMuted = null!;
        public DateTimeField SeenAt = null!;
        public Int32Field MyPlace = null!;
        public ListField<int> AssigneeIds = null!;
        public ListField<int> ReviewerIds = null!;
        public ListField<int> FollowerIds = null!;
        public ListField<string> Tags = null!;
        public BooleanField MayEdit = null!;
    }
}
