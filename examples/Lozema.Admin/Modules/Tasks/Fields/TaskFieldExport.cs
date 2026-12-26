using System.Data;
using Lozema.Admin.Host.Services;

namespace Lozema.Admin.Tasks;

/// <summary>Own fields as columns of a file: those of the company, and those of the project when the list is of one project.</summary>
internal static class TaskFieldExport
{
    public static IEnumerable<ExportColumn<TaskRow>> Columns(IDbConnection connection, TaskActor actor, IReadOnlyDictionary<string, object?>? equality, ITextLocalizer texts)
    {
        var project = equality?.FirstOrDefault(one => string.Equals(one.Key, nameof(TaskRow.ProjectId), StringComparison.OrdinalIgnoreCase)).Value;
        var fields = TaskFieldDesk.Read(connection, actor).Where(field => field.ProjectId is null || Convert.ToString(project, CultureInfo.InvariantCulture) == field.ProjectId.Value.ToString(CultureInfo.InvariantCulture)).ToList();
        // Read with the first row of the file. Which tasks are in it was decided by the list; this only looks up their values.
        var values = new Lazy<(Dictionary<int, IReadOnlyDictionary<int, object>> All, IReadOnlyDictionary<string, string> People)>(() =>
        {
            var all = TaskFieldValues.Of(connection, fields, [.. connection.Query<int>("""SELECT DISTINCT "TaskId" FROM "TaskFieldValues" WHERE "FieldId" = ANY(@ids)""", new { ids = fields.Select(field => field.FieldId).ToArray() })]);
            var people = fields.Where(field => field.Kind == TaskFieldKind.Person).SelectMany(field => all.Values.Select(own => own.GetValueOrDefault(field.FieldId))).OfType<int>();
            return (all, TaskDesk.NamesOf(connection, people));
        });
        return fields.Select(field => new ExportColumn<TaskRow>(field.Name, task => TaskFieldValues.Shown(field, values.Value.All.GetValueOrDefault(task.TaskId!.Value)?.GetValueOrDefault(field.FieldId), values.Value.People, texts)));
    }
}
