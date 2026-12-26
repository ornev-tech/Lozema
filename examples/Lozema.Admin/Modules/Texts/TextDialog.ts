import { EntityDialog, type SaveInitiator, type SaveResponse, type ServiceOptions, type ToolButton } from '@serenity-is/corelib';
import { LANGUAGES, say, type TextItem } from './texts.ts';

/** Changes one text. Only the languages that were changed are sent, so two people can work on one text. */
export class TextDialog extends EntityDialog<TextItem> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Texts.TextDialog');

  protected override getFormKey() { return 'Texts.Text'; }
  protected override getIdProperty() { return 'Key'; }
  protected override getLocalTextPrefix() { return 'Texts.SavedText'; }
  protected override getNameProperty() { return 'Key'; }
  protected override getService() { return 'Texts/Text'; }

  /** A text is emptied and never deleted. */
  protected override getToolbarButtons(): ToolButton[] {
    return super.getToolbarButtons().filter(button => button.action !== 'delete');
  }

  protected override afterLoadEntity() {
    super.afterLoadEntity();
    for (const { field, shipped, lang, dir } of LANGUAGES) {
      const input = this.input(field);
      if (!input) continue;
      input.lang = lang;
      input.dir = dir;
      const caption = input.closest('.field')?.querySelector<HTMLElement>('.caption');
      const text = this.entity[shipped];
      /* The bridge shows the title of a caption as the hint below its field. */
      if (caption) caption.title = text == null ? say('MissingHint') : say('ShippedHint', text);
    }
  }

  /** Writing starts in the language that has no text, and otherwise in Arabic. The key cannot be changed. */
  protected override onDialogOpen() {
    super.onDialogOpen();
    this.input((LANGUAGES.find(({ field }) => this.entity[field] == null) ?? LANGUAGES[0]).field)?.focus();
  }

  protected override getSaveEntity() {
    const entity = super.getSaveEntity();
    for (const { field } of LANGUAGES) {
      const text = entity[field] ?? '';
      if (text === (this.entity[field] ?? '')) delete entity[field];
      else entity[field] = text;
    }
    return entity;
  }

  /** The server checks the placeholders. Its answer stands below the field it is about. */
  protected override getSaveOptions(callback: (response: SaveResponse) => void, initiator?: SaveInitiator): ServiceOptions<SaveResponse> {
    const options = super.getSaveOptions(callback, initiator);
    options.onError = response => {
      const input = this.input(response.Error?.Arguments ?? '');
      if (!input || !this.validator || !response.Error?.Message) return false;
      this.validator.showErrors({ [input.name]: response.Error.Message });
      input.focus();
      return true;
    };
    return options;
  }

  private input(field: string) {
    return field ? this.element.findFirst<HTMLTextAreaElement>(`textarea[name="${field}"]`).getNode() : null;
  }
}
