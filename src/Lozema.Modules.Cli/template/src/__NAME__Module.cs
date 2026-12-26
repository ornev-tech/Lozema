using Lozema.Modules;

namespace __SPACE__;

public sealed class __NAME__Module : LozemaModule
{
    public override void Configure(IModuleBuilder module) => module
        .Page("", "View", ListAsync)
        .Action("add", "Edit", AddAsync);

    private static async Task<ModuleView> ListAsync(ModuleRequest request, IModuleContext context, CancellationToken cancellationToken)
    {
        var notes = await context.Database.QueryAsync<Note>("SELECT * FROM notes ORDER BY note_id DESC LIMIT 100", cancellationToken: cancellationToken);
        // Every value in braces is encoded, so what people type can never become markup.
        Html form = $"""
            <form class="host-card host-fields" data-action="add" data-after="reload">
              <div class="lz-field"><label for="text">{context.Text("text")}</label><input class="lz-input" id="text" name="text" maxlength="200" required></div>
              <div class="host-actions"><button class="lz-btn lz-btn-main">{context.Text("add")}</button></div>
            </form>
            """;
        return new(context.Text("title"), $"""
            {(context.Caller.Has("Edit") ? form : null)}
            <ul>{notes.Select(note => Html.Of($"<li>{note.Text}</li>"))}</ul>
            {(notes.Count == 0 ? Html.Of($"<p>{context.Text("none")}</p>") : null)}
            """);
    }

    private static async Task<object?> AddAsync(ModuleRequest request, IModuleContext context, CancellationToken cancellationToken)
    {
        var text = request.Read<Form>().Text?.Trim();
        if (text is not { Length: > 0 and <= 200 })
            throw new ModuleProblem(context.Text("problem.text"), "text");
        await context.Database.ExecuteAsync("INSERT INTO notes (text) VALUES (@text)", new { text }, cancellationToken);
        return null;
    }

    private sealed record Form(string? Text);
    private sealed record Note(int NoteId, string Text);
}
