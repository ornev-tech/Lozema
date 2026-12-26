using System.Data;
using Lozema.Admin.Audit;

namespace Lozema.Admin.Sales;

/// <summary>A picture without its content.</summary>
public sealed class ProductPicture
{
    public int PictureId { get; set; }
    public string Name { get; set; } = "";
    /// <summary>In bytes.</summary>
    public int Size { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
}

/// <summary>
/// The pictures of one product, the main one first. Every change locks the product, so two people cannot mix up the order, and
/// has an entry in the history of the product.
/// </summary>
public sealed class ProductPictures(AuditLog log, ITextLocalizer texts, IUserAccessor users, TimeProvider clock)
{
    public const int Most = 10;
    public const int LargestFile = 5_000_000;
    /// <summary>A small file can hold a picture that fills the memory of whoever opens it.</summary>
    public const int LongestSide = 8000;

    public static List<ProductPicture> List(IDbConnection connection, int productId) => [.. connection.Query<ProductPicture>("""
        SELECT "PictureId", "Name", length("Content") AS "Size", "Width", "Height"
        FROM "ProductPictures" WHERE "ProductId" = @productId ORDER BY "Position", "PictureId"
        """, new { productId })];

    public ProductPicture Add(IDbConnection connection, int productId, string? fileName, byte[] content)
    {
        ArgumentNullException.ThrowIfNull(content);
        if (content.Length > LargestFile)
            throw Refuse("PictureTooLarge", SalesTexts.PictureTooLarge);
        var file = PictureFile.Read(content) ?? throw Refuse("NotAPicture", SalesTexts.NotAPicture);
        if (Math.Max(file.Width, file.Height) > LongestSide)
            throw Refuse("PictureTooLarge", SalesTexts.PictureTooWide);

        var product = Lock(connection, productId);
        var before = List(connection, productId);
        if (before.Count >= Most)
            throw new ValidationError("TooManyPictures", null, string.Format(CultureInfo.CurrentCulture, SalesTexts.TooManyPictures.ToString(texts), Most));
        var name = NameOf(fileName);
        var id = connection.Query<int>("""
            INSERT INTO "ProductPictures" ("ProductId", "Position", "Name", "ContentType", "Width", "Height", "Content", "InsertDate", "InsertUserId")
            VALUES (@productId, (SELECT COALESCE(MAX("Position"), 0) + 1 FROM "ProductPictures" WHERE "ProductId" = @productId),
                @name, @type, @width, @height, @content, @now, @userId) RETURNING "PictureId"
            """, new
        {
            productId, name, type = file.ContentType, width = file.Width, height = file.Height, content,
            now = clock.GetUtcNow(), userId = int.Parse(users.User!.GetIdentifier()!, CultureInfo.InvariantCulture),
        }).Single();
        Note(connection, product, before);
        return new() { PictureId = id, Name = name, Size = content.Length, Width = file.Width, Height = file.Height };
    }

    /// <summary>Takes all pictures of the product in their new order, so an order that was made from an old list is refused.</summary>
    public void Arrange(IDbConnection connection, int productId, IReadOnlyList<int>? pictureIds)
    {
        var product = Lock(connection, productId);
        var before = List(connection, productId);
        if (pictureIds is null || pictureIds.Count != before.Count || !pictureIds.ToHashSet().SetEquals(before.Select(picture => picture.PictureId)))
            throw Refuse("PicturesChanged", SalesTexts.PicturesChanged);
        if (pictureIds.SequenceEqual(before.Select(picture => picture.PictureId)))
            return;
        connection.Execute("""
            UPDATE "ProductPictures" p SET "Position" = n."Position" FROM unnest(@ids) WITH ORDINALITY AS n("PictureId", "Position")
            WHERE p."PictureId" = n."PictureId"
            """, new { ids = pictureIds.ToArray() });
        var names = before.ToDictionary(picture => picture.PictureId, picture => picture.Name);
        log.Write(connection, AuditActions.Update, product,
        [
            new() { Field = nameof(AuditFieldTexts.PictureOrder), Old = string.Join(" | ", names.Values), New = string.Join(" | ", pictureIds.Select(id => names[id])) },
        ]);
    }

    /// <summary>A picture that is gone already is no mistake.</summary>
    public void Delete(IDbConnection connection, int productId, IReadOnlyList<int>? pictureIds)
    {
        var product = Lock(connection, productId);
        var before = List(connection, productId);
        connection.Execute("""DELETE FROM "ProductPictures" WHERE "ProductId" = @productId AND "PictureId" = ANY(@ids)""", new { productId, ids = pictureIds?.ToArray() ?? [] });
        Note(connection, product, before);
    }

    private ProductRow Lock(IDbConnection connection, int productId) =>
        (ProductRow?)AuditLog.Read(connection, new ProductRow(), productId) ?? throw DataValidation.EntityNotFoundError(new ProductRow(), productId, texts);

    private void Note(IDbConnection connection, ProductRow product, List<ProductPicture> before) =>
        log.Write(connection, AuditActions.Update, product, FieldChange.OfList(nameof(AuditFieldTexts.Pictures), Named(before), Named(List(connection, product.ProductId!.Value))));

    private static Dictionary<string, string?> Named(List<ProductPicture> pictures) =>
        pictures.ToDictionary(picture => picture.PictureId.ToString(CultureInfo.InvariantCulture), string? (picture) => picture.Name);

    /// <summary>Only for people to read: nothing is stored or served under it.</summary>
    private static string NameOf(string? fileName)
    {
        var name = string.Concat((fileName ?? "").Split('/', '\\')[^1].Where(letter => !char.IsControl(letter))).Trim();
        return name.Length == 0 ? "—" : name.Length > 200 ? name[..200] : name;
    }

    private ValidationError Refuse(string code, LocalText text) => new(code, null, text.ToString(texts));
}
