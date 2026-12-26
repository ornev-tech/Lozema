using Lozema.Admin.Approvals;
using Lozema.Admin.Host.Jobs;
using Lozema.Admin.Notices;

namespace Lozema.Admin.Tasks;

public static class TaskServices
{
    /// <summary>
    /// The services of the module. A part that takes part in changes of tasks adds an <see cref="ITaskListener"/>, and a module whose records can
    /// have tasks adds an <see cref="ITaskRecordProvider"/>.
    /// </summary>
    public static void AddTasks(this IServiceCollection services)
    {
        services.AddSingleton<TaskActors>();
        services.AddSingleton<ITaskFact, SubtaskFact>();
        services.AddSingleton<TaskWords>();
        services.AddSingleton<TaskSearch>();
        services.AddSingleton<TaskLayouts>();
        services.AddSingleton<TaskColumnLimits>();
        services.AddSingleton<ITaskListener>(all => all.GetRequiredService<TaskColumnLimits>());
        services.AddSingleton<TaskEvents>();
        services.AddSingleton<TaskDesk>();
        services.AddSingleton<ProjectDesk>();
        services.AddSingleton<TeamDesk>();
        services.AddSingleton<TaskRecords>();
        services.AddSingleton<ProjectFolders>();
        services.AddSingleton<ProjectRecords>();
        services.AddSingleton<TaskPlans>();
        services.AddSingleton<TemplateDesk>();
        services.AddSingleton<TaskCategoryDesk>();
        services.AddSingleton<TaskFieldDesk>();
        services.AddSingleton<TaskFieldValues>();
        services.AddSingleton<ITaskPlanPart, TaskFieldPlans>();
        services.AddSingleton<WorkflowDesk>();
        services.AddSingleton<ITaskListener, ReopeningRule>();
        services.AddSingleton<TaskComments>();
        services.AddSingleton<TaskFiles>();
        services.AddSingleton<TaskNotices>();
        services.AddSingleton<ITaskListener, TaskNoticeListener>();
        services.AddSingleton<ITaskCommentListener, TaskNoticeListener>();
        services.AddSingleton<IProjectListener, TaskNoticeListener>();
        services.AddSingleton<INoticeSubject, TaskSubject>();
        services.AddSingleton<INoticeSubject, ProjectSubject>();
        services.AddSingleton<IApprovalSubject, TaskApprovalSubject>();
        services.AddSingleton<ITaskListener, TaskApprovalListener>();
        services.AddSingleton<ITaskListener, TaskRuleListener>();
        services.AddSingleton<TaskRules>();
        services.AddSingleton<TaskRuleRunner>();
        services.AddSingleton<IJob, TaskRuleJob>();
        services.AddSingleton<TaskReminders>();
        services.AddSingleton<IJob, TaskReminderJob>();
        services.AddSingleton<ITaskRecordProvider, ProductRecords>();
        services.AddSingleton<ITaskRecordProvider, OrderRecords>();
    }
}
