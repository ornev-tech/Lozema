import { formatNumber, place } from '@lozema/core';
import { Changes, type RowChange } from './changes.ts';
import { editorOf, type CellEdit } from './editors.ts';
import { focusCell, gridOf, isArabic, keepEditor, keepFocus, viewOf, type Item, type List } from './framework.ts';

export interface EditOptions {
  /** The columns that can be edited, by their field. */
  columns: Readonly<Record<string, CellEdit>>;
  /** A row that this person may not change. The server checks this again. */
  isLocked?: (item: Item) => boolean;
  /** Saves all changes at once. What it returns was refused and stays unsaved. An error with a message is shown, and everything stays. */
  onSave: (changes: RowChange[]) => Promise<readonly RowProblem[] | void>;
}
export interface RowProblem {
  id: unknown;
  /** The field, when one is to blame. */
  field?: string;
  message: string;
}
const words = {
  ar: { save: 'حفظ', undo: 'التراجع عن آخر تعديل', discard: 'تجاهل التعديلات', saving: 'جارٍ الحفظ', saved: 'حُفظت التعديلات', failed: 'لم تُحفظ التعديلات. حاول مرة أخرى.', count: 'خلايا معدّلة لم تُحفظ: #', none: 'بدون' },
  en: { save: 'Save', undo: 'Undo the last change', discard: 'Discard the changes', saving: 'Saving', saved: 'The changes were saved', failed: 'The changes were not saved. Try again.', count: 'Changed cells, not saved: #', none: 'None' },
};

/** Lets people edit cells in the list and save all changes at once. The list needs `enableCellNavigation: true` in its grid options. */
export function editCells(list: List, { columns, isLocked, onSave }: EditOptions): { changes: () => RowChange[]; save: () => Promise<void> } {
  const [grid, view] = [gridOf(list), viewOf(list)];
  if (grid.getOptions().enableCellNavigation !== true) throw new Error('editCells: the grid options need enableCellNavigation: true');
  const container = grid.getContainerNode();
  const language = isArabic(list.domNode) ? 'ar' : 'en';
  const w = words[language];
  const idName = view.getIdPropertyName();
  const idOf = (item: Item) => item[idName];
  const changes = new Changes();
  let problems: readonly RowProblem[] = [];
  let isSaving = false;

  /* The bar at the end of the page, as the forms have it. */
  const button = (text: string, look: string, run: () => void) => {
    const one = document.createElement('button');
    Object.assign(one, { type: 'button', className: `lz-btn ${look}`.trim(), textContent: text });
    one.addEventListener('click', () => {
      if (one.getAttribute('aria-disabled') !== 'true') run();
    });
    return one;
  };
  const saveButton = button(w.save, 'lz-btn-main', () => void save());
  const undoButton = button(w.undo, '', () => undo());
  const discardButton = button(w.discard, 'lz-btn-quiet', () => {
    grid.getEditorLock().cancelCurrentEdit();
    problems = [];
    changes.discard();
    refresh();
    say('');
    focusGrid();
  });
  const status = document.createElement('span');
  status.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('div');
  bar.className = 'lz-savebar';
  bar.append(saveButton, undoButton, discardButton, status);
  /* Always there, or a screen reader would miss the first change. */
  const live = document.createElement('output');
  live.className = 'lz-sr';
  list.domNode.append(live);
  const say = (text: string) => {
    status.textContent = text;
    live.textContent = text;
  };
  /* A button that goes away would take the focus along. */
  const focusGrid = () => {
    if (!document.activeElement || document.activeElement === document.body || bar.contains(document.activeElement)) focusCell(grid);
  };
  const columnOf = (field: string) => grid.getColumns().find(column => column.field === field);

  /* What is wrong with a cell stands right under it. */
  const tip = document.createElement('div');
  Object.assign(tip, { className: 'lz-pop lz-cell-problem', popover: 'manual', id: `lz-cell-problem-${Math.random().toString(36).slice(2)}` });
  tip.setAttribute('role', 'alert');
  list.domNode.append(tip);
  /* The grid tells of scrolling each time it measures itself as well, for example when its head gets its height. So what is wrong stays told, beside its cell,
     and goes only with its reason or while the cell is out of sight. */
  const followCell = () => {
    const cell = grid.getActiveCellNode()!;
    /* A cell whose row is gone has no list around it. */
    const [one, around] = [cell, cell?.closest('.slick-viewport')].map(part => part?.getBoundingClientRect());
    const isShown = Boolean(tip.textContent && one && around && one.bottom > around.top && one.top < around.bottom && one.right > around.left && one.left < around.right);
    if (tip.matches(':popover-open') !== isShown) tip.togglePopover(isShown);
    if (isShown) place(tip, cell);
  };
  const showTip = (text: string) => {
    tip.textContent = text;
    followCell();
  };
  const hideTip = () => showTip('');

  const mark = () => {
    const styles: Record<number, Record<string, string>> = {};
    const put = (id: unknown, field: string, name: string) => {
      const row = view.getRowById(id);
      const column = columnOf(field);
      if (row !== undefined && column) (styles[row] ??= {})[column.id] = name;
    };
    for (const { id, values } of changes.list()) for (const field of Object.keys(values)) put(id, field, 'lz-cell-changed');
    for (const { id, field } of problems) if (field && changes.has(id, field)) put(id, field, 'lz-cell-changed lz-cell-wrong');
    grid.setCellCssStyles('lz-changes', styles);
  };
  const refresh = () => {
    keepFocus(grid, () => {
      mark();
      grid.invalidate();
    });
    showBar();
  };
  const showBar = () => {
    const { count } = changes;
    undoButton.setAttribute('aria-disabled', String(!changes.canUndo || isSaving));
    discardButton.setAttribute('aria-disabled', String(isSaving));
    saveButton.setAttribute('aria-disabled', String(isSaving));
    if (count && !bar.isConnected) list.domNode.append(bar);
    if (!count && bar.isConnected) {
      focusGrid();
      bar.remove();
    }
    if (count) say(w.count.replace('#', formatNumber(count, { language })));
  };
  const undo = () => {
    const step = changes.undo(id => view.getItemById(id));
    refresh();
    if (!changes.count) say('');
    const row = step ? view.getRowById(step.id) : undefined;
    const cell = grid.getColumns().findIndex(column => column.field === step?.field);
    if (row !== undefined && cell >= 0) {
      grid.scrollRowIntoView(row);
      grid.setActiveCell(row, cell);
      focusCell(grid);
    }
  };
  const save = async () => {
    if (isSaving || !grid.getEditorLock().commitCurrentEdit() || !changes.count) return;
    const sent = changes.list();
    isSaving = true;
    showBar();
    say(w.saving);
    let message = '';
    try {
      problems = (await onSave(sent)) ?? [];
      const refused = new Set(problems.map(problem => problem.id));
      changes.saved(sent.filter(change => !refused.has(change.id)));
      message = problems[0]?.message ?? '';
    } catch (reason) {
      message = reason instanceof Error && reason.message ? reason.message : w.failed;
    }
    isSaving = false;
    refresh();
    if (message) say(message);
    else if (!changes.count) say(w.saved);
  };

  for (const [field, edit] of Object.entries(columns)) {
    const column = columnOf(field);
    if (column) column.editor = editorOf(edit, language, w.none);
  }
  grid.setOptions({
    editable: true,
    autoEdit: false,
    asyncEditorLoading: false,
    editCommandHandler: (item, column, command) => {
      changes.put(idOf(item), item, column.field, command.serializedValue);
      problems = problems.filter(problem => problem.id !== idOf(item) || problem.field !== column.field);
      refresh();
      /* The field that had the focus is gone. */
      if (document.activeElement === document.body) focusCell(grid);
    },
  });
  keepEditor(grid);
  grid.onBeforeEditCell.subscribe((event, { item, column }) => {
    hideTip();
    if (!item || !columns[column.field] || isSaving || isLocked?.(item)) event.preventDefault?.();
  });
  grid.onValidationError.subscribe((_, { cellNode, validationResults }) => {
    cellNode.querySelector('.lz-cell-input')?.setAttribute('aria-describedby', tip.id);
    showTip(validationResults.msg ?? '');
  });
  container.addEventListener('input', hideTip);
  grid.onScroll.subscribe(followCell);
  grid.onActiveCellChanged.subscribe(() => {
    hideTip();
    /* The reason why the server refused a value is read where the value stands. */
    const node = grid.getActiveCellNode();
    if (!node?.classList.contains('lz-cell-wrong')) return;
    const active = grid.getActiveCell();
    const item = active ? view.getItem(active.row) : undefined;
    const field = active ? grid.getColumns()[active.cell]?.field : undefined;
    const problem = item && problems.find(one => one.id === idOf(item) && one.field === field);
    if (problem) showTip(problem.message);
  });
  container.addEventListener('focusout', event => {
    if (!container.contains(event.relatedTarget as Node | null)) hideTip();
  });
  container.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideTip();
  }, true);

  view.onDataChanged.subscribe(() => {
    if (changes.apply(view.getItems(), idOf)) grid.invalidate();
    mark();
  });
  view.onRowsChanged.subscribe(mark);

  /* By the place of the keys: with Arabic letters they type other signs. */
  const onKey = (event: KeyboardEvent) => {
    if (!list.domNode?.isConnected) {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onLeave);
      return;
    }
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || document.querySelector('dialog[open], .modal.show')) return;
    const isEditing = grid.getEditorLock().isActive();
    if (event.code === 'KeyS' && (changes.count || isEditing)) {
      event.preventDefault();
      if (!event.repeat) void save();
    } else if (event.code === 'KeyZ' && !isEditing && changes.canUndo && !isSaving && container.contains(event.target as Node)) {
      event.preventDefault();
      undo();
    }
  };
  const onLeave = (event: BeforeUnloadEvent) => {
    if (list.domNode?.isConnected && (changes.count || (grid.getEditorLock().isActive() && container.querySelector('.lz-cell-input')))) event.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', onLeave);
  return { changes: () => changes.list(), save };
}
