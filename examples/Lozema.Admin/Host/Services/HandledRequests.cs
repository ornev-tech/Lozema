using System.Data;
using System.Security.Cryptography;
using System.Text;
using Lozema.Admin.Inventory;

namespace Lozema.Admin.Host.Services;

/// <summary>
/// Carries out a request once, however often it arrives: after a lost answer, a double click or a repeat by a proxy. The screen makes
/// one id for what the person wants to do and sends it with every try. The id is stored in the transaction of the change, so a
/// request that failed can be sent again, and of two at the same moment the second waits for the first.
/// </summary>
public sealed class HandledRequests(IUserAccessor users, ITextLocalizer texts)
{
    private sealed class Handled
    {
        public string? Action { get; set; }
        public byte[]? Content { get; set; }
        public int UserId { get; set; }
    }

    /// <summary>False when this very request was carried out before. The same id for something else is refused.</summary>
    public bool IsNew(IDbConnection connection, Guid? id, string action, object request)
    {
        ArgumentNullException.ThrowIfNull(connection);
        if (id is null || id == Guid.Empty)
            throw new ValidationError("RequestIdNeeded", "RequestId", "Send a RequestId of its own for each thing to do.");
        var content = SHA256.HashData(Encoding.UTF8.GetBytes(JSON.Stringify(request)));
        var userId = int.Parse(users.User!.GetIdentifier()!, CultureInfo.InvariantCulture);
        if (connection.Execute("""
            INSERT INTO "HandledRequests" ("RequestId", "Action", "Content", "UserId") VALUES (@id, @action, @content, @userId) ON CONFLICT DO NOTHING
            """, new { id, action, content, userId }) == 1)
            return true;
        var before = connection.Query<Handled>("""SELECT "Action", "Content", "UserId" FROM "HandledRequests" WHERE "RequestId" = @id""", new { id }).Single();
        return before.Action == action && before.UserId == userId && content.AsSpan().SequenceEqual(before.Content)
            ? false
            : throw new ValidationError("RequestReused", "RequestId", InventoryTexts.RequestReused.ToString(texts));
    }

    /// <summary>For a request that makes a record: which one, in the same transaction.</summary>
    public static void Remember(IDbConnection connection, Guid id, int recordId) =>
        connection.Execute("""UPDATE "HandledRequests" SET "RecordId" = @recordId WHERE "RequestId" = @id""", new { id, recordId });

    public static int RecordOf(IDbConnection connection, Guid id) => connection.Query<int>("""SELECT "RecordId" FROM "HandledRequests" WHERE "RequestId" = @id""", new { id }).Single();
}
