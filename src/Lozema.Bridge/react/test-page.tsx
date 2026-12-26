/** @jsxImportSource react */
import { connectReact, type FrameworkEditor, type WidgetClass } from './index.ts';
import { LozemaProvider, Field, TextInput } from '@lozema/react';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

/* React with the widgets of the framework inside, and the framework with React inside. tests/browser/react-bridge.test.ts opens it; no package holds it. */
type Loose = WidgetClass<any, Record<string, unknown>>;
const S = (window as unknown as { Serenity: Record<string, any> }).Serenity; // dependency-note
const { WidgetView, EditorView, mountReact } = connectReact({ Fluent: S['Fluent'] });

const Decimal = S['DecimalEditor'] as WidgetClass<FrameworkEditor<number | null>, { maxValue?: string }>;
const DateField = S['DateEditor'] as WidgetClass<FrameworkEditor<string>, object>;
class Status extends S['ComboboxEditor'] { constructor(props: object) { super(props); (this as any).items = [{ id: '1', text: 'New' }, { id: '2', text: 'Shipped' }]; } }

let alive = 0;
class Orders extends S['EntityGrid'] {
  constructor(props: object) { super(props); alive++; }
  getIdProperty() { return 'id'; }
  getService() { return 'Demo/Order'; }
  createColumns() { return [{ field: 'code', name: 'Order', width: 200 }]; }
  populateWhenVisible() { return false; }
  initialPopulate() {}
  destroy() { alive--; super['destroy'](); }
}

function App() {
  const [price, setPrice] = useState<number | null>(1250.5);
  const [status, setStatus] = useState('1');
  const [day, setDay] = useState('2026-12-22');
  const [rows, setRows] = useState([1, 2, 3]);
  const [chosen, setChosen] = useState('');
  const [grid, setGrid] = useState<any>(null);
  const [shown, setShown] = useState(true);
  useEffect(() => { grid?.view.setItems(rows.map(id => ({ id, code: `LZ-${id}` })), true); }, [grid, rows]);
  useEffect(() => {
    if (!grid) return;
    const click = (_: unknown, { row }: { row: number }) => setChosen(grid.view.getItem(row).code);
    grid.slickGrid.onClick.subscribe(click);
    return () => grid?.slickGrid?.onClick.unsubscribe(click);
  }, [grid]);
  const dialog = () => {
    const box = new S['Dialog']({ title: 'React inside', fade: false, element: (body: HTMLElement) => { mountReact(body, <Note />); }, buttons: [{ text: 'Close', click: () => {} }] });
    Object.assign(window, { box });
  };
  return (
    <>
      <button onClick={() => { setPrice(99); setStatus('2'); }}>set</button>
      <button onClick={() => setRows([7, 8])}>rows</button>
      <button onClick={() => setShown(!shown)}>toggle</button>
      <button onClick={dialog}>dialog</button>
      <output>{JSON.stringify({ price, status, day, chosen })}</output>
      {shown ? (
        <>
          <Field label="Price" hint="Without tax" required error={price !== null && price > 5000 ? 'Too high' : undefined}><EditorView type={Decimal} options={{ maxValue: '99999.99' }} value={price} onChange={setPrice} /></Field>
          <Field label="Status"><EditorView type={Status as unknown as WidgetClass<FrameworkEditor<string>, object>} value={status} onChange={setStatus} /></Field>
          <Field label="Day"><EditorView type={DateField} value={day} onChange={setDay} /></Field>
          <WidgetView type={Orders as unknown as Loose} className="x-orders" onReady={setGrid} />
        </>
      ) : null}
    </>
  );
}

function Note() {
  const [text, setText] = useState('');
  useEffect(() => { document.body.dataset['note'] = 'here'; return () => { document.body.dataset['note'] = 'gone'; }; }, []);
  return <Field label="Note"><TextInput value={text} onChange={setText} /></Field>;
}

Object.assign(window, { alive: () => alive });
createRoot(document.querySelector('[data-at="fields"]')!).render(<StrictMode><LozemaProvider language="ar"><App /></LozemaProvider></StrictMode>);
