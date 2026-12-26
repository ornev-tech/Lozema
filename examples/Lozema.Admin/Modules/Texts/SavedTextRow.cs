using Serenity.Extensions.Entities;

namespace Lozema.Admin.Texts;

/// <summary>A text that a person wrote in place of the one that comes with the application.</summary>
[ConnectionKey("Default"), Module("Texts"), TableName("SavedTexts")]
[DisplayText("نصوص الواجهة"), InstanceName("نص")]
[DataAuditLog, ReadPermission(TextPermissions.Translate), ModifyPermission(TextPermissions.Translate)]
public sealed class SavedTextRow : LoggingRow<SavedTextRow.RowFields>, IIdRow, INameRow
{
    public const int LongestText = 2000;

    [DisplayText("الرقم"), Identity, IdProperty]
    public int? SavedTextId { get => fields.SavedTextId[this]; set => fields.SavedTextId[this] = value; }

    [DisplayText("اللغة"), Size(10), NotNull, Updatable(false)]
    public string? LanguageId { get => fields.LanguageId[this]; set => fields.LanguageId[this] = value; }

    [DisplayText("مفتاح النص"), Size(200), NotNull, NameProperty, Updatable(false)]
    public string? TextKey { get => fields.TextKey[this]; set => fields.TextKey[this] = value; }

    [DisplayText("النص"), Size(LongestText), NotNull]
    public string? Text { get => fields.Text[this]; set => fields.Text[this] = value; }

    public sealed class RowFields : LoggingRowFields
    {
        public Int32Field SavedTextId = null!;
        public StringField LanguageId = null!;
        public StringField TextKey = null!;
        public StringField Text = null!;
    }
}

public interface ISavedTextSaveHandler : ISaveHandlerAsync<SavedTextRow>;

public sealed class SavedTextSaveHandler(IRequestContext context) : SaveRequestHandlerAsync<SavedTextRow>(context), ISavedTextSaveHandler;

public interface ISavedTextDeleteHandler : IDeleteHandlerAsync<SavedTextRow>;

public sealed class SavedTextDeleteHandler(IRequestContext context) : DeleteRequestHandlerAsync<SavedTextRow>(context), ISavedTextDeleteHandler;
