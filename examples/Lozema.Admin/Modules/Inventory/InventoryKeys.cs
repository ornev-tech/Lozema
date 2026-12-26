namespace Lozema.Admin.Inventory;

/// <summary>Counting, receiving and moving goods needs the right that changes the stock of a product: <c>ProductPermissions.Stock</c>.</summary>
[NestedPermissionKeys, DisplayText("المخزون")]
public static class InventoryPermissions
{
    [DescriptionText("عرض المخزون وحركاته")]
    public const string View = "Inventory:View";
    [DescriptionText("إضافة المستودعات وتعديلها"), ImplicitPermission(View)]
    public const string Warehouses = "Inventory:Warehouses";
}

/// <summary>What changed a quantity. Each has its own line in the ledger.</summary>
[EnumKey("Inventory.MovementKind")]
public abstract class MovementKind : StringEnum
{
    [DescriptionText("رصيد افتتاحي")]
    public const string Opening = "opening";
    [DescriptionText("استلام بضاعة")]
    public const string Receipt = "receipt";
    [DescriptionText("تصحيح بعد الجرد")]
    public const string Count = "count";
    [DescriptionText("نقل بين المستودعات")]
    public const string Transfer = "transfer";
    [DescriptionText("حجز لطلب")]
    public const string Reserve = "reserve";
    [DescriptionText("إلغاء حجز")]
    public const string Release = "release";
    [DescriptionText("شحن")]
    public const string Shipment = "shipment";
    [DescriptionText("مرتجع معتمد")]
    public const string Return = "return";
    [DescriptionText("تالف إلى الحجر")]
    public const string Quarantine = "quarantine";
    [DescriptionText("إعادة من الحجر")]
    public const string Restore = "restore";
    [DescriptionText("إتلاف")]
    public const string Scrap = "scrap";
    /// <summary>The product was deleted with goods still on hand.</summary>
    [DescriptionText("حذف المنتج")]
    public const string Removed = "removed";
}

/// <summary>The words of stock, warehouses and movements. A page reads them as <c>Site.Inventory.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Inventory.")]
public static class InventoryTexts
{
    public static readonly LocalText Movements = "حركات المخزون";
    public static readonly LocalText MovementsOf = "كل حركات هذا المنتج";
    public static readonly LocalText Warehouses = "المستودعات";
    public static readonly LocalText Warehouse = "المستودع";
    public static readonly LocalText Stock = "المخزون";
    public static readonly LocalText SearchHint = "رمز المنتج أو اسمه";
    public static readonly LocalText WarehouseHint = "رمز المستودع أو اسمه";
    public static readonly LocalText WarehousesShown = "المستودعات المعروضة: {0} من {1}";
    public static readonly LocalText AllKinds = "كل الأنواع";
    public static readonly LocalText AllWarehouses = "كل المستودعات";
    public static readonly LocalText From = "من تاريخ";
    public static readonly LocalText To = "إلى تاريخ";
    public static readonly LocalText OnHand = "الموجود";
    public static readonly LocalText Reserved = "المحجوز";
    public static readonly LocalText Available = "المتاح";
    public static readonly LocalText Quarantined = "الحجر";
    public static readonly LocalText Total = "الإجمالي";
    public static readonly LocalText Receive = "استلام بضاعة";
    public static readonly LocalText Count = "تسجيل جرد";
    public static readonly LocalText Transfer = "نقل";
    public static readonly LocalText Restore = "إعادة من الحجر";
    public static readonly LocalText Scrap = "إتلاف من الحجر";
    public static readonly LocalText RestoreMeaning = "تخرج الكمية من الحجر وتُضاف إلى المتاح للبيع.";
    public static readonly LocalText ScrapMeaning = "تخرج الكمية من الحجر ولا تعود إلى المخزون.";
    public static readonly LocalText InQuarantine = "في الحجر {0}";
    public static readonly LocalText ReceiveMeaning = "تُضاف الكمية إلى الموجود في المستودع.";
    public static readonly LocalText CountMeaning = "اكتب ما وجدته فعلًا. يُسجل الفرق حركةً مع سببها.";
    public static readonly LocalText TransferMeaning = "يمكن نقل المتاح فقط، لأن المحجوز يُشحن من مستودعه.";
    public static readonly LocalText Quantity = "الكمية";
    public static readonly LocalText Counted = "الكمية بعد الجرد";
    public static readonly LocalText ToWarehouse = "إلى المستودع";
    public static readonly LocalText FromWarehouse = "من المستودع";
    public static readonly LocalText Reason = "السبب";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText InThisWarehouse = "الموجود {0}، والمتاح {1}";
    public static readonly LocalText EnterQuantity = "اكتب الكمية.";
    public static readonly LocalText Saved = "حُفظ التغيير.";
    public static readonly LocalText NotRead = "تعذرت قراءة المخزون";
    public static readonly LocalText TryAgain = "المحاولة مرة أخرى";
    public static readonly LocalText Add = "إضافة مستودع";
    public static readonly LocalText EnglishNameHint = "بدونه يظهر الاسم العربي.";
    public static readonly LocalText CodeHint = "مثل RUH-1.";
    public static readonly LocalText MakeDefault = "المستودع الافتراضي";
    public static readonly LocalText DefaultHint = "تُحجز منه الطلبات أولًا، وإليه تدخل كميات المنتجات الجديدة.";
    public static readonly LocalText InUse = "يعمل";
    public static readonly LocalText Closed = "متوقف";
    public static readonly LocalText CloseHint = "لا يُوقف مستودع فيه بضاعة.";
    public static readonly LocalText WarehouseSaved = "حُفظ المستودع.";
    public static readonly LocalText Order = "الطلب {0}";

    public static readonly LocalText InvalidQuantity = "الكمية عدد صحيح من 1 إلى {0}.";
    public static readonly LocalText InvalidCount = "الكمية بعد الجرد عدد صحيح من 0 إلى {0}.";
    public static readonly LocalText NeedsReason = "اكتب السبب، بحد أقصى {0} حرف.";
    public static readonly LocalText NoSuchWarehouse = "المستودع غير موجود أو موقوف.";
    public static readonly LocalText StockChanged = "تغيّرت الكمية منذ عُرضت. هي الآن {0}. راجعها ثم احفظ مرة أخرى.";
    public static readonly LocalText BelowReserved = "{0} محجوز لطلبات، فلا يمكن أن تقل الكمية عنه.";
    public static readonly LocalText NotEnough = "المتاح من {0} هو {1} والمطلوب {2}.";
    public static readonly LocalText NotInQuarantine = "في الحجر {0} فقط.";
    public static readonly LocalText SameWarehouse = "اختر مستودعين مختلفين.";
    public static readonly LocalText NothingToChange = "الكمية هي نفسها، فلم يتغير شيء.";
    public static readonly LocalText InvalidWarehouseCode = "الرمز من 2 إلى 12 حرفًا لاتينيًا أو رقمًا أو شرطة، مثل RUH-1.";
    public static readonly LocalText WarehouseTaken = "يوجد مستودع بهذا الرمز أو الاسم.";
    public static readonly LocalText WarehouseInUse = "في المستودع بضاعة أو مرتجعات لم تكتمل. انقلها أو أكملها ثم أوقفه.";
    public static readonly LocalText DefaultStays = "المستودع الافتراضي لا يُوقف. اختر مستودعًا افتراضيًا آخر أولًا.";
    public static readonly LocalText ProductDeleted = "حُذف المنتج.";
    public static readonly LocalText RequestReused = "أُرسل هذا الطلب من قبل بمحتوى آخر. أعد تحميل الصفحة.";
}
