import { editCells, loadWhileScrolling, type EditOptions, type RowProblem } from '@lozema/bridge/rows';
import { EntityGrid, SelectEditor, serviceCall, type ListRequest, type ListResponse, type QuickFilter, type RetrieveResponse, type ServiceError, type ServiceResponse, type ToolButton, type Widget } from '@serenity-is/corelib';
import type { Column } from '@serenity-is/sleekgrid';
import { TextDialog } from './TextDialog.ts';
import { isolated, LANGUAGES, say, type TextItem } from './texts.ts';

interface TextListRequest extends ListRequest {
  Missing?: string | undefined;
  Saved?: boolean;
}

interface TextListResponse extends ListResponse<TextItem> {
  AllTexts: number;
  MissingArabic: number;
  MissingEnglish: number;
}

/** Every text of the interface in both languages, with what is missing and how far each language is. */
export class TextGrid extends EntityGrid<TextItem> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Texts.TextGrid');

  protected override getColumnsKey() { return 'Texts.Text'; }
  protected override getDialogType() { return TextDialog; }
  protected override getIdProperty() { return 'Key'; }
  protected override getLocalTextPrefix() { return 'Texts.SavedText'; }
  protected override getService() { return 'Texts/Text'; }

  protected override getInitialTitle() { return say('Title'); }

  /** All texts are one long list, and a text is written in its cell. The dialog of the key shows a long one whole. */
  protected override usePager() { return false; }
  protected override getSlickOptions() { return { ...super.getSlickOptions(), enableCellNavigation: true }; }

  /** Texts are written in the code. The application adds them, not a person. */
  protected override getButtons(): ToolButton[] {
    return super.getButtons().filter(button => button.action !== 'add');
  }

  protected override getQuickFilters(): QuickFilter<Widget<any>, any>[] {
    return [{
      field: 'Show',
      type: SelectEditor,
      title: say('Show'),
      options: { emptyOptionText: say('ShowAll'), items: [['any', say('MissingAny')], ['ar', say('MissingArabic')], ['en', say('MissingEnglish')], ['saved', say('SavedOnly')]] },
      handler: args => {
        const request = args.request as TextListRequest;
        request.Saved = args.value === 'saved';
        request.Missing = args.active && args.value !== 'saved' ? args.value : undefined;
        args.handled = true;
      },
    }];
  }

  protected override getColumns(): Column<TextItem>[] {
    const columns = super.getColumns();
    const key = columns.find(c => c.field === 'Key');
    if (key) key.format = this.itemLink(undefined, undefined, ({ item }) => isolated(item?.Key ?? ''));
    for (const { field, lang } of LANGUAGES) {
      const column = columns.find(c => c.field === field);
      if (!column) continue;
      column.format = ({ item }) => item?.[field] == null ? muted(say('NoText')) : isolated(item[field], lang);
      column.toolTip = say('EditHint');
    }
    const state = columns.find(c => c.field === 'State');
    if (state) {
      state.format = ({ item }) => {
        if (item?.Arabic == null || item.English == null) return say(item?.MissingSince ? 'MissingShown' : 'Missing');
        return item.ArabicSaved || item.EnglishSaved ? say('Changed') : '';
      };
    }
    return columns;
  }

  /** The title of the page on a phone. On a wide screen the header has it. */
  protected override afterInit() {
    super.afterInit();
    const title = this.domNode.querySelector('.title-text');
    title?.setAttribute('role', 'heading');
    title?.setAttribute('aria-level', '1');
    title?.classList.add('lz-in-content');
    /* Its line is there from the start, or the whole table moves down when the numbers arrive. */
    this.setSubtitle('\u00A0');
    loadWhileScrolling(this);
    const text = { kind: 'text', maxLength: 2000 } as const;
    editCells(this, {
      columns: { Arabic: text, English: text },
      /* One line would lose the line breaks of such a text. It is changed in the dialog. */
      isLocked: item => LANGUAGES.some(({ field }) => (item as TextItem)[field]?.includes('\n')),
      onSave: changes => this.saveCells(changes),
    });
  }

  /** Each text is saved on its own, so one that the server refuses does not hold up the others. */
  private async saveCells(changes: Parameters<EditOptions['onSave']>[0]): Promise<RowProblem[]> {
    const problems: RowProblem[] = [];
    for (const { id, item, values } of changes) {
      /* An empty text is sent as such: the server then goes back to the one that comes with the application. */
      const Entity = Object.fromEntries(Object.entries(values).map(([field, text]) => [field, text ?? '']));
      const { refusal } = await this.ask('Update', { EntityId: id, Entity });
      if (refusal) problems.push({ id, message: refusal.Message ?? '', ...(refusal.Arguments ? { field: refusal.Arguments } : {}) });
      else Object.assign(item, await this.read(id));
    }
    await this.showProgress();
    return problems;
  }

  /** What the server refused comes back with its reason. Without an answer from the server this fails. */
  private async ask<Response extends ServiceResponse>(action: string, request: object): Promise<{ answer?: Response; refusal?: ServiceError }> {
    let refusal: ServiceError | undefined;
    try {
      return { answer: await serviceCall<Response>({ service: `Texts/Text/${action}`, request, errorMode: 'none', onError: response => { refusal = response?.Error; return true; } }) };
    } catch (error) {
      if (!refusal?.Message) throw error;
      return { refusal };
    }
  }

  /** One text as it is now. A language without a text is there as null, so that it covers an older one. */
  private async read(id: unknown): Promise<TextItem> {
    const { answer } = await this.ask<RetrieveResponse<TextItem>>('Retrieve', { EntityId: id });
    return { Arabic: null, English: null, ArabicSaved: false, EnglishSaved: false, MissingSince: null, ...answer?.Entity } as TextItem;
  }

  private async showProgress() {
    const { answer } = await this.ask<TextListResponse>('List', { Take: 1 });
    if (answer) this.tellProgress(answer);
  }

  private opened: unknown;
  protected override editItem(entityOrId: any) {
    this.opened = entityOrId;
    super.editItem(entityOrId);
  }

  /** After the dialog only its row is read again. The whole list would begin at its start. */
  protected override async subDialogDataChange() {
    const { opened } = this;
    const news = await this.read(opened);
    this.view.setItems(this.view.getItems().map(item => (item.Key === opened ? news : item)));
    await this.showProgress();
  }

  protected override onViewProcessData(response: ListResponse<TextItem>) {
    this.tellProgress(response as TextListResponse);
    return super.onViewProcessData(response);
  }

  private tellProgress({ AllTexts: all, MissingArabic: arabic, MissingEnglish: english }: TextListResponse) {
    this.setSubtitle(`${say('ProgressArabic', all - arabic, all)} · ${say('ProgressEnglish', all - english, all)}`);
  }
}

function muted(text: string) {
  const element = document.createElement('span');
  element.className = 'text-muted';
  element.textContent = text;
  return element;
}
