namespace Lozema.Admin.Tasks;

[EnumKey("Tasks.FieldKind")]
public abstract class TaskFieldKind : StringEnum
{
    [DescriptionText("نص")]
    public const string Text = "text";
    [DescriptionText("رقم")]
    public const string Number = "number";
    [DescriptionText("تاريخ")]
    public const string Date = "date";
    [DescriptionText("اختيار من قائمة")]
    public const string Choice = "choice";
    [DescriptionText("شخص")]
    public const string Person = "person";
    [DescriptionText("نعم أو لا")]
    public const string YesNo = "yesno";
}

[NestedLocalTexts(Prefix = "Site.TaskFieldRules.")]
public static class TaskFieldTexts
{
    public static readonly LocalText NoSuchField = "الحقل غير موجود، أو لا يمكنك رؤيته.";
    public static readonly LocalText WrongKind = "قيمة الحقل \"{0}\" ليست من نوعه.";
    public static readonly LocalText KindStays = "نوع الحقل لا يتغير. أضف حقلًا جديدًا.";
    public static readonly LocalText FieldInUse = "للحقل \"{0}\" قيم في مهام، فلا يُحذف. أوقفه، وتبقى قيمه محفوظة.";
    public static readonly LocalText ChoiceInUse = "الاختيار \"{0}\" مستخدم في مهام، فلا يُحذف.";
    public static readonly LocalText ChoicesNeeded = "أضف اختيارًا واحدًا على الأقل، و{0} بحد أقصى، ولكل اختيار اسم مختلف.";
    public static readonly LocalText TooManyFields = "{0} حقلًا بحد أقصى.";
    public static readonly LocalText NoSuchCategory = "التصنيف غير موجود.";
    public static readonly LocalText Yes = "نعم";
    public static readonly LocalText No = "لا";
}

/// <summary>A field that a company or a project adds to its tasks. Its values are in <see cref="TaskFieldValues"/>.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("TaskFields")]
[DisplayText("حقول المهام"), InstanceName("حقل للمهام")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.View)]
public sealed class TaskFieldRow : Row<TaskFieldRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("رقم الحقل"), Identity, IdProperty]
    public int? FieldId { get => fields.FieldId[this]; set => fields.FieldId[this] = value; }

    [DisplayText("المشروع")]
    public int? ProjectId { get => fields.ProjectId[this]; set => fields.ProjectId[this] = value; }

    [DisplayText("النوع"), Size(10), NotNull]
    public string? Kind { get => fields.Kind[this]; set => fields.Kind[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(100), NotNull, NameProperty]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    [DisplayText("الاسم بالإنجليزية"), Size(100)]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    [DisplayText("الترتيب"), NotNull]
    public int? Position { get => fields.Position[this]; set => fields.Position[this] = value; }

    [DisplayText("مستخدم"), NotNull]
    public bool? IsActive { get => fields.IsActive[this]; set => fields.IsActive[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field FieldId = null!;
        public Int32Field ProjectId = null!;
        public StringField Kind = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
        public Int32Field Position = null!;
        public BooleanField IsActive = null!;
    }
}

/// <summary>Order across projects.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("TaskCategories")]
[DisplayText("تصنيفات المهام"), InstanceName("تصنيف مهام")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.Settings)]
public sealed class TaskCategoryRow : Row<TaskCategoryRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("رقم التصنيف"), Identity, IdProperty]
    public int? CategoryId { get => fields.CategoryId[this]; set => fields.CategoryId[this] = value; }

    [DisplayText("الاسم بالعربية"), Size(100), NotNull, NameProperty]
    public string? ArabicName { get => fields.ArabicName[this]; set => fields.ArabicName[this] = value; }

    [DisplayText("الاسم بالإنجليزية"), Size(100)]
    public string? EnglishName { get => fields.EnglishName[this]; set => fields.EnglishName[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field CategoryId = null!;
        public StringField ArabicName = null!;
        public StringField EnglishName = null!;
    }
}
