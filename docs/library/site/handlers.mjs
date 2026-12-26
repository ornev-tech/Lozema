/* Examples for the tables of properties and events: what stands in the code of the page first, else a handler that follows the type. */

const LONGEST = 90;

/* Handlers that have to return something and stand in no example as an arrow function. `call` asks the server of the application. */
const inKilograms = 'format={value => `${value} kg`}';
const own = {
  'MultiSelect.load': 'load={(query, signal) => call(`/customers?q=${query}`, { signal })}',
  'Wizard.onNext': 'onNext={index => index > 0 || name !== \'\'}',
  'ValueChange.format': 'format={value => statusNames[String(value)] ?? String(value)}',
  'InlineEdit.check': 'check={value => (value.trim() ? null : \'Enter a name\')}',
  'CommentThread.onAdd': 'onAdd={comment => call(\'/comments\', { body: JSON.stringify(comment) })}',
  'CommentThread.onEdit': 'onEdit={(id, change) => call(`/comments/${id}`, { body: JSON.stringify(change) })}',
  'ImageManager.onMove': 'onMove={ids => call(\'/images/order\', { body: JSON.stringify(ids) })}',
  'ImportDialog.onRead': 'onRead={(file, { signal }) => call(\'/import/read\', { body: file, signal })}',
  'ImportDialog.onRun': 'onRun={request => call(\'/import/run\', { body: JSON.stringify(request) })}',
  'RecordPicker.onLoad': 'onLoad={({ search, skip, take, signal }) => call(`/products?q=${search}&skip=${skip}&take=${take}`, { signal })}',
  'PivotTable.format': 'format={(value, measure) => (measure ? `${value} SAR` : String(value))}',
  ...Object.fromEntries(['LineChart', 'ColumnChart', 'BarChart', 'Meter', 'RankedList', 'DonutChart', 'ShareBar', 'GaugeChart', 'FunnelChart'].map(name => [`${name}.format`, inKilograms])),
};
/** What the handlers above use, for the test that compiles them. */
export const surroundings = 'declare const call: (address: string, options: { body?: BodyInit; signal?: AbortSignal }) => Promise<any>;\ndeclare const name: string;\ndeclare const statusNames: Record<string, string>;\n';

/** The shortest way in which the property is written in the examples. A name of the state of an example, as in `onChange={setValue}`, says less than a value. */
export const exampleOf = (component, prop, written) => {
  const found = written.filter(one => one.name === prop.name && one.text.length <= LONGEST).map(one => one.text);
  if (prop.kind !== 'event') {
    const [shortest] = found.toSorted((a, b) => Number(/=\{\w+\}$/.test(a)) - Number(/=\{\w+\}$/.test(b)) || a.length - b.length);
    if (shortest) return shortest;
    if (prop.kind === 'boolean') return prop.initial === 'true' ? `${prop.name}={false}` : prop.name;
    if (prop.kind !== 'choice') return undefined;
    const value = prop.values.find(one => `'${one}'` !== prop.initial && String(one) !== prop.initial);
    return typeof value === 'string' ? `${prop.name}="${value}"` : `${prop.name}={${value}}`;
  }
  const [handler] = found.filter(text => text.includes('=>') && !text.endsWith('() => {}}') && !/\bset[A-Z]/.test(text)).toSorted((a, b) => a.length - b.length);
  return handler ?? own[`${component}.${prop.name}`] ?? handlerOf(prop) ?? found[0];
};

/** Only for a handler that returns nothing: what another one has to return is not known here. */
const handlerOf = ({ name, gives = [], returns }) => {
  if (!/^(void|unknown)$/.test(returns ?? '')) return undefined;
  const names = gives.map(one => one.name).join(', ');
  return `${name}={${gives.length === 1 ? names : `(${names})`} => console.log(${names || `'${name}'`})}`;
};

/* The property that holds what an event changes. */
const pairs = {
  onChange: ['value', 'checked', 'pressed', 'selected', 'files', 'values', 'hidden', 'color', 'filter'], onClose: ['open', 'dirty'], onOpen: ['open', 'images'], onOpenChange: ['open'], onPin: ['pinned'], onMore: ['loadingMore', 'items', 'entries'],
  onViewChange: ['view'], onDateChange: ['date'], onPeriod: ['events', 'busy'], onSelect: ['selected', 'current'], onSave: ['saving', 'dirty'], onSearch: ['search'], onClear: ['active', 'count'], onSubmit: ['open'], onConfirm: ['open'], onCancel: ['open'],
  onToggle: ['hidden', 'items'], onStep: ['step', 'current'], onNext: ['steps'], onRemove: ['items', 'files', 'images'], onMove: ['images'], onAdd: ['images', 'comments'], onPreview: ['files'], onEdit: ['comments'], onComplete: ['length', 'value'], onDiscard: ['dirty'], onDelete: ['title'],
  onStay: ['endsAt'], onLeave: ['endsAt'], onReset: ['defaultText'], onLoad: ['nodes', 'columns'], onChoose: ['open'], onRead: ['open'], onRun: ['fields'], onCreate: ['views'], onRename: ['views'], onFirst: ['first'],
};
export const relatedOf = (prop, all) => (pairs[prop.name] ?? []).filter(name => all.some(one => one.name === name));
