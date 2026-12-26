/** @jsxImportSource react */
import { search } from '@lozema/core';
import { Button, Toasts } from '@lozema/react';
import { RecordPicker, type FilterField } from '@lozema/react/record-picker';
import { useRef, useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const first = [['سارة', 'Sara'], ['خالد', 'Khaled'], ['منى', 'Mona'], ['عمر', 'Omar'], ['ليلى', 'Layla'], ['يوسف', 'Yousef'], ['هدى', 'Huda']] as const;
const last = [['الأحمد', 'Alahmad'], ['العلي', 'Alali'], ['الحربي', 'Alharbi'], ['منصور', 'Mansour'], ['الشامي', 'Alshami']] as const;

/* Stands for the server: 35 people. */
interface Person { id: string; name: string; other: string; email: string; orders: number }
const email = (person: Person) => <bdi>{person.email}</bdi>;
const orders = (person: Person) => <bdi className="lz-num">{person.orders}</bdi>;
function People({ t, isOpenFirst, multiple = true }: { t: Words; isOpenFirst?: boolean; multiple?: boolean }) {
  const [isOpen, setOpen] = useState(isOpenFirst ?? false);
  const [chosen, setChosen] = useState('');
  const [failures, setFailures] = useState(0);
  const people: Person[] = Array.from({ length: 35 }, (_, i) => ({ id: String(i + 1), name: `${t(first[i % 7]![0], first[i % 7]![1])} ${t(last[i % 5]![0], last[i % 5]![1])}`, other: `${first[i % 7]![1]} ${last[i % 5]![1]}`, email: `user${i + 1}@example.com`, orders: (i * 37) % 90 }));
  const title = multiple ? t('اختيار أشخاص للدور', 'Choose people for the role') : t('اختيار المسؤول', 'Choose the owner');
  return (
    <>
      <h1>{t('الأدوار', 'Roles')}</h1>
      <Button icon="plus" onClick={() => setOpen(true)}>{title}</Button>
      <RecordPicker
        open={isOpen}
        title={title}
        multiple={multiple}
        placeholder={t('الاسم أو البريد', 'Name or email')}
        columns={[
          { id: 'name', title: t('الاسم', 'Name'), show: person => person.name },
          { id: 'email', title: t('البريد', 'Email'), show: email },
          { id: 'orders', title: t('الطلبات', 'Orders'), atEnd: true, show: orders },
        ]}
        onLoad={async ({ search: text, skip, take }) => {
          await wait(30);
          if (text === 'offline' && !failures) {
            setFailures(1);
            throw new Error('offline');
          }
          const found = text && text !== 'offline' ? search(people.map(person => ({ person, title: person.name, other: person.other, detail: person.email })), text).map(one => one.person) : people;
          return { records: found.slice(skip, skip + take), total: found.length };
        }}
        keyOf={person => person.id}
        nameOf={person => person.name}
        blocked={person => (person.id === '2' ? t('في هذا الدور من قبل', 'Already in this role') : undefined)}
        chosen={isOpenFirst ? people.slice(2, 4) : undefined}
        onChoose={list => {
          setChosen(list.map(person => person.id).join(' '));
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
      <output data-chosen={chosen} />
      <Toasts />
    </>
  );
}
export const recordPicker: Example = t => <People t={t} />;
export const recordPickerOne: Example = t => <People t={t} multiple={false} />;
export const recordPickerOpen: Example = t => <People t={t} isOpenFirst />;

/* Stands for a server with 6,000 products, each with a code. Product 7 may not be seen, and product 3 is chosen already. */
interface Product { id: number; code: string; name: string; price: number }
const code = (product: Product) => <bdi className="lz-num">{product.code}</bdi>;
const price = (product: Product) => <bdi className="lz-num">{product.price}</bdi>;
const productAt = (id: number, t: Words): Product => ({ id, code: String(id).padStart(6, '0'), name: `${t('منتج', 'Product')} ${id}`, price: (id * 37) % 900 });
function Products({ t }: { t: Words }) {
  const [isOpen, setOpen] = useState(false);
  const [asked, setAsked] = useState<string[]>([]);
  const requests = useRef(0);
  const [answer, setAnswer] = useState('');
  const fields: FilterField[] = [{ name: 'Name', text: t('الاسم', 'Name'), type: 'text' }, { name: 'Price', text: t('السعر', 'Price'), type: 'number' }];
  const all = Array.from({ length: 6000 }, (_, at) => productAt(at + 1, t));
  return (
    <>
      <h1>{t('خصم', 'Discount')}</h1>
      <Button icon="plus" onClick={() => setOpen(true)}>{t('اختيار منتجات', 'Choose products')}</Button>
      <RecordPicker<Product>
        open={isOpen} title={t('اختيار منتجات', 'Choose products')}
        columns={[{ id: 'code', title: t('الرمز', 'Code'), show: code }, { id: 'name', title: t('الاسم', 'Name'), show: product => product.name }, { id: 'price', title: t('السعر', 'Price'), atEnd: true, show: price }]}
        keyOf={product => String(product.id)} nameOf={product => product.name}
        blocked={product => (product.id === 5 ? t('في الخصم من قبل', 'Already in the discount') : undefined)}
        chosen={[productAt(3, t)]}
        onLoad={async ({ search: text, skip, take, filters = [], rule }) => {
          await wait(20);
          setAsked(now => [...now, JSON.stringify(rule ?? filters)]);
          const least = [...filters, ...(rule?.rules ?? [])].flatMap(one => ('value' in one && one.operator === 'atLeast' ? [Number(one.value)] : []));
          const found = all.filter(product => product.name.includes(text) && least.every(from => product.price >= from));
          return { records: found.slice(skip, skip + take), total: found.length };
        }}
        onFindCodes={async codes => {
          await wait(20);
          /* The fourth request fails once. */
          requests.current += 1;
          if (requests.current === 4) throw new Error('offline');
          return codes.flatMap(one => {
            const id = /^\d{6}$/.test(one) ? Number(one) : 0;
            return id > 0 && id <= 6000 && id !== 7 ? [{ code: one, record: productAt(id, t) }] : [];
          });
        }}
        filterFields={fields} ruleFields={fields}
        onAnswer={({ records, rule }) => {
          setAnswer(JSON.stringify({ count: records.length, rule }));
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
      <output data-answer={answer} data-asked={asked.at(-1)} />
      <Toasts />
    </>
  );
}
export const recordPickerCodes: Example = t => <Products t={t} />;
