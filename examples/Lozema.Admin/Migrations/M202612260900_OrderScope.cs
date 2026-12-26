using FluentMigrator;

namespace Lozema.Admin.Migrations;

/// <summary>
/// The right to see orders now opens only the own ones, and further rights open more. Whoever could see orders before keeps seeing all of them:
/// an update takes nothing away, and the administrator narrows a role when they want to.
/// </summary>
[Migration(202612260900, "OrderScope")]
public sealed class M202612260900_OrderScope : Migration
{
    public override void Up() => Execute.Sql("""
        CREATE TABLE "UserWarehouses" (
            "UserId" int NOT NULL CONSTRAINT "FK_UserWarehouses_UserId" REFERENCES "Users" ("UserId"),
            "WarehouseId" int NOT NULL CONSTRAINT "FK_UserWarehouses_WarehouseId" REFERENCES "Warehouses" ("WarehouseId"),
            CONSTRAINT "PK_UserWarehouses" PRIMARY KEY ("UserId", "WarehouseId"));
        CREATE INDEX "IX_UserWarehouses_WarehouseId" ON "UserWarehouses" ("WarehouseId");
        CREATE INDEX "IX_Orders_InsertUserId" ON "Orders" ("InsertUserId");
        INSERT INTO "RolePermissions" ("RoleId", "PermissionKey") SELECT DISTINCT "RoleId", 'Orders:All' FROM "RolePermissions" WHERE "PermissionKey" LIKE 'Orders:%';
        INSERT INTO "UserPermissions" ("UserId", "PermissionKey", "Granted") SELECT DISTINCT "UserId", 'Orders:All', true FROM "UserPermissions" WHERE "PermissionKey" LIKE 'Orders:%' AND "Granted";
        """);

    public override void Down() => Execute.Sql("""
        DELETE FROM "RolePermissions" WHERE "PermissionKey" IN ('Orders:All', 'Orders:Team', 'Orders:Warehouse');
        DELETE FROM "UserPermissions" WHERE "PermissionKey" IN ('Orders:All', 'Orders:Team', 'Orders:Warehouse');
        DROP INDEX "IX_Orders_InsertUserId";
        DROP TABLE "UserWarehouses";
        """);
}
