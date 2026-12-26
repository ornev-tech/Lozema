using System.Data;
using Lozema.Admin.Audit;
using Lozema.Admin.Administration;
using Lozema.Admin.Host.Services;
using Lozema.Admin.Notices;
using Lozema.Admin.Sales;
using Npgsql;

namespace Lozema.Admin.Tasks;

/// <summary>Writes teams and who is in them. A team is switched off and never deleted, because tasks and projects of the past name it.</summary>
public sealed class TeamDesk(AuditLog log, NoticeStore notices, ITextLocalizer texts, TimeProvider clock)
{
    private const int LongestName = 100, LongestNote = 300, MostMembers = 500;

    private static readonly TeamRow.RowFields F = TeamRow.Fields;

    /// <param name="teamId">Null for a new team.</param>
    public int Save(IUnitOfWork uow, TaskActor actor, int? teamId, TeamRow wish, int? version)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(actor);
        ArgumentNullException.ThrowIfNull(wish);
        var connection = uow.Connection;
        if (!actor.Has(TaskPermissions.Teams))
            throw Refuse("AccessDenied", null, TaskRuleTexts.NoRight);
        TeamRow? before = null;
        if (teamId is int id)
        {
            connection.Execute("""SELECT 1 FROM "Teams" WHERE "TeamId" = @id FOR UPDATE""", new { id });
            before = Read(connection, actor, id) ?? throw Refuse("EntityNotFound", null, TaskRuleTexts.NoSuchTeam);
            if (version is null)
                throw DataValidation.RequiredError(F.Version, texts);
            if (version != before.Version)
                throw DataValidation.ConcurrencyConflictError(texts);
        }
        var after = before?.Clone() ?? new TeamRow { IsActive = 1 };
        after.Members = before?.Members ?? [];
        foreach (var field in new Field[] { F.ArabicName, F.EnglishName, F.Note, F.IsActive, F.Members }.Where(field => wish.IsAssigned(field)))
            field.AsObject(after, field.AsObject(wish));
        (after.ArabicName, after.EnglishName, after.Note, after.Members) = (after.ArabicName.TrimToNull(), after.EnglishName.TrimToNull(), after.Note.TrimToNull(), after.Members ?? []);
        if (after.ArabicName is null || after.ArabicName.Length > LongestName || after.EnglishName?.Length > LongestName)
            throw Refuse("NameNeeded", F.ArabicName, TaskRuleTexts.NameNeeded, LongestName);
        if (after.Note?.Length > LongestNote)
            throw Refuse("WrongValue", F.Note, TaskRuleTexts.WrongValue);
        if (after.IsActive is not (0 or 1))
            throw Refuse("WrongValue", F.IsActive, TaskRuleTexts.WrongValue);
        var people = after.Members.Select(one => one.UserId).ToArray();
        if (people.Length > MostMembers || people.Distinct().Count() != people.Length)
            throw Refuse("NoSuchMember", F.Members, TaskRuleTexts.NoSuchMember);
        var added = people.Except((before?.Members ?? []).Select(one => one.UserId)).ToArray();
        if (connection.Query<int>("""SELECT count(*)::int FROM "Users" WHERE "UserId" = ANY(@added) AND "IsActive" = 1""", new { added }).Single() != added.Length)
            throw Refuse("NoSuchPerson", F.Members, TaskRuleTexts.NoSuchPerson);
        // Whoever sees the orders of a team would see more through a new member, so nobody arranges that who does not see them all.
        if ((added.Length > 0 || before?.IsActive == 0) && after.IsActive == 1 && !actor.Has(OrderPermissions.All)
            && people.Intersect(notices.PeopleWith(connection, OrderPermissions.Team)).Except(notices.PeopleWith(connection, OrderPermissions.All)).Any())
            throw Refuse("MoreThanOwn", F.Members, AccessTexts.MoreThanOwn);

        var values = new { id = teamId, actor.CompanyId, after.ArabicName, after.EnglishName, after.Note, after.IsActive, now = clock.GetUtcNow(), actor.UserId };
        try
        {
            if (teamId is null)
                teamId = connection.Query<int>("""
                    INSERT INTO "Teams" ("CompanyId", "ArabicName", "EnglishName", "Note", "IsActive", "InsertDate", "InsertUserId") VALUES (@CompanyId, @ArabicName, @EnglishName, @Note, @IsActive, @now, @UserId) RETURNING "TeamId"
                    """, values).Single();
            else
                connection.Execute("""
                    UPDATE "Teams" SET "ArabicName" = @ArabicName, "EnglishName" = @EnglishName, "Note" = @Note, "IsActive" = @IsActive, "UpdateDate" = @now, "UpdateUserId" = @UserId WHERE "TeamId" = @id
                    """, values);
        }
        catch (PostgresException error) when (error.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw Refuse("NameTaken", F.ArabicName, TaskRuleTexts.NameTaken);
        }
        connection.Execute("""DELETE FROM "TeamMembers" WHERE "TeamId" = @teamId""", new { teamId });
        connection.Execute("""INSERT INTO "TeamMembers" ("TeamId", "UserId", "IsLead") SELECT @teamId, * FROM unnest(@people, @leads)""", new { teamId, people, leads = after.Members.Select(one => one.IsLead).ToArray() });
        var stored = Read(connection, actor, teamId.Value)!;
        log.Write(connection, before is null ? AuditActions.Insert : AuditActions.Update, stored,
            AuditLog.Compare(before, stored).Concat(FieldChange.OfList(nameof(AuditFieldTexts.Members), Of(before), Of(stored))));
        return teamId.Value;

        static Dictionary<string, string?> Of(TeamRow? team) => (team?.Members ?? []).ToDictionary(one => $"{one.UserId}{(one.IsLead ? " ★" : "")}", one => (string?)$"{one.Name}{(one.IsLead ? " ★" : "")}");
    }

    /// <summary>With its members. Null when there is none in this company.</summary>
    public static TeamRow? Read(IDbConnection connection, TaskActor actor, int teamId)
    {
        ArgumentNullException.ThrowIfNull(actor);
        if (!connection.Query<int>("""SELECT 1 FROM "Teams" WHERE "TeamId" = @teamId AND "CompanyId" = @CompanyId""", new { teamId, actor.CompanyId }).Any())
            return null;
        var team = connection.ById<TeamRow>(teamId, query => query.SelectTableFields().Select(F.MemberCount));
        team.Members = [.. connection.Query<TeamMember>("""SELECT m."UserId", m."IsLead", u."DisplayName" AS "Name" FROM "TeamMembers" m JOIN "Users" u USING ("UserId") WHERE m."TeamId" = @teamId ORDER BY m."IsLead" DESC, u."DisplayName", m."UserId" """, new { teamId })];
        return team;
    }

    private ValidationError Refuse(string code, Field? field, LocalText text, params object[] parts) => new(code, field?.PropertyName, string.Format(CultureInfo.CurrentCulture, text.ToString(texts), parts));
}

public interface ITeamListHandler : IListHandlerAsync<TeamRow>;

/// <summary>Everybody who opens the tasks sees every team. The numbers of its tasks and projects count only what the reader sees.</summary>
public sealed class TeamListHandler(IRequestContext context, TaskActors actors) : SearchListHandler<TeamRow>(context), ITeamListHandler
{
    private static readonly TeamRow.RowFields F = TeamRow.Fields;
    private TaskActor? actor;

    private TaskActor For => actor ??= actors.Current;

    protected override string? MapFieldExpression(IField field, SqlQuery query) =>
        ReferenceEquals(field, F.OpenTasks) ? $"""
            (SELECT count(*)::int FROM "Tasks" x WHERE x."TeamId" = T0."TeamId" AND x."ArchivedDate" IS NULL AND x."State" NOT IN ('{TaskState.Done}', '{TaskState.Cancelled}') AND {TaskAccess.SeesTask(For, "x")})
            """
        : ReferenceEquals(field, F.ProjectCount) ? $"""
            (SELECT count(*)::int FROM "ProjectTeams" l JOIN "Projects" q USING ("ProjectId") WHERE l."TeamId" = T0."TeamId" AND q."ArchivedDate" IS NULL AND {TaskAccess.SeesProject(For, "q")})
            """
        : base.MapFieldExpression(field, query);

    protected override async Task ApplyFiltersAsync(SqlQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        await base.ApplyFiltersAsync(query, cancellationToken);
        query.Where($"""T0."CompanyId" = {For.CompanyId}""");
    }
}
