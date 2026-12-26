using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>What a request made, so that the same request again can answer with it instead of making a second one.</summary>
[Migration(202612240210, "Order drafts")]
public sealed class M202612240210_OrderDrafts : Migration
{
    public override void Up() => Create.Column("RecordId").OnTable("HandledRequests").AsInt32().Nullable();

    public override void Down() => Delete.Column("RecordId").FromTable("HandledRequests");
}
