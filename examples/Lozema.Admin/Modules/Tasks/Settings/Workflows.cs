using System.Data;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

/// <summary>Who opens a completed or cancelled task again, among those who may change it.</summary>
[EnumKey("Tasks.Reopening")]
public abstract class TaskReopening : StringEnum
{
    [DescriptionText("كل من يستطيع تعديل المهمة")]
    public const string Anyone = "anyone";
    [DescriptionText("صاحب المهمة أو مدير مشروعها")]
    public const string Managers = "managers";
    [DescriptionText("لا أحد")]
    public const string Nobody = "nobody";
}

/// <summary>A way of working. Only its own columns; <see cref="Workflow"/> has the statuses and steps as well.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("TaskWorkflows")]
[DisplayText("سير العمل"), InstanceName("سير عمل")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.Settings)]
public sealed class TaskWorkflowRow : Row<TaskWorkflowRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("رقم سير العمل"), Identity, IdProperty]
    public int? WorkflowId { get => fields.WorkflowId[this]; set => fields.WorkflowId[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(100), NotNull, NameProperty]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    [DisplayText("الاسم بالإنجليزية"), Size(100)]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    [DisplayText("الأساسي"), NotNull]
    public bool? IsDefault { get => fields.IsDefault[this]; set => fields.IsDefault[this] = value; }

    [DisplayText("الخطوات المكتوبة فقط"), NotNull]
    public bool? OnlyListed { get => fields.OnlyListed[this]; set => fields.OnlyListed[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field WorkflowId = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public BooleanField IsDefault = null!;
        public BooleanField OnlyListed = null!;
    }
}

public sealed class WorkflowStatus
{
    /// <summary>Null for a new one in a request.</summary>
    public int? StatusId { get; set; }
    public int WorkflowId { get; set; }
    /// <summary>
    /// Only in a request: a word of the page for this status, by which steps and replacements name it, because a new status has no number
    /// yet. Without one it is the number.
    /// </summary>
    public string? Key { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    /// <summary>One of <see cref="TaskState"/>.</summary>
    public string? Category { get; set; }
    /// <summary>A tone of the badge: neutral, info, success, warning or danger.</summary>
    public string? Tone { get; set; }
    /// <summary>In a request the order of the list counts.</summary>
    public int Position { get; set; }
    public bool IsDefault { get; set; }
    public bool NeedsApproval { get; set; }
}

public sealed class WorkflowStep
{
    public int FromStatusId { get; set; }
    public int ToStatusId { get; set; }
    /// <summary>Only in a request: the keys of both statuses.</summary>
    public string? From { get; set; }
    public string? To { get; set; }
    /// <summary>Fields of a task that have to be filled in first.</summary>
    public string[] Needs { get; set; } = [];
}

public sealed class Workflow
{
    public int WorkflowId { get; set; }
    public string? ArabicName { get; set; }
    public string? EnglishName { get; set; }
    public bool IsDefault { get; set; }
    /// <summary>Only the steps in <see cref="Steps"/> are allowed.</summary>
    public bool OnlyListed { get; set; }
    /// <summary>One of <see cref="TaskReopening"/>.</summary>
    public string? Reopen { get; set; }
    public int Version { get; set; }
    public IReadOnlyList<WorkflowStatus> Statuses { get; set; } = [];
    public IReadOnlyList<WorkflowStep> Steps { get; set; } = [];
}

public sealed class WorkflowSaveRequest : ServiceRequest
{
    /// <summary>Null for a new one.</summary>
    public int? WorkflowId { get; set; }
    public int? Version { get; set; }
    /// <summary>All of it. A status that is missing is taken away.</summary>
    public Workflow? Entity { get; set; }
    /// <summary>For a status that is taken away and has tasks: the key of the one that takes its place.</summary>
    public Dictionary<int, string>? Replace { get; set; }
}

public sealed class WorkflowRequest : ServiceRequest
{
    public int WorkflowId { get; set; }
    /// <summary>For a new default: the status for each one of the old default. Without a word about one, the first of the same meaning.</summary>
    public Dictionary<int, int>? Replace { get; set; }
}

public sealed class WorkflowsResponse : ServiceResponse
{
    public required IReadOnlyList<Workflow> Workflows { get; init; }
    /// <summary>After <c>Save</c>: which one it was.</summary>
    public int? SavedId { get; init; }
}

/// <summary>Everybody reads them, because every list shows statuses. Every change answers with all of them as they are now.</summary>
[Route("Services/Tasks/Workflow/[action]")]
[ConnectionKey("Default"), ServiceAuthorize(TaskPermissions.View)]
public sealed class WorkflowEndpoint(TaskActors actors, WorkflowDesk desk) : ServiceEndpoint
{
    [HttpPost]
    public WorkflowsResponse List(IDbConnection connection, ServiceRequest request) => All(connection, null);

    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public WorkflowsResponse Save(IUnitOfWork uow, WorkflowSaveRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        return All(uow.Connection, desk.Save(uow, actors.Current, request.WorkflowId, request.Entity ?? new(), request.Replace, request.Version));
    }

    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public WorkflowsResponse Delete(IUnitOfWork uow, WorkflowRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.Delete(uow, actors.Current, request.WorkflowId);
        return All(uow.Connection, null);
    }

    /// <summary>The one for tasks without a project and for new projects.</summary>
    [HttpPost, ServiceAuthorize(TaskPermissions.Settings)]
    public WorkflowsResponse MakeDefault(IUnitOfWork uow, WorkflowRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        desk.MakeDefault(uow, actors.Current, request.WorkflowId, request.Replace);
        return All(uow.Connection, null);
    }

    private WorkflowsResponse All(IDbConnection connection, int? savedId) => new() { Workflows = WorkflowDesk.Read(connection, actors.Current, null), SavedId = savedId };
}
