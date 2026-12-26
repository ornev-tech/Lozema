namespace Lozema.Admin.Sales;

/// <summary>
/// Refuses to save over the change of somebody else. The framework compares the version only when the request has one, so here a
/// request without it is refused, unless it says that it means to overwrite.
/// </summary>
public abstract class VersionedSaveHandler<TRow>(IRequestContext context) : SaveRequestHandlerAsync<TRow>(context)
    where TRow : class, IRow, IIdRow, IConcurrencyVersionRow, new()
{
    protected override void CaptureConcurrencyVersion()
    {
        if (IsUpdate && !Request.IgnoreConcurrencyVersion && Row.ConcurrencyVersionField.IsNull(Row))
            throw DataValidation.RequiredError(Row.ConcurrencyVersionField, Localizer);
        base.CaptureConcurrencyVersion();
    }
}
