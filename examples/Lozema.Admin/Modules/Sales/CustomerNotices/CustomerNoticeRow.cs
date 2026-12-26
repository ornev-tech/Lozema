using Serenity.Extensions.Entities;

namespace Lozema.Admin.Sales;

/// <summary>Whether customers are told one kind of thing over one channel, and with which words. An empty text is the one that comes with the application.</summary>
[ConnectionKey("Default"), Module("Sales"), TableName("CustomerNotices")]
[DisplayText("إشعارات العملاء"), InstanceName("إشعار عملاء")]
[DataAuditLog, ReadPermission(Settings.SettingsPermissions.System), ModifyPermission(Settings.SettingsPermissions.System)]
public sealed class CustomerNoticeRow : LoggingRow<CustomerNoticeRow.RowFields>, IIdRow, INameRow
{
    public const int LongestSubject = 150, LongestText = 2000;

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? CustomerNoticeId { get => fields.CustomerNoticeId[this]; set => fields.CustomerNoticeId[this] = value; }

    [DisplayText("الحدث"), Size(30), NotNull, Updatable(false), NameProperty]
    public string? Kind { get => fields.Kind[this]; set => fields.Kind[this] = value; }

    [DisplayText("القناة"), Size(20), NotNull, Updatable(false)]
    public string? Channel { get => fields.Channel[this]; set => fields.Channel[this] = value; }

    [DisplayText("مفعّل"), NotNull]
    public bool? IsOn { get => fields.IsOn[this]; set => fields.IsOn[this] = value; }

    [DisplayText("العنوان بالعربية"), Size(LongestSubject)]
    public string? ArabicSubject { get => fields.ArabicSubject[this]; set => fields.ArabicSubject[this] = value; }

    [DisplayText("النص بالعربية"), Size(LongestText)]
    public string? ArabicText { get => fields.ArabicText[this]; set => fields.ArabicText[this] = value; }

    [DisplayText("العنوان بالإنجليزية"), Size(LongestSubject)]
    public string? EnglishSubject { get => fields.EnglishSubject[this]; set => fields.EnglishSubject[this] = value; }

    [DisplayText("النص بالإنجليزية"), Size(LongestText)]
    public string? EnglishText { get => fields.EnglishText[this]; set => fields.EnglishText[this] = value; }

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field CustomerNoticeId = null!;
        public StringField Kind = null!;
        public StringField Channel = null!;
        public BooleanField IsOn = null!;
        public StringField ArabicSubject = null!;
        public StringField ArabicText = null!;
        public StringField EnglishSubject = null!;
        public StringField EnglishText = null!;
    }
}
