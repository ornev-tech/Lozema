namespace Lozema.Admin.Sales;

/// <summary>What customers read, and the words of the pages where it is set up.</summary>
[NestedLocalTexts(Prefix = "Site.CustomerNotices.")]
public static class CustomerNoticeTexts
{
    public static readonly LocalText Greeting = "مرحبًا {customer}،";
    public static readonly LocalText Confirmed = "تأكيد الطلب";
    public static readonly LocalText ConfirmedSubject = "أكدنا طلبك رقم {order}";
    public static readonly LocalText ConfirmedText = "أكدنا طلبك رقم {order}، وفيه:";
    public static readonly LocalText ConfirmedAfter = "الإجمالي شامل الضريبة: {total}";
    public static readonly LocalText Cancelled = "إلغاء الطلب";
    public static readonly LocalText CancelledSubject = "أُلغي طلبك رقم {order}";
    public static readonly LocalText CancelledText = "أُلغي طلبك رقم {order}، ولن تصلك منه هذه المنتجات:";
    public static readonly LocalText PartCancelled = "إلغاء جزء من الطلب";
    public static readonly LocalText PartCancelledSubject = "أُلغي جزء من طلبك رقم {order}";
    public static readonly LocalText PartCancelledText = "أُلغيت هذه المنتجات من طلبك رقم {order}، ولم يتغير باقي الطلب:";
    public static readonly LocalText Shipped = "شحن الطلب";
    public static readonly LocalText ShippedSubject = "شُحن طلبك رقم {order}";
    public static readonly LocalText ShippedText = "في الطريق إليك من طلبك رقم {order}:";
    public static readonly LocalText PartShipped = "شحن جزء من الطلب";
    public static readonly LocalText PartShippedSubject = "شُحن جزء من طلبك رقم {order}";
    public static readonly LocalText PartShippedAfter = "نخبرك عند شحن الباقي.";
    public static readonly LocalText Delivered = "تسليم الشحنة";
    public static readonly LocalText DeliveredSubject = "سُلّمت شحنة من طلبك رقم {order}";
    public static readonly LocalText DeliveredText = "سُلّمت إليك هذه المنتجات من طلبك رقم {order}:";
    public static readonly LocalText ReturnRequested = "طلب إرجاع";
    public static readonly LocalText ReturnRequestedSubject = "سجلنا طلب إرجاع من طلبك رقم {order}";
    public static readonly LocalText ReturnRequestedText = "سجلنا طلب إرجاع هذه المنتجات من طلبك رقم {order}:";
    public static readonly LocalText ReturnRequestedAfter = "نخبرك بالنتيجة بعد استلام المنتجات وفحصها.";
    public static readonly LocalText ReturnApproved = "قبول الإرجاع";
    public static readonly LocalText ReturnApprovedSubject = "قبلنا الإرجاع من طلبك رقم {order}";
    public static readonly LocalText ReturnApprovedText = "استلمنا هذه المنتجات من طلبك رقم {order} وفحصناها، وقبلنا إرجاعها:";
    public static readonly LocalText ReturnRefused = "رفض الإرجاع";
    public static readonly LocalText ReturnRefusedSubject = "لم نقبل الإرجاع من طلبك رقم {order}";
    public static readonly LocalText ReturnRefusedText = "لم نقبل إرجاع هذه المنتجات من طلبك رقم {order}:";
    public static readonly LocalText RefundApproved = "الموافقة على رد المبلغ";
    public static readonly LocalText RefundApprovedSubject = "وافقنا على رد مبلغ من طلبك رقم {order}";
    public static readonly LocalText RefundApprovedText = "وافقنا على رد {amount} إليك من طلبك رقم {order}. نخبرك عند اكتمال الرد.";
    public static readonly LocalText RefundCompleted = "اكتمال رد المبلغ";
    public static readonly LocalText RefundCompletedSubject = "رددنا إليك مبلغًا من طلبك رقم {order}";
    public static readonly LocalText RefundCompletedText = "رددنا إليك {amount} من طلبك رقم {order}.";

    public static readonly LocalText Email = "البريد";
    public static readonly LocalText Title = "إشعارات العملاء";
    public static readonly LocalText Help = "اختر ما يُبلَّغ به العميل عن طلبه. تصل الرسالة إلى البريد المكتوب في الطلب وبلغة العميل. الافتراضي: كلها مفعّلة.";
    public static readonly LocalText NotLive = "هذا ليس الخادم الفعلي، فلا تخرج منه أي رسالة إلى عميل حتى مع ضبط خادم البريد. تُحفظ الرسائل هنا بحالة «محجوبة عن العميل».";
    public static readonly LocalText MailIsOff = "إرسال البريد متوقف، فتبقى الرسائل في الانتظار حتى يُفعّل.";
    public static readonly LocalText MailPage = "إعدادات البريد";
    public static readonly LocalText Event = "الحدث";
    public static readonly LocalText EditTexts = "تعديل النص";
    public static readonly LocalText OwnText = "نص معدّل";
    public static readonly LocalText Every = "كل إشعارات العملاء";
    public static readonly LocalText Save = "حفظ";
    public static readonly LocalText EditHelp = "كل سطر فقرة في الرسالة. اترك الحقل فارغًا ليعود النص الأصلي.";
    public static readonly LocalText Marks = "يمكنك كتابة هذه الرموز، وتحل محلها بيانات الطلب:";
    public static readonly LocalText MarkCustomer = "اسم العميل";
    public static readonly LocalText MarkOrder = "رقم الطلب";
    public static readonly LocalText MarkCompany = "اسم المنشأة";
    public static readonly LocalText MarkGoods = "المنتجات وكمياتها، كل منتج في سطر";
    public static readonly LocalText MarkTotal = "إجمالي الطلب شاملًا الضريبة";
    public static readonly LocalText MarkAmount = "المبلغ المردود";
    public static readonly LocalText InArabic = "الرسالة العربية";
    public static readonly LocalText InEnglish = "الرسالة الإنجليزية";
    public static readonly LocalText Subject = "العنوان";
    public static readonly LocalText Body = "النص";
    public static readonly LocalText Preview = "معاينة";
    public static readonly LocalText PreviewHelp = "ببيانات للمثال فقط.";
    public static readonly LocalText ShowPreview = "معاينة دون حفظ";
    public static readonly LocalText SampleCustomer = "نورة العتيبي";
    public static readonly LocalText SampleProduct = "كرسي مكتب";
    public static readonly LocalText SampleOther = "مصباح طاولة";
    public static readonly LocalText UnknownMark = "لا يعرف هذا الإشعار الرمز {0}. استخدم الرموز المذكورة فقط.";
    public static readonly LocalText TooLong = "العنوان حتى {0} حرفًا والنص حتى {1} حرف.";

    public static readonly LocalText Messages = "رسائل العميل";
    public static readonly LocalText MessagesOf = "رسائل عميل الطلب {0}";
    public static readonly LocalText BackToOrder = "الطلب {0}";
    public static readonly LocalText NoAddress = "ليس في الطلب بريد للعميل، فلا يصله شيء.";
    public static readonly LocalText NoMessages = "لم تُكتب رسالة إلى العميل بعد.";
    public static readonly LocalText AddressHelp = "الرسائل التي لم تُرسل بعد تذهب إلى البريد الجديد. إذا حذفت البريد تُلغى.";

    public static LocalText NameOfMark(string mark) => mark switch
    {
        CustomerNoticeKinds.Customer => MarkCustomer,
        CustomerNoticeKinds.Order => MarkOrder,
        CustomerNoticeKinds.Company => MarkCompany,
        CustomerNoticeKinds.Goods => MarkGoods,
        CustomerNoticeKinds.Total => MarkTotal,
        _ => MarkAmount,
    };
}
