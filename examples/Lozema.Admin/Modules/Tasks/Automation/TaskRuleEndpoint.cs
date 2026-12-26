using System.Data;
using Lozema.Admin.Host.Services;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Tasks;

public sealed class RuleListResponse : ServiceResponse
{
    public required IReadOnlyList<TaskRule> Rules { get; init; }
}

public sealed class RuleTemplatesResponse : ServiceResponse
{
    public required IReadOnlyList<TaskRuleWish> Templates { get; init; }
}

public sealed class RuleRequest : ServiceRequest
{
    public int RuleId { get; set; }
}

public sealed class RuleResponse : ServiceResponse
{
    public required TaskRule Rule { get; init; }
}

public sealed class RuleSaveRequest : ServiceRequest
{
    /// <summary>For a new rule, the same in every try.</summary>
    public Guid? RequestId { get; set; }
    public int? RuleId { get; set; }
    public int? Version { get; set; }
    public TaskRuleWish? Rule { get; set; }
}

public sealed class RuleSaveResponse : ServiceResponse
{
    /// <summary>Null when this very request was carried out before.</summary>
    public int? RuleId { get; init; }
}

public sealed class RuleSwitchRequest : ServiceRequest
{
    public int RuleId { get; set; }
    public bool IsOn { get; set; }
}

public sealed class RuleTryRequest : ServiceRequest
{
    public int TaskId { get; set; }
    /// <summary>As it is in the editor. It does not have to be stored.</summary>
    public TaskRuleWish? Rule { get; set; }
}

public sealed class RuleTryResponse : ServiceResponse
{
    /// <summary>Whether the conditions hold for this task now.</summary>
    public required bool Holds { get; init; }
    /// <summary>Up to the first one that is refused.</summary>
    public required IReadOnlyList<TaskRuleTry> Steps { get; init; }
}

public sealed class RuleRunsRequest : ServiceRequest
{
    public int RuleId { get; set; }
    public long? Before { get; set; }
}

public sealed class RuleRunsResponse : ServiceResponse
{
    public required IReadOnlyList<TaskRuleRun> Runs { get; init; }
}

/// <summary>TM-15. The contract in words: docs/tasks/automation.md.</summary>
[Route("Services/Tasks/Rule/[action]")]
[ConnectionKey(typeof(TaskRow)), ServiceAuthorize(TaskRulePermissions.Automate)]
public sealed class TaskRuleEndpoint(TaskActors actors, TaskRules rules, TaskRuleRunner runner, HandledRequests handled, ITextLocalizer texts) : ServiceEndpoint
{
    [HttpPost]
    public RuleListResponse List(IDbConnection connection) => new() { Rules = rules.List(connection, actors.Current) };

    [HttpPost]
    public RuleTemplatesResponse Templates() => new() { Templates = TaskRuleTemplates.All(texts) };

    [HttpPost]
    public RuleResponse Retrieve(IDbConnection connection, RuleRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new() { Rule = rules.One(connection, actors.Current, request.RuleId) };
    }

    [HttpPost]
    public RuleSaveResponse Save(IUnitOfWork uow, RuleSaveRequest request)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(request);
        if (request.RuleId is null && !handled.IsNew(uow.Connection, request.RequestId, "Tasks.Rule", request))
            return new();
        return new() { RuleId = rules.Save(uow, actors.Current, request.RuleId, request.Version, request.Rule ?? new()) };
    }

    [HttpPost]
    public ServiceResponse Switch(IUnitOfWork uow, RuleSwitchRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        rules.Switch(uow, actors.Current, request.RuleId, request.IsOn);
        return new();
    }

    [HttpPost]
    public ServiceResponse Remove(IUnitOfWork uow, RuleRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        rules.Remove(uow, actors.Current, request.RuleId);
        return new();
    }

    /// <summary>Changes nothing.</summary>
    [HttpPost]
    public RuleTryResponse Try(IUnitOfWork uow, RuleTryRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var (holds, steps) = runner.Try(uow, actors.Current, rules.Checked(request.Rule), request.TaskId);
        return new() { Holds = holds, Steps = steps };
    }

    [HttpPost]
    public RuleRunsResponse Runs(IDbConnection connection, RuleRunsRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return new() { Runs = rules.Runs(connection, actors.Current, request.RuleId, request.Before) };
    }
}
