# Using tasks from another module

## Records that tasks can belong to

Write one provider for each kind of record and register it. The two that exist are in `Modules/Tasks/Records/SalesRecords.cs`.

```csharp
public sealed class SupplierRecords : ITaskRecordProvider
{
    // Stored with each link: never change it.
    public string RecordType => "Purchasing.Supplier";
    public LocalText Name => PurchasingTexts.Supplier;

    public IEnumerable<TaskRecord> Read(IDbConnection connection, TaskActor actor, IReadOnlyCollection<string> recordIds)
    {
        // The rights of the actor, not of the request: a job may ask for somebody else.
        if (!actor.Has(SupplierPermissions.View))
            return [];
        var ids = recordIds.Select(id => int.TryParse(id, NumberStyles.None, CultureInfo.InvariantCulture, out var number) ? number : 0).ToArray();
        return connection.Query<SupplierRow>("""SELECT "SupplierId", "Name" FROM "Suppliers" WHERE "SupplierId" = ANY(@ids)""", new { ids })
            .Select(one => new TaskRecord(RecordType, $"{one.SupplierId}", one.Name!, null, $"/suppliers/{one.SupplierId}", "users"));
    }
}

services.AddSingleton<ITaskRecordProvider, SupplierRecords>();
```

Rules:

- `Read` gets several keys at once and asks the database once.
- It leaves out what does not exist and what the actor may not see. The caller cannot tell one from the other, and must not.
- A kind without a provider does not exist, whatever a request says. When a module is taken away its links stay stored and are not shown.

Tasks of a record: `Task/List` with `Filter: { RecordType, RecordId }`. The answer, and so every count, holds only what the reader sees. A new task that belongs to a record: `Task/Create` with `Records: [{ RecordType, RecordId }]`.

## Content that is copied with a task

A part that keeps something for a task, such as a checklist, adds an `ITaskPlanPart` (`Templates/TaskPlan.cs`). Then its content goes along when a task or a project is copied, or becomes a template. It names tasks by keys of the plan, checks what it gets as it would check a request, and runs in the transaction of the copy.

## Values in a table of its own

A part that lets people change something about a task in its own table calls `TaskDesk.Note` first. That asks for the right, holds the task, compares the version, and writes the audit log and the history. `Fields/TaskFieldValues.cs` is the example.

## Taking part in changes

```csharp
public sealed class ChecklistRule : ITaskListener
{
    public void Check(IUnitOfWork uow, TaskActor actor, TaskRow? before, TaskRow after)
    {
        if (after.State == TaskState.Done && before?.State != TaskState.Done && HasOpenPoints(uow.Connection, after.TaskId))
            throw new ValidationError("ChecklistOpen", "StatusId", "…");
    }
}

services.AddSingleton<ITaskListener, ChecklistRule>();
```

`Check` runs before a change is stored and can refuse it. `Happened` runs after, in the same transaction, with the events. It holds for every way a task changes: page, several at once, rule or job. Work that takes long, or may fail alone, reads `TaskEvents` in a job, beginning after the last `EventId` it handled.

A program of the server changes a task through `TaskDesk`, with the person it acts for: `desk.Update(uow, actors.Of(connection, userId), taskId, wish, version: null)`. It never writes the tables itself.

## Modules in packages

A module of the [module kit](../modules/README.md) passes only data between itself and the application, also when it runs in a process of its own. The bridge that makes its records known to `ITaskRecordProvider` is planned as TM-16.3 and does not exist yet. Until then only code inside the application can register a provider.
