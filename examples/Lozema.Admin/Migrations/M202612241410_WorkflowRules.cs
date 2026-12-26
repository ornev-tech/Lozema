using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-18.1. What a workflow says besides its statuses and steps. A workflow without a row here has the defaults of the columns.</summary>
[Migration(202612241410, "Rules of workflows")]
public sealed class M202612241410_WorkflowRules : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "TaskWorkflowRules" (
            "WorkflowId" int NOT NULL CONSTRAINT "PK_TaskWorkflowRules" PRIMARY KEY CONSTRAINT "FK_TaskWorkflowRules_WorkflowId" REFERENCES "TaskWorkflows" ("WorkflowId") ON DELETE CASCADE,
            -- Who opens a completed or cancelled task again.
            "Reopen" varchar(10) NOT NULL DEFAULT 'anyone' CONSTRAINT "CK_TaskWorkflowRules_Reopen" CHECK ("Reopen" IN ('anyone', 'managers', 'nobody')));
        """);

    public override void Down() => Execute.Sql("""DROP TABLE "TaskWorkflowRules";""");
}
