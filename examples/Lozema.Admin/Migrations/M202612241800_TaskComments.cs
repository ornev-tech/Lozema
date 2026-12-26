using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>TM-09. What people say about a task, the files they put to it, and what holds for both in a company.</summary>
[Migration(202612241800, "TaskComments")]
public sealed class M202612241800_TaskComments : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "TaskComments" (
            "CommentId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_TaskComments" PRIMARY KEY,
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskComments_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            -- Answers are one level deep.
            "ParentId" int,
            "UserId" int NOT NULL CONSTRAINT "FK_TaskComments_UserId" REFERENCES "Users" ("UserId"),
            -- A rule wrote it, for the person who owns the rule.
            "ByRule" boolean NOT NULL DEFAULT false,
            -- Only for people with a right of their own. An answer to an internal note is one as well, which the key below keeps true.
            "IsInternal" boolean NOT NULL DEFAULT false,
            -- Cleaned by the server before it is stored. Empty once the comment was removed.
            "Html" text,
            "Text" text,
            "InsertDate" timestamptz NOT NULL,
            "EditedDate" timestamptz,
            "RemovedDate" timestamptz,
            "RemovedUserId" int,
            "PinnedDate" timestamptz,
            "PinnedUserId" int,
            "Version" int NOT NULL DEFAULT 1,
            CONSTRAINT "UQ_TaskComments_Kind" UNIQUE ("CommentId", "TaskId", "IsInternal"),
            CONSTRAINT "FK_TaskComments_Parent" FOREIGN KEY ("ParentId", "TaskId", "IsInternal") REFERENCES "TaskComments" ("CommentId", "TaskId", "IsInternal") ON DELETE CASCADE,
            CONSTRAINT "CK_TaskComments_Parent" CHECK ("ParentId" < "CommentId"),
            CONSTRAINT "CK_TaskComments_Removed" CHECK (num_nonnulls("RemovedDate", "RemovedUserId") IN (0, 2) AND ("RemovedDate" IS NULL) = ("Html" IS NOT NULL) AND ("Html" IS NOT NULL OR "Text" IS NULL)),
            CONSTRAINT "CK_TaskComments_Pinned" CHECK (num_nonnulls("PinnedDate", "PinnedUserId") IN (0, 2) AND ("PinnedDate" IS NULL OR ("RemovedDate" IS NULL AND "ParentId" IS NULL))));
        CREATE INDEX "IX_TaskComments_TaskId" ON "TaskComments" ("TaskId", "CommentId" DESC);
        CREATE INDEX "IX_TaskComments_ParentId" ON "TaskComments" ("ParentId");
        CREATE INDEX "IX_TaskComments_UserId" ON "TaskComments" ("UserId");
        CREATE TRIGGER "TR_TaskComments_Version" BEFORE UPDATE ON "TaskComments" FOR EACH ROW
            WHEN (OLD."Html" IS DISTINCT FROM NEW."Html") EXECUTE FUNCTION lozema_next_version();

        -- What a comment said before it was changed. Goes away with its words when the comment is removed.
        CREATE TABLE "TaskCommentVersions" (
            "CommentId" int NOT NULL CONSTRAINT "FK_TaskCommentVersions_CommentId" REFERENCES "TaskComments" ("CommentId") ON DELETE CASCADE,
            "Version" int NOT NULL,
            "Html" text NOT NULL,
            -- When these words were written.
            "WrittenDate" timestamptz NOT NULL,
            CONSTRAINT "PK_TaskCommentVersions" PRIMARY KEY ("CommentId", "Version"));
        CREATE TABLE "TaskCommentMentions" (
            "CommentId" int NOT NULL CONSTRAINT "FK_TaskCommentMentions_CommentId" REFERENCES "TaskComments" ("CommentId") ON DELETE CASCADE,
            "UserId" int NOT NULL CONSTRAINT "FK_TaskCommentMentions_UserId" REFERENCES "Users" ("UserId"),
            CONSTRAINT "PK_TaskCommentMentions" PRIMARY KEY ("CommentId", "UserId"));
        CREATE INDEX "IX_TaskCommentMentions_UserId" ON "TaskCommentMentions" ("UserId");
        CREATE TABLE "TaskCommentReactions" (
            "CommentId" int NOT NULL CONSTRAINT "FK_TaskCommentReactions_CommentId" REFERENCES "TaskComments" ("CommentId") ON DELETE CASCADE,
            "UserId" int NOT NULL CONSTRAINT "FK_TaskCommentReactions_UserId" REFERENCES "Users" ("UserId"),
            "Reaction" varchar(10) NOT NULL CONSTRAINT "CK_TaskCommentReactions_Reaction" CHECK ("Reaction" IN ('agree', 'thanks', 'done', 'seen', 'question')),
            CONSTRAINT "PK_TaskCommentReactions" PRIMARY KEY ("CommentId", "UserId", "Reaction"));
        CREATE INDEX "IX_TaskCommentReactions_UserId" ON "TaskCommentReactions" ("UserId");

        -- How far a person has read. Nobody else is ever told.
        CREATE TABLE "TaskReads" (
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskReads_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            "UserId" int NOT NULL CONSTRAINT "FK_TaskReads_UserId" REFERENCES "Users" ("UserId") ON DELETE CASCADE,
            "CommentId" int NOT NULL,
            "ReadDate" timestamptz NOT NULL,
            CONSTRAINT "PK_TaskReads" PRIMARY KEY ("UserId", "TaskId"));
        CREATE INDEX "IX_TaskReads_TaskId" ON "TaskReads" ("TaskId");

        -- A row stays when its file is removed, so the history can say that there was one. The bytes do not.
        CREATE TABLE "TaskFiles" (
            "FileId" int GENERATED ALWAYS AS IDENTITY CONSTRAINT "PK_TaskFiles" PRIMARY KEY,
            "TaskId" int NOT NULL CONSTRAINT "FK_TaskFiles_TaskId" REFERENCES "Tasks" ("TaskId") ON DELETE CASCADE,
            "CommentId" int,
            "IsInternal" boolean NOT NULL DEFAULT false,
            -- Sent while a comment is being written. Until the comment is there, only whoever sent it sees it.
            "IsDraft" boolean NOT NULL DEFAULT false,
            "Name" varchar(200) NOT NULL,
            "ContentType" varchar(100) NOT NULL,
            "Size" int NOT NULL CONSTRAINT "CK_TaskFiles_Size" CHECK ("Size" > 0),
            "Width" int,
            "Height" int,
            "InsertDate" timestamptz NOT NULL,
            "InsertUserId" int NOT NULL CONSTRAINT "FK_TaskFiles_InsertUserId" REFERENCES "Users" ("UserId"),
            "RemovedDate" timestamptz,
            "RemovedUserId" int,
            -- A file of an internal note is as closed as the note.
            CONSTRAINT "FK_TaskFiles_Comment" FOREIGN KEY ("CommentId", "TaskId", "IsInternal") REFERENCES "TaskComments" ("CommentId", "TaskId", "IsInternal") ON DELETE CASCADE,
            CONSTRAINT "CK_TaskFiles_Internal" CHECK (NOT "IsInternal" OR "CommentId" IS NOT NULL),
            CONSTRAINT "CK_TaskFiles_Draft" CHECK (NOT "IsDraft" OR "CommentId" IS NULL),
            CONSTRAINT "CK_TaskFiles_Removed" CHECK (num_nonnulls("RemovedDate", "RemovedUserId") IN (0, 2)));
        CREATE INDEX "IX_TaskFiles_TaskId" ON "TaskFiles" ("TaskId", "FileId");
        CREATE INDEX "IX_TaskFiles_CommentId" ON "TaskFiles" ("CommentId");
        CREATE INDEX "IX_TaskFiles_Draft" ON "TaskFiles" ("InsertDate") WHERE "IsDraft";
        CREATE INDEX "IX_TaskFiles_InsertUserId" ON "TaskFiles" ("InsertUserId");
        -- In the database as the pictures of products are: a backup has both or neither, and nothing serves a file without asking.
        CREATE TABLE "TaskFileContents" (
            "FileId" int NOT NULL CONSTRAINT "PK_TaskFileContents" PRIMARY KEY CONSTRAINT "FK_TaskFileContents_FileId" REFERENCES "TaskFiles" ("FileId") ON DELETE CASCADE,
            "Content" bytea NOT NULL);
        ALTER TABLE "TaskFileContents" ALTER COLUMN "Content" SET STORAGE EXTERNAL;

        -- One row for each company, made when somebody changes a default.
        CREATE TABLE "TaskFileSettings" (
            "CompanyId" int NOT NULL CONSTRAINT "PK_TaskFileSettings" PRIMARY KEY CONSTRAINT "FK_TaskFileSettings_CompanyId" REFERENCES "Companies" ("CompanyId"),
            "LargestMegabytes" int NOT NULL CONSTRAINT "CK_TaskFileSettings_Largest" CHECK ("LargestMegabytes" BETWEEN 1 AND 50),
            "MostFiles" int NOT NULL CONSTRAINT "CK_TaskFileSettings_Most" CHECK ("MostFiles" BETWEEN 1 AND 500),
            "Kinds" varchar(10)[] NOT NULL CONSTRAINT "CK_TaskFileSettings_Kinds" CHECK ("Kinds" <@ ARRAY['picture', 'pdf', 'office', 'text', 'archive', 'media']::varchar(10)[]));
        """);

    public override void Down() => Execute.Sql("""
        DROP TABLE "TaskFileSettings", "TaskFileContents", "TaskFiles", "TaskReads", "TaskCommentReactions", "TaskCommentMentions", "TaskCommentVersions", "TaskComments";
        """);
}
