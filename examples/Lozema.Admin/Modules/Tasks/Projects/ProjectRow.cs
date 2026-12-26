using Serenity.Extensions.Entities;

namespace Lozema.Admin.Tasks;

public sealed class ProjectMember
{
    public int UserId { get; set; }
    public string? Role { get; set; }
    /// <summary>In an answer.</summary>
    public string? Name { get; set; }
}

public sealed class ProjectTeam
{
    public int TeamId { get; set; }
    public string? Role { get; set; }
    /// <summary>In an answer.</summary>
    public string? Name { get; set; }
}

/// <summary>A section of a project, or one of its milestones, in their order.</summary>
public sealed class ProjectPart
{
    /// <summary>Null for a new one. One that is left out of the list is removed; its tasks stay.</summary>
    public int? Id { get; set; }
    public string? Name { get; set; }
    /// <summary>Of a milestone.</summary>
    public DateOnly? DueDate { get; set; }
    public DateOnly? CompletedDate { get; set; }
}

/// <summary><see cref="ProjectDesk"/> alone writes it.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("Projects")]
[DisplayText("المشاريع"), InstanceName("مشروع")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.View)]
public sealed class ProjectRow : LoggingRow<ProjectRow.RowFields>, IIdRow, INameRow, IConcurrencyVersionRow
{
    private const string Owner = "jOwner", Manager = "jManager", Folder = "jFolder", Workflow = "jWorkflow";

    [DisplayText("رقم المشروع"), Identity, IdProperty]
    public int? ProjectId { get => fields.ProjectId[this]; set => fields.ProjectId[this] = value; }

    /// <summary>Short, in Latin letters, such as MKT.</summary>
    [DisplayText("الرمز"), Size(10), NotNull, QuickSearch]
    public string? Code { get => fields.Code[this]; set => fields.Code[this] = value; }

    [DisplayText("اسم المشروع"), Size(300), NotNull, QuickSearch, NameProperty, SortOrder(1)]
    public string? Name { get => fields.Name[this]; set => fields.Name[this] = value; }

    [DisplayText("الوصف"), MinSelectLevel(SelectLevel.Details)]
    public string? Description { get => fields.Description[this]; set => fields.Description[this] = value; }

    [DisplayText("المجلد"), ForeignKey("ProjectFolders", "FolderId"), LeftJoin(Folder), TextualField(nameof(FolderName))]
    public int? FolderId { get => fields.FolderId[this]; set => fields.FolderId[this] = value; }

    [DisplayText("اسم المجلد"), MinSelectLevel(SelectLevel.List), Expression($"{Folder}.[Name]")]
    public string? FolderName { get => fields.FolderName[this]; set => fields.FolderName[this] = value; }

    [DisplayText("سير العمل"), NotNull, ForeignKey("TaskWorkflows", "WorkflowId"), LeftJoin(Workflow), TextualField(nameof(WorkflowArabicName))]
    public int? WorkflowId { get => fields.WorkflowId[this]; set => fields.WorkflowId[this] = value; }

    [DisplayText("سير العمل بالعربية"), MinSelectLevel(SelectLevel.Details), Expression($"{Workflow}.[ArabicName]")]
    public string? WorkflowArabicName { get => fields.WorkflowArabicName[this]; set => fields.WorkflowArabicName[this] = value; }

    [DisplayText("صاحب المشروع"), NotNull, ForeignKey("Users", "UserId"), LeftJoin(Owner), TextualField(nameof(OwnerName))]
    public int? OwnerId { get => fields.OwnerId[this]; set => fields.OwnerId[this] = value; }

    [DisplayText("اسم صاحب المشروع"), MinSelectLevel(SelectLevel.List), Expression($"{Owner}.[DisplayName]")]
    public string? OwnerName { get => fields.OwnerName[this]; set => fields.OwnerName[this] = value; }

    [DisplayText("مدير المشروع"), ForeignKey("Users", "UserId"), LeftJoin(Manager), TextualField(nameof(ManagerName))]
    public int? ManagerId { get => fields.ManagerId[this]; set => fields.ManagerId[this] = value; }

    [DisplayText("اسم مدير المشروع"), MinSelectLevel(SelectLevel.List), Expression($"{Manager}.[DisplayName]")]
    public string? ManagerName { get => fields.ManagerName[this]; set => fields.ManagerName[this] = value; }

    [DisplayText("من يراه"), Size(10), NotNull]
    public string? Visibility { get => fields.Visibility[this]; set => fields.Visibility[this] = value; }

    [DisplayText("الحالة"), Size(10), NotNull]
    public string? Status { get => fields.Status[this]; set => fields.Status[this] = value; }

    [DisplayText("الأولوية"), Size(10), NotNull]
    public string? Priority { get => fields.Priority[this]; set => fields.Priority[this] = value; }

    [DisplayText("تاريخ البداية")]
    public DateOnly? StartDate { get => fields.StartDate[this]; set => fields.StartDate[this] = value; }

    [DisplayText("التاريخ المستهدف")]
    public DateOnly? TargetDate { get => fields.TargetDate[this]; set => fields.TargetDate[this] = value; }

    [DisplayText("اكتمل في"), Insertable(false), Updatable(false)]
    public DateOnly? CompletedDate { get => fields.CompletedDate[this]; set => fields.CompletedDate[this] = value; }

    [DisplayText("الوقت المقدر بالدقائق")]
    public int? EstimatedMinutes { get => fields.EstimatedMinutes[this]; set => fields.EstimatedMinutes[this] = value; }

    [DisplayText("حساب نسبة الإنجاز"), Size(10), NotNull]
    public string? ProgressBy { get => fields.ProgressBy[this]; set => fields.ProgressBy[this] = value; }

    /// <summary>What somebody wrote, for <see cref="Tasks.ProgressBy.Manual"/>. Otherwise a page works it out from <see cref="Tasks"/> and <see cref="TasksDone"/>.</summary>
    [DisplayText("نسبة الإنجاز"), NotNull]
    public short? Progress { get => fields.Progress[this]; set => fields.Progress[this] = value; }

    /// <summary>One of the five chart colors of the theme.</summary>
    [DisplayText("اللون"), NotNull]
    public short? Color { get => fields.Color[this]; set => fields.Color[this] = value; }

    [DisplayText("الأيقونة"), Size(20), NotNull]
    public string? Icon { get => fields.Icon[this]; set => fields.Icon[this] = value; }

    [DisplayText("أُرشف في"), DateTimeKind(DateTimeKind.Utc), Insertable(false), Updatable(false)]
    public DateTime? ArchivedDate { get => fields.ArchivedDate[this]; set => fields.ArchivedDate[this] = value; }

    [DisplayText("الإصدار"), NotNull, Insertable(false), Updatable(false), Audited(false), MinSelectLevel(SelectLevel.List)]
    public int? Version { get => fields.Version[this]; set => fields.Version[this] = value; }

    /// <summary>Only <see cref="ProjectListHandler"/> fills the counts, with the tasks that the reader may see. Cancelled ones do not count.</summary>
    [DisplayText("المهام"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? Tasks { get => fields.Tasks[this]; set => fields.Tasks[this] = value; }

    [DisplayText("المهام المكتملة"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? TasksDone { get => fields.TasksDone[this]; set => fields.TasksDone[this] = value; }

    /// <summary>Open tasks whose day or hour has passed. Empty when the request has no TimeZone.</summary>
    [DisplayText("المهام المتأخرة"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? TasksOverdue { get => fields.TasksOverdue[this]; set => fields.TasksOverdue[this] = value; }

    /// <summary>The estimates of those tasks together. The estimate of the project itself is <see cref="EstimatedMinutes"/>.</summary>
    [DisplayText("مجموع تقديرات المهام بالدقائق"), MinSelectLevel(SelectLevel.List), Expression("CAST(NULL AS integer)")]
    public int? TasksMinutes { get => fields.TasksMinutes[this]; set => fields.TasksMinutes[this] = value; }

    // In a request each of these is the whole new list.
    [DisplayText("الأعضاء"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<ProjectMember>? Members { get => fields.Members[this]; set => fields.Members[this] = value; }

    [DisplayText("الفرق"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<ProjectTeam>? Teams { get => fields.Teams[this]; set => fields.Teams[this] = value; }

    [DisplayText("الأقسام"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<ProjectPart>? Sections { get => fields.Sections[this]; set => fields.Sections[this] = value; }

    [DisplayText("المراحل"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<ProjectPart>? Milestones { get => fields.Milestones[this]; set => fields.Milestones[this] = value; }

    [DisplayText("الوسوم"), NotMapped, MinSelectLevel(SelectLevel.Explicit)]
    public List<string>? Tags { get => fields.Tags[this]; set => fields.Tags[this] = value; }

    Field IConcurrencyVersionRow.ConcurrencyVersionField => fields.Version;

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field ProjectId = null!;
        public StringField Code = null!;
        public StringField Name = null!;
        public StringField Description = null!;
        public Int32Field FolderId = null!;
        public StringField FolderName = null!;
        public Int32Field WorkflowId = null!;
        public StringField WorkflowArabicName = null!;
        public Int32Field OwnerId = null!;
        public StringField OwnerName = null!;
        public Int32Field ManagerId = null!;
        public StringField ManagerName = null!;
        public StringEnumField<ProjectVisibility> Visibility = null!;
        public StringEnumField<ProjectStatus> Status = null!;
        public StringEnumField<TaskPriority> Priority = null!;
        public DateOnlyField StartDate = null!;
        public DateOnlyField TargetDate = null!;
        public DateOnlyField CompletedDate = null!;
        public Int32Field EstimatedMinutes = null!;
        public StringEnumField<ProgressBy> ProgressBy = null!;
        public Int16Field Progress = null!;
        public Int16Field Color = null!;
        public StringField Icon = null!;
        public DateTimeField ArchivedDate = null!;
        public Int32Field Version = null!;
        public Int32Field Tasks = null!;
        public Int32Field TasksDone = null!;
        public Int32Field TasksOverdue = null!;
        public Int32Field TasksMinutes = null!;
        public ListField<ProjectMember> Members = null!;
        public ListField<ProjectTeam> Teams = null!;
        public ListField<ProjectPart> Sections = null!;
        public ListField<ProjectPart> Milestones = null!;
        public ListField<string> Tags = null!;
    }
}
