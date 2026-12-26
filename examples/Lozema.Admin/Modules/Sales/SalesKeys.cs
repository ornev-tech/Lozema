namespace Lozema.Admin.Sales;

/// <summary>As on the approved product page: whoever edits needs a further right for prices, and one for stock.</summary>
[NestedPermissionKeys, DisplayText("المنتجات")]
public static class ProductPermissions
{
    [DescriptionText("عرض المنتجات")]
    public const string View = "Products:View";
    [DescriptionText("إضافة المنتجات وتعديلها"), ImplicitPermission(View)]
    public const string Edit = "Products:Edit";
    [DescriptionText("عرض تكلفة المنتجات")]
    public const string Cost = "Products:Cost";
    /// <summary>Nobody changes what they may not see, so it brings the right to see the cost.</summary>
    [DescriptionText("تغيير السعر والتكلفة والضريبة"), ImplicitPermission(Cost)]
    public const string Price = "Products:Price";
    [DescriptionText("تغيير المخزون وحد التنبيه")]
    public const string Stock = "Products:Stock";
    [DescriptionText("حذف المنتجات"), ImplicitPermission(View)]
    public const string Delete = "Products:Delete";
}

[NestedPermissionKeys, DisplayText("الطلبات")]
public static class OrderPermissions
{
    /// <summary>Opens the orders that a person added. The three below open more, see <see cref="OrderAccess"/>. The steps are done only with orders that the person sees.</summary>
    [DescriptionText("عرض الطلبات التي أضافها")]
    public const string View = "Orders:View";
    [DescriptionText("عرض طلبات فريقه"), ImplicitPermission(View)]
    public const string Team = "Orders:Team";
    [DescriptionText("عرض طلبات مستودعاته"), ImplicitPermission(View)]
    public const string Warehouse = "Orders:Warehouse";
    [DescriptionText("عرض كل الطلبات"), ImplicitPermission(View), ImplicitPermission(Team), ImplicitPermission(Warehouse)]
    public const string All = "Orders:All";
    [DescriptionText("إضافة الطلبات وتعديل المسودات"), ImplicitPermission(View), ImplicitPermission(ProductPermissions.View)]
    public const string Edit = "Orders:Edit";
    [DescriptionText("تغيير حالة الطلب"), ImplicitPermission(View)]
    public const string ChangeStatus = "Orders:ChangeStatus";
    [DescriptionText("إلغاء الطلبات"), ImplicitPermission(View)]
    public const string Cancel = "Orders:Cancel";
    [DescriptionText("تسجيل المرتجعات واستلامها وفحصها"), ImplicitPermission(View)]
    public const string Returns = "Orders:Returns";
    [DescriptionText("اعتماد المرتجعات أو رفضها"), ImplicitPermission(View)]
    public const string ApproveReturns = "Orders:ApproveReturns";
    [DescriptionText("تسجيل مدفوعات العملاء وطلب استردادها"), ImplicitPermission(View)]
    public const string Payments = "Orders:Payments";
    [DescriptionText("الموافقة المالية على الاسترداد أو رفضه"), ImplicitPermission(View)]
    public const string ApproveRefunds = "Orders:ApproveRefunds";
    [DescriptionText("تسجيل دفع الاسترداد للعميل"), ImplicitPermission(View)]
    public const string CompleteRefunds = "Orders:CompleteRefunds";
}

[EnumKey("Sales.ProductStatus")]
public abstract class ProductStatus : StringEnum
{
    [DescriptionText("مسودة")]
    public const string Draft = "draft";
    [DescriptionText("متاح للبيع")]
    public const string Active = "active";
    [DescriptionText("موقوف")]
    public const string Stopped = "stopped";
}

/// <summary>Worked out from what is available and its limit; it is not a column.</summary>
[EnumKey("Sales.StockState")]
public abstract class StockStates : StringEnum
{
    [DescriptionText("متوفر")]
    public const string Enough = "ok";
    [DescriptionText("أقل من الحد")]
    public const string Low = "low";
    [DescriptionText("نفد")]
    public const string Out = "out";
}

[EnumKey("Sales.OrderStatus")]
public abstract class OrderStatus : StringEnum
{
    /// <summary>It reserves nothing.</summary>
    [DescriptionText("مسودة")]
    public const string New = "new";
    [DescriptionText("مؤكد")]
    public const string Confirmed = "confirmed";
    [DescriptionText("قيد التجهيز")]
    public const string Packing = "packing";
    [DescriptionText("تم الشحن")]
    public const string Shipped = "shipped";
    [DescriptionText("تم التسليم")]
    public const string Done = "done";
    [DescriptionText("ملغى")]
    public const string Cancelled = "cancelled";
}

[EnumKey("Sales.ReturnStatus")]
public abstract class ReturnStatus : StringEnum
{
    [DescriptionText("في انتظار الوصول")]
    public const string Expected = "expected";
    [DescriptionText("تم الاستلام")]
    public const string Received = "received";
    [DescriptionText("تم الفحص")]
    public const string Inspected = "inspected";
    [DescriptionText("معتمد")]
    public const string Approved = "approved";
    [DescriptionText("مرفوض")]
    public const string Refused = "refused";
}

[EnumKey("Sales.RefundStatus")]
public abstract class RefundStatus : StringEnum
{
    [DescriptionText("في انتظار الموافقة")]
    public const string Requested = "requested";
    [DescriptionText("موافق عليه")]
    public const string Approved = "approved";
    [DescriptionText("مرفوض")]
    public const string Refused = "refused";
    [DescriptionText("رُدّ للعميل")]
    public const string Completed = "completed";
}

/// <summary>When the customer gets the shipping back. An order of which nothing was shipped has none to pay for in any case.</summary>
[EnumKey("Sales.ShippingRefund")]
public abstract class ShippingRefund : StringEnum
{
    [DescriptionText("فقط إذا أُلغي الطلب كله قبل شحن أي شيء")]
    public const string Unshipped = "unshipped";
    [DescriptionText("إذا أُلغي الطلب كله أو أُرجع كله")]
    public const string Complete = "complete";
    [DescriptionText("بنسبة ما أُلغي أو أُرجع من قيمة المنتجات")]
    public const string Proportional = "proportional";
}

/// <summary>The lines in the financial history of an order.</summary>
[EnumKey("Sales.MoneyKind")]
public abstract class MoneyKind : StringEnum
{
    [DescriptionText("إلغاء")]
    public const string Cancel = "cancel";
    [DescriptionText("مرتجع")]
    public const string Return = "return";
    [DescriptionText("دفعة من العميل")]
    public const string Payment = "payment";
    [DescriptionText("إلغاء تسجيل دفعة")]
    public const string Void = "void";
    [DescriptionText("طلب استرداد")]
    public const string Requested = "requested";
    [DescriptionText("موافقة على استرداد")]
    public const string Approved = "approved";
    [DescriptionText("رفض استرداد")]
    public const string Refused = "refused";
    [DescriptionText("رد مبلغ للعميل")]
    public const string Completed = "completed";
}

[EnumKey("Sales.Payment")]
public abstract class Payment : StringEnum
{
    [DescriptionText("بطاقة")]
    public const string Card = "card";
    [DescriptionText("تحويل بنكي")]
    public const string Transfer = "transfer";
    [DescriptionText("نقدًا عند التسليم")]
    public const string Cash = "cash";
}

[EnumKey("Sales.CustomerLanguage")]
public abstract class CustomerLanguage : StringEnum
{
    [DescriptionText("العربية")]
    public const string Arabic = "ar";
    [DescriptionText("الإنجليزية")]
    public const string English = "en";
}

/// <summary>What the server says about money. A page reads them as <c>Site.OrderMoney.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.OrderMoney.")]
public static class MoneyTexts
{
    public static readonly LocalText InvalidAmount = "المبلغ أكبر من صفر، وبخانتين عشريتين على الأكثر.";
    public static readonly LocalText InvalidDay = "اختر يوم الدفع. لا يكون في المستقبل.";
    public static readonly LocalText ReferenceNeeded = "اكتب مرجع التحويل، بحد أقصى 100 حرف.";
    public static readonly LocalText MoreThanOpen = "المتبقي على العميل {0} فقط.";
    public static readonly LocalText MoreThanOwed = "المستحق للعميل دون طلب استرداد {0} فقط.";
    public static readonly LocalText NoSuchPayment = "الدفعة غير موجودة أو أُلغي تسجيلها من قبل.";
    public static readonly LocalText PaymentRefunded = "يعتمد طلب استرداد على هذه الدفعة. ارفضه أولًا، ولا يُلغى تسجيلها بعد رد المبلغ.";
    public static readonly LocalText InvalidRefundStep = "لا يمكن تنفيذ هذه الخطوة على طلب الاسترداد الآن.";
    public static readonly LocalText NeedsSecondPerson = "أنت من طلب هذا الاسترداد، فيوافق عليه شخص آخر. يمكن تغيير ذلك في إعدادات النظام.";
    public static readonly LocalText HasPayments = "سُجلت دفعة لهذا الطلب، فلا يعود مسودة. ألغِ تسجيلها أولًا.";
    public static readonly LocalText InvalidDiscount = "الخصم صفر أو أكثر، وبخانتين عشريتين على الأكثر، ولا يزيد على مجموع المنتجات.";
    public static readonly LocalText InvalidShipping = "الشحن صفر أو أكثر، وبخانتين عشريتين على الأكثر.";
}

[NestedLocalTexts(Prefix = "Site.Sales.")]
public static class SalesTexts
{
    public static readonly LocalText StockNotImported = "كمية منتج موجود لا تتغير بالاستيراد. الموجود الآن {0}. غيّرها بالجرد في صفحة المنتج.";
    public static readonly LocalText CustomerNeeded = "اكتب اسم العميل، بحد أقصى {0} حرف.";
    public static readonly LocalText WrongCustomerEmail = "بريد العميل غير صحيح. اكتبه مثل name@example.com أو اتركه فارغًا.";
    public static readonly LocalText WrongCustomerLanguage = "اختر لغة رسائل العميل.";
    public static readonly LocalText PaymentNeeded = "اختر طريقة الدفع.";
    public static readonly LocalText InvalidDraftLines = "في الطلب من منتج واحد إلى {0} منتج، وكل منتج مرة واحدة.";
    public static readonly LocalText OnlyDrafts = "يمكن تعديل المسودة فقط. أُكّد هذا الطلب أو أُلغي.";
    public static readonly LocalText NotOnSale = "{0} غير متاح للبيع.";
    public static readonly LocalText TotalTooLarge = "إجمالي الطلب أكبر مما يمكن حفظه.";
    public static readonly LocalText InvalidCode = "الرمز حرفان لاتينيان ثم شرطة ثم 3 إلى 6 أرقام، مثل FU-1007.";
    public static readonly LocalText CodeTaken = "رمز المنتج مستخدم من قبل.";
    public static readonly LocalText CategoryTaken = "توجد فئة بهذا الاسم.";
    public static readonly LocalText NoSuchCategory = "الفئة غير موجودة.";
    public static readonly LocalText CategoryBelowItself = "لا تكون الفئة ضمن نفسها ولا ضمن فئة تحتها.";
    public static readonly LocalText TooManyLevels = "للفئات {0} مستويات على الأكثر.";
    public static readonly LocalText NameTooShort = "الاسم 3 أحرف على الأقل.";
    public static readonly LocalText InvalidPrice = "السعر أكبر من صفر، وبخانتين عشريتين على الأكثر.";
    public static readonly LocalText InvalidCost = "التكلفة صفر أو أكثر، وبخانتين عشريتين على الأكثر.";
    public static readonly LocalText InvalidTax = "الضريبة 15% أو معفى.";
    public static readonly LocalText InvalidQuantity = "الكمية صفر أو أكثر.";
    public static readonly LocalText InOpenOrder = "المنتج مرتبط بطلب مفتوح.";
    public static readonly LocalText StatusChanged = "تغيّرت الحالة منذ آخر مرة عُرضت فيها.";
    public static readonly LocalText NotAPicture = "الملف ليس صورة سليمة. استخدم PNG أو JPG أو WebP.";
    public static readonly LocalText PictureTooLarge = "الملف أكبر من 5 م.ب.";
    public static readonly LocalText PictureTooWide = "أبعاد الصورة أكبر من 8000 بكسل.";
    public static readonly LocalText TooManyPictures = "للمنتج {0} صور على الأكثر.";
    public static readonly LocalText PicturesChanged = "تغيّرت صور المنتج. أعد تحميل الصفحة ثم رتّبها.";
    public static readonly LocalText InvalidStep = "لا يمكن نقل الطلب إلى هذه الحالة.";
    public static readonly LocalText InvalidReturnStep = "لا يمكن تنفيذ هذه الخطوة على المرتجع الآن.";
    public static readonly LocalText ChooseGoods = "اختر منتجات الطلب وكمياتها.";
    public static readonly LocalText NotReserved = "{0}: المحجوز في هذا المستودع {1}.";
    public static readonly LocalText NotOpen = "{0}: ما لم يُشحن بعد {1}.";
    public static readonly LocalText NotReturnable = "{0}: ما يمكن إرجاعه {1}.";
    public static readonly LocalText InvalidInspection = "حدد لكل منتج في المرتجع كم قطعة منه تصلح للبيع.";
}

/// <summary>The words of the pages of orders. A page reads them as <c>Site.Orders.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Orders.")]
public static class OrderTexts
{
    public static readonly LocalText Add = "إضافة طلب";
    public static readonly LocalText DeletedLines = "حُذف منتج كان في هذه المسودة، ولن يبقى فيها بعد الحفظ.";
    public static readonly LocalText EditDraft = "تعديل المسودة";
    public static readonly LocalText ChooseProducts = "اختيار المنتجات";
    public static readonly LocalText NoProducts = "لم تُختر منتجات بعد";
    public static readonly LocalText NoProductsText = "اختر المنتجات ثم اكتب كمية كل منها.";
    public static readonly LocalText Remove = "إزالة {0}";
    public static readonly LocalText QuantityOf = "كمية {0}";
    public static readonly LocalText OverAvailable = "المتاح {0} فقط";
    public static readonly LocalText SaveDraft = "حفظ المسودة";
    public static readonly LocalText DraftMeaning = "المسودة لا تحجز شيئًا من المخزون. يُحجز عند تأكيد الطلب.";
    public static readonly LocalText NoQuantity = "{0}: اكتب كمية من 1 فأكثر.";
    public static readonly LocalText ChoosePayment = "اختر طريقة الدفع";
    public static readonly LocalText EmailHint = "تصل إليه رسائل الطلب. إذا تركته فارغًا لا يُراسَل العميل.";
    public static readonly LocalText Title = "الطلبات";
    public static readonly LocalText Order = "الطلب";
    public static readonly LocalText SearchHint = "العميل أو رقم الطلب";
    public static readonly LocalText From = "من تاريخ";
    public static readonly LocalText To = "إلى تاريخ";
    public static readonly LocalText All = "الكل";
    public static readonly LocalText Product = "المنتج";
    public static readonly LocalText DeletedProduct = "منتج محذوف";
    public static readonly LocalText LineTotal = "المجموع";
    public static readonly LocalText Summary = "الملخص";
    public static readonly LocalText Subtotal = "المجموع قبل الضريبة";
    public static readonly LocalText Tax = "الضريبة";
    public static readonly LocalText Progress = "مراحل الطلب";
    public static readonly LocalText StartPacking = "بدء التجهيز";
    public static readonly LocalText ConfirmDelivery = "تأكيد التسليم";
    public static readonly LocalText Cancel = "إلغاء الطلب";
    public static readonly LocalText CancelQuestion = "إلغاء الطلب {0}؟";
    /// <summary>Exactly what happens today.</summary>
    public static readonly LocalText CancelMeaning = "لا يمكن الرجوع عن الإلغاء. تعود الكمية المحجوزة إلى المتاح للبيع. يقل المطلوب من العميل، ويُطلب استرداد ما دُفع.";
    public static readonly LocalText Keep = "إبقاء الطلب";
    public static readonly LocalText Cancelled = "أُلغي هذا الطلب";
    public static readonly LocalText CancelledMeaning = "لا يُحسب ضمن المبيعات.";
    public static readonly LocalText NowIs = "حالة الطلب الآن: {0}";
    public static readonly LocalText Undo = "تراجع";
    public static readonly LocalText Reload = "عرض آخر نسخة";
    public static readonly LocalText NotSaved = "لم تُحفظ الحالة";
    public static readonly LocalText OpenPage = "صفحة الطلب";
    public static readonly LocalText ShowLines = "منتجات الطلب {0}";
    public static readonly LocalText PerItem = "متوسط المنتج";
    public static readonly LocalText Confirm = "تأكيد الطلب";
    public static readonly LocalText Ship = "شحن";
    public static readonly LocalText BackTo = "إرجاع إلى: {0}";
    public static readonly LocalText ReserveMissing = "حجز الناقص";
    public static readonly LocalText MissingTitle = "جزء من هذا الطلب غير محجوز";
    public static readonly LocalText MissingMeaning = "لا يمكن شحن غير المحجوز. احجزه عندما تتوفر الكمية، أو ألغِه من الطلب.";
    public static readonly LocalText Quantity = "الكمية: {0}";
    public static readonly LocalText ChooseSome = "اكتب كمية واحدة على الأقل.";
    public static readonly LocalText ShipMeaning = "تخرج الكمية من المخزون الآن.";
    public static readonly LocalText Warehouse = "المستودع";
    public static readonly LocalText Shipments = "الشحنات";
    public static readonly LocalText Shipment = "الشحنة {0}";
    public static readonly LocalText OnTheWay = "في الطريق";
    public static readonly LocalText Delivered = "سُلّمت";
    public static readonly LocalText ShippedOn = "شُحنت";
    public static readonly LocalText Returns = "المرتجعات";
    public static readonly LocalText Return = "المرتجع {0}";
    public static readonly LocalText AddReturn = "تسجيل مرتجع";
    public static readonly LocalText ReturnMeaning = "لا يعود شيء إلى المخزون قبل الاستلام والفحص والموافقة.";
    public static readonly LocalText Reason = "السبب";
    public static readonly LocalText Receive = "وصل المرتجع";
    public static readonly LocalText Inspect = "تسجيل الفحص";
    public static readonly LocalText InspectMeaning = "اكتب لكل منتج الكمية الصالحة للبيع. يدخل الباقي الحجر عند الموافقة، ولا يُباع.";
    public static readonly LocalText Approve = "موافقة وإعادة إلى المخزون";
    public static readonly LocalText ApproveQuestion = "الموافقة على المرتجع {0}؟";
    public static readonly LocalText ApproveMeaning = "تعود الكمية الصالحة للبيع إلى المخزون ويدخل التالف الحجر. يقل إجمالي الطلب، ويُطلب استرداد ما دُفع. لا يمكن الرجوع عن الموافقة.";
    public static readonly LocalText Refuse = "رفض";
    public static readonly LocalText RefuseQuestion = "رفض المرتجع {0}؟";
    public static readonly LocalText RefuseMeaning = "لا يعود شيء إلى المخزون، ويمكن تسجيل مرتجع جديد للمنتجات نفسها.";
    public static readonly LocalText KeepReturn = "إبقاء المرتجع";
    public static readonly LocalText Sellable = "صالح للبيع: {0} من {1}";
    public static readonly LocalText ReturnSaved = "حالة المرتجع الآن: {0}";
    public static readonly LocalText Saved = "حُفظ التغيير.";
}

/// <summary>The words of the page of categories. A page reads them as <c>Site.Categories.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Categories.")]
public static class CategoryTexts
{
    public static readonly LocalText Title = "الفئات";
    public static readonly LocalText Category = "الفئة";
    public static readonly LocalText SearchHint = "اسم الفئة";
    public static readonly LocalText WithBelow = "مع ما تحتها";
    public static readonly LocalText Shown = "الفئات المعروضة: {0} من {1}";
    public static readonly LocalText OpenAll = "فتح الكل";
    public static readonly LocalText CloseAll = "إغلاق الكل";
    public static readonly LocalText Add = "إضافة فئة";
    public static readonly LocalText EnglishNameHint = "بدونه يظهر الاسم العربي.";
    public static readonly LocalText FirstLevel = "دون فئة أعلى";
    public static readonly LocalText ParentHint = "تنتقل معها كل الفئات التي تحتها. تبقى المنتجات في فئاتها.";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText Saved = "حُفظت الفئة.";
}

/// <summary>The words of the page of products. A page reads them as <c>Site.Products.*</c>.</summary>
[NestedLocalTexts(Prefix = "Site.Products.")]
public static class ProductTexts
{
    public static readonly LocalText Title = "المنتجات";
    public static readonly LocalText Product = "المنتج";
    public static readonly LocalText Price = "السعر";
    public static readonly LocalText Stock = "المخزون";
    public static readonly LocalText SearchHint = "الاسم أو الرمز";
    public static readonly LocalText AllCategories = "كل الفئات";
    public static readonly LocalText AllStatuses = "كل الحالات";
    public static readonly LocalText AllStock = "كل الكميات";
    public static readonly LocalText Exempt = "معفى";
    public static readonly LocalText ChooseAll = "تحديد الكل";
    public static readonly LocalText PriceHint = "انقر السعر مرتين أو اضغط F2 لتعديله في مكانه.";
    public static readonly LocalText PriceNow = "عدّل شخص آخر هذا المنتج. سعره الآن {0}. احفظ مرة أخرى لاعتماد سعرك.";
    public static readonly LocalText SetStatus = "تغيير الحالة";
    public static readonly LocalText Changed = "المنتجات التي تغيّرت حالتها: {0}";
    public static readonly LocalText NothingChanged = "لم يتغير شيء، فهذه هي الحالة الحالية.";
    public static readonly LocalText Delete = "حذف";
    public static readonly LocalText DeleteQuestion = "حذف المنتجات المحددة ({0})؟";
    public static readonly LocalText DeleteMeaning = "لا يمكن الرجوع عن الحذف. تبقى الطلبات المنتهية بأسعارها، ولا يُحذف منتج في طلب مفتوح.";
    public static readonly LocalText Keep = "إبقاء المنتجات";
    public static readonly LocalText Deleted = "المنتجات المحذوفة: {0}";
    public static readonly LocalText Add = "إضافة منتج";
    public static readonly LocalText Import = "استيراد منتجات";
    public static readonly LocalText Edit = "تعديل المنتج";
    public static readonly LocalText Open = "فتح المنتج";
    public static readonly LocalText Basics = "البيانات الأساسية";
    public static readonly LocalText EnglishNameHint = "بدونه يظهر الاسم العربي.";
    public static readonly LocalText CodeHint = "حرفان لاتينيان ثم شرطة ثم 3 إلى 6 أرقام، مثل FU-1007.";
    public static readonly LocalText ChooseCategory = "اختر فئة";
    public static readonly LocalText WithTax = "سعر البيع شاملًا الضريبة";
    public static readonly LocalText OpeningHint = "تدخل المستودع الافتراضي. بعد الحفظ تتغير الكمية بالاستلام والجرد والنقل والطلبات.";
    public static readonly LocalText LimitHint = "يظهر تنبيه عندما تقل الكمية عنه.";
    public static readonly LocalText NoRight = "ليست لديك صلاحية تغيير هذه البيانات.";
    public static readonly LocalText Needed = "{0}: هذا الحقل مطلوب.";
    public static readonly LocalText NotReadable = "{0}: القيمة غير صحيحة.";
    public static readonly LocalText Saved = "حُفظ المنتج.";
    public static readonly LocalText Conflict = "حفظ {0} تغييرًا على هذا المنتج أثناء تعديلك.";
    public static readonly LocalText ConflictMerged = "أُضيف التغيير هنا وبقي ما كتبته. راجعه ثم احفظ.";
    public static readonly LocalText ConflictBoth = "غيّرتما معًا: {0}. تظهر قيمك أنت، والحفظ يستبدل القيم الأخرى.";
    public static readonly LocalText DeleteOne = "حذف {0}؟";
    public static readonly LocalText KeepOne = "إبقاء المنتج";
    public static readonly LocalText Pictures = "الصور";
    public static readonly LocalText PicturesOf = "صور {0}";
    public static readonly LocalText PicturesHelp = "الصورة الأولى هي الرئيسية. يُحفظ كل تغيير هنا فورًا.";
    public static readonly LocalText PicturesLater = "احفظ المنتج أولًا، ثم أضف صوره.";
    public static readonly LocalText NoPictures = "تعذرت قراءة الصور";
    public static readonly LocalText NotSent = "لم تصل الصورة إلى الخادم. حاول مرة أخرى.";
}
