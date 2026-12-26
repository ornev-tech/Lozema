using System.Data;
using Microsoft.AspNetCore.Mvc;

namespace Lozema.Admin.Sales;

public sealed class ProductPictureRequest : ServiceRequest
{
    public int ProductId { get; set; }
    /// <summary>To arrange them, all pictures in their new order. To delete, those that go.</summary>
    public List<int>? PictureIds { get; set; }
}

public sealed class ProductPictureResponse : ServiceResponse
{
    public required ProductPicture Picture { get; init; }
}

[Route("Services/Sales/ProductPicture/[action]")]
[ConnectionKey(typeof(ProductRow)), ServiceAuthorize(typeof(ProductRow))]
public sealed class ProductPictureEndpoint : ServiceEndpoint
{
    [HttpPost]
    public ListResponse<ProductPicture> List(IDbConnection connection, ProductPictureRequest request)
    {
        var pictures = ProductPictures.List(connection, Checked(request).ProductId);
        return new() { Entities = pictures, TotalCount = pictures.Count };
    }

    /// <summary>One file in a form, so that the browser can say how far it is.</summary>
    [HttpPost, AuthorizeUpdate(typeof(ProductRow)), RequestSizeLimit(ProductPictures.LargestFile + 100_000)]
    public ProductPictureResponse Add(IUnitOfWork uow, [FromQuery] int productId, IFormFile file, [FromServices] ProductPictures pictures)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(pictures);
        ArgumentNullException.ThrowIfNull(file);
        using var content = new MemoryStream((int)file.Length);
        file.CopyTo(content);
        return new() { Picture = pictures.Add(uow.Connection, productId, file.FileName, content.ToArray()) };
    }

    [HttpPost, AuthorizeUpdate(typeof(ProductRow))]
    public ServiceResponse Arrange(IUnitOfWork uow, ProductPictureRequest request, [FromServices] ProductPictures pictures)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(pictures);
        pictures.Arrange(uow.Connection, Checked(request).ProductId, request.PictureIds);
        return new();
    }

    [HttpPost, AuthorizeUpdate(typeof(ProductRow))]
    public ServiceResponse Delete(IUnitOfWork uow, ProductPictureRequest request, [FromServices] ProductPictures pictures)
    {
        ArgumentNullException.ThrowIfNull(uow);
        ArgumentNullException.ThrowIfNull(pictures);
        pictures.Delete(uow.Connection, Checked(request).ProductId, request.PictureIds);
        return new();
    }

    private static ProductPictureRequest Checked(ProductPictureRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return request;
    }
}

/// <summary>The picture itself, for whoever may see the product. As with every answer to a signed-in person, the browser keeps no copy.</summary>
[PageAuthorize(ProductPermissions.View)]
public sealed class ProductPictureController(ISqlConnections connections) : Controller
{
    private sealed record Stored(string ContentType, byte[] Content);

    [HttpGet("~/products/{productId:int}/pictures/{pictureId:int}")]
    public IActionResult Show(int productId, int pictureId)
    {
        using var connection = connections.NewFor<ProductRow>();
        var picture = connection.Query<Stored>("""SELECT "ContentType", "Content" FROM "ProductPictures" WHERE "ProductId" = @productId AND "PictureId" = @pictureId""",
            new { productId, pictureId }).FirstOrDefault();
        return picture is null ? NotFound() : File(picture.Content, picture.ContentType);
    }
}
