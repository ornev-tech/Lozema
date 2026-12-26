/* A list with search, sorting and pages, and a form, from the components of the application. The folder kit is not in this module: the application answers
   in its place, so nothing has to be built and nothing travels twice. The guide shows the same with TypeScript and JSX. */
import { formatDate } from './kit/@lozema/core.js';
import { RecordGrid } from './kit/@lozema/bridge/record-grid.js';
import { Button, Callout, Checkbox, Field, FilterBar, LozemaProvider, showToast, TextArea, TextInput, Toasts, useReader } from './kit/@lozema/react.js';
import { Pager } from './kit/@lozema/react/simple-table.js';
import { createRoot } from './kit/react-dom/client.js';
import { createElement as h, useEffect, useState } from './kit/react.js';

const FIRST = { search: '', sort: { column: 'created', isDown: true }, page: 1, pageSize: 25 };

function List({ call, texts, asked, onAsk, onOpen }) {
  const reader = useReader();
  const [found, setFound] = useState({ rows: [], total: 0 });
  const [state, setState] = useState('busy');
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let isOld = false;
    setState('busy');
    call('find', { search: asked.search, sort: asked.sort.column, isDown: asked.sort.isDown, page: asked.page, pageSize: asked.pageSize }).then(
      answer => { if (!isOld) { setFound(answer); setState('ready'); } },
      problem => { if (!isOld) setState(problem.message); },
    );
    /* An answer that comes after a newer question is not shown. */
    return () => { isOld = true; };
  }, [asked, tries, call]);

  const isBusy = state === 'busy';
  return h('div', { className: 'example-announcements-all' },
    h(FilterBar, {
      search: asked.search, count: 0, placeholder: texts['search.hint'],
      onSearch: search => onAsk({ ...asked, search, page: 1 }), onClear: () => onAsk({ ...asked, search: '', page: 1 }),
      tools: h(Button, { variant: 'main', icon: 'plus', onClick: () => onOpen({}) }, texts.add),
    }),
    h(RecordGrid, {
      label: texts.title, rows: found.rows, busy: isBusy, error: isBusy || state === 'ready' ? undefined : state, onRetry: () => setTries(tries + 1),
      sort: asked.sort, onSort: sort => onAsk({ ...asked, sort, page: 1 }), onOpen,
      columns: [
        { id: 'title', title: texts['field.title'], cell: row => row.title, sortable: true, width: 320, minWidth: 160 },
        { id: 'pinned', title: texts['field.pinned'], cell: row => (row.isPinned ? texts.pinned : ''), width: 120 },
        { id: 'writer', title: texts['field.writer'], cell: row => row.createdBy, sortable: true, width: 160 },
        { id: 'created', title: texts['field.created'], cell: row => formatDate(row.createdOn, reader), sortable: true, width: 140, minWidth: 120 },
      ],
    }),
    h(Pager, { page: asked.page, pageSize: asked.pageSize, total: found.total, sizes: [10, 25, 50], busy: isBusy, onChange: next => onAsk({ ...asked, ...next }) }));
}

function Editor({ call, texts, one, onDone, onClose }) {
  const [form, setForm] = useState({ title: one.title ?? '', text: one.text ?? '', pinned: one.isPinned ?? false });
  const [problem, setProblem] = useState(null);
  const [isSaving, setSaving] = useState(false);
  const change = part => setForm({ ...form, ...part });
  /* The server checks every value again and names the field that is wrong. */
  const errorOf = field => (problem?.field === field ? problem.message : undefined);
  const save = async event => {
    event.preventDefault();
    if (isSaving) return;
    setSaving(true);
    try {
      await call('save', { ...form, id: one.id ? String(one.id) : null });
      onDone();
    } catch (error) {
      setProblem(error);
      setSaving(false);
    }
  };
  return h('form', { className: 'host-card host-fields', noValidate: true, onSubmit: save, 'aria-label': one.id ? texts.edit : texts.add },
    problem && !problem.field ? h(Callout, { tone: 'danger', title: problem.message, announce: true }) : null,
    h(Field, { label: texts['field.title'], required: true, error: errorOf('title') }, h(TextInput, { value: form.title, maxLength: 120, autoFocus: true, onChange: title => change({ title }) })),
    h(Field, { label: texts['field.text'], required: true, error: errorOf('text') }, h(TextArea, { value: form.text, rows: 6, maxLength: 2000, onChange: text => change({ text }) })),
    h(Checkbox, { label: texts['field.pinned'], checked: form.pinned, onChange: pinned => change({ pinned }) }),
    h('div', { className: 'host-actions' },
      h(Button, { type: 'submit', variant: 'main', 'aria-disabled': isSaving || undefined }, texts.save),
      h(Button, { onClick: onClose }, texts.cancel)));
}

function All(props) {
  const [asked, setAsked] = useState(FIRST);
  const [one, setOne] = useState(null);
  /* The form takes the place of the list. A dialog would be cut off in the frame of a closed module, which is only as high as its content. */
  return one
    ? h(Editor, { ...props, one, onClose: () => setOne(null), onDone: () => { setOne(null); showToast(props.texts.saved); } })
    : h(List, { ...props, asked, onAsk: setAsked, onOpen: setOne });
}

export default ({ root, call, language, digits }) => {
  const place = root.querySelector('[data-texts]');
  createRoot(place).render(h(LozemaProvider, { language, digits }, h(All, { call, texts: JSON.parse(place.dataset.texts) }), h(Toasts)));
};
