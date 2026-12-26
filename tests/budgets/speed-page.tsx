/** @jsxImportSource react */
/* The page that speed.mjs measures: the parts that people open and type in most, with as much inside as a large company has. */
import { Combobox, DatePicker, Dialog, Field, LozemaProvider, MenuButton, MultiSelect, Select, Tabs, TextInput, type ComboItem } from '../../src/Lozema.React/index';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

const language = document.documentElement.lang === 'en' ? 'en' : 'ar';
const names = language === 'ar' ? ['شركة النور', 'مؤسسة الأمل', 'أحمد عبدالرحمن', 'متجر المدينة', 'دار الإبداع'] : ['Al Noor Company', 'Hope Foundation', 'Ahmed Abdelrahman', 'City Store', 'Creative House'];
const people: ComboItem[] = Array.from({ length: 2000 }, (_, at) => ({ value: String(at), text: `${names[at % names.length]} ${at}` }));
const statuses = names.map((text, at) => ({ value: String(at), text }));

function Page() {
  const [one, setOne] = useState<string | null>(null);
  const [many, setMany] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>('2026-12-23');
  const [isOpen, setOpen] = useState(false);
  const [tab, setTab] = useState('t0');
  const [name, setName] = useState('');
  return (
    <LozemaProvider language={language}>
      <h1>Speed</h1>
      <Field label="one"><Combobox items={people} value={one} onChange={setOne} /></Field>
      <Field label="many"><MultiSelect items={people} value={many} onChange={setMany} /></Field>
      <Field label="status"><Select items={statuses} value={status} onChange={setStatus} /></Field>
      <Field label="day"><DatePicker value={day} onChange={setDay} /></Field>
      <Field label="name"><TextInput value={name} onChange={setName} /></Field>
      <MenuButton label="menu" items={names.map(text => ({ text, onSelect: () => {} }))} />
      <button type="button" data-at="dialog" onClick={() => setOpen(true)}>dialog</button>
      <Tabs label="tabs" selected={tab} onSelect={setTab} items={names.map((label, at) => ({ id: `t${at}`, label, content: <p data-at={`tab${at}`}>{label}</p> }))} />
      <Dialog open={isOpen} onClose={() => setOpen(false)} title="dialog"><Field label="inside" hint={name}><TextInput value={name} onChange={setName} /></Field></Dialog>
    </LozemaProvider>
  );
}
createRoot(document.querySelector('main')!).render(<Page />);
