using FluentMigrator.Builders.Create.Table;

namespace Lozema.Admin.Migrations;

public static class MigrationColumns
{
    /// <summary>
    /// Who created and last changed a record, and when. Times are stored with a time zone (timestamptz), so they stay the same
    /// moment whatever the time zone of the server or of the database is.
    /// </summary>
    public static ICreateTableColumnOptionOrWithColumnSyntax WithAuthorAndTime(this ICreateTableWithColumnSyntax table)
    {
        ArgumentNullException.ThrowIfNull(table);
        return table
            .WithColumn("InsertDate").AsDateTimeOffset().NotNullable()
            .WithColumn("InsertUserId").AsInt32().NotNullable()
            .WithColumn("UpdateDate").AsDateTimeOffset().Nullable()
            .WithColumn("UpdateUserId").AsInt32().Nullable();
    }
}
