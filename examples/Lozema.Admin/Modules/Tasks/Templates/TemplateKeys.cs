namespace Lozema.Admin.Tasks;

/// <summary>Whoever adds tasks keeps templates for themselves. Those for everybody need this right.</summary>
[NestedPermissionKeys, DisplayText("إدارة المهام")]
public static class TemplatePermissions
{
    [DescriptionText("إدارة القوالب المشتركة للمهام والمشاريع"), ImplicitPermission(TaskPermissions.View)]
    public const string Share = "Tasks:Templates";
}

[EnumKey("Tasks.TemplateKind")]
public abstract class TemplateKind : StringEnum
{
    [DescriptionText("مهمة")]
    public const string Task = "task";
    [DescriptionText("مشروع")]
    public const string Project = "project";
}

[NestedLocalTexts(Prefix = "Site.TemplateRules.")]
public static class TemplateTexts
{
    public static readonly LocalText NoSuchTemplate = "القالب غير موجود، أو لا يمكنك رؤيته.";
    public static readonly LocalText TemplateStaysOwn = "أُخذ هذا القالب من مهام لا يحق لك إظهارها لغيرك، فيبقى لك وحدك.";
    public static readonly LocalText WrongContent = "محتوى القالب غير صالح: {0}";
    public static readonly LocalText EmptyTemplate = "أضف مهمة واحدة على الأقل.";
}

/// <summary>Only what describes it. <see cref="TemplateDesk"/> reads and writes the content.</summary>
[ConnectionKey("Default"), Module("Tasks"), TableName("TaskTemplates")]
[DisplayText("قوالب المهام"), InstanceName("قالب مهام")]
[DataAuditLog, ReadPermission(TaskPermissions.View), ModifyPermission(TaskPermissions.Create)]
public sealed class TaskTemplateRow : Row<TaskTemplateRow.RowFields>, IIdRow, INameRow
{
    [DisplayText("رقم القالب"), Identity, IdProperty]
    public int? TemplateId { get => fields.TemplateId[this]; set => fields.TemplateId[this] = value; }

    [DisplayText("النوع"), Size(10), NotNull]
    public string? Kind { get => fields.Kind[this]; set => fields.Kind[this] = value; }

    [DisplayText("اسم القالب"), Size(100), NotNull, NameProperty]
    public string? Name { get => fields.Name[this]; set => fields.Name[this] = value; }

    [DisplayText("ملاحظة"), Size(300)]
    public string? Note { get => fields.Note[this]; set => fields.Note[this] = value; }

    [DisplayText("مشترك"), NotNull]
    public bool? IsShared { get => fields.IsShared[this]; set => fields.IsShared[this] = value; }

    public sealed class RowFields : RowFieldsBase
    {
        public Int32Field TemplateId = null!;
        public StringField Kind = null!;
        public StringField Name = null!;
        public StringField Note = null!;
        public BooleanField IsShared = null!;
    }
}
