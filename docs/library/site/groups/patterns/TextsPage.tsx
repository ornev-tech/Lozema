/** @jsxImportSource react */
/* oxlint-disable react/no-unstable-nested-components -- the cells of a table are functions that return a part of a row, not components */
import { matches } from '@lozema/core';
import { Badge, Button, Dialog, EmptyState, FilterBar, Field, PageHeader, ProgressBar, Select, showToast, SidePanel, TranslationFields } from '@lozema/react';
import { SimpleTable } from '@lozema/react/simple-table';
import { useState } from 'react';
import { PageState, type PatternProps } from './PageState';
import { useNumber, wait } from './words';

interface Text { key: string; values: Record<string, string> }
interface Language { id: string; name: string; dir: 'rtl' | 'ltr' }
const known: readonly Language[] = [{ id: 'ar', name: 'العربية', dir: 'rtl' }, { id: 'en', name: 'English', dir: 'ltr' }, { id: 'fr', name: 'Français', dir: 'ltr' }, { id: 'ur', name: 'اردو', dir: 'rtl' }];
const start: readonly Text[] = [
  { key: 'Orders.Created', values: { ar: 'أُنشئ الطلب {0}', en: 'Order {0} was created' } },
  { key: 'Orders.Total', values: { ar: 'الإجمالي {0} من {1}' } },
  { key: 'Orders.Cancel', values: { ar: 'إلغاء الطلب', en: 'Cancel order' } },
  { key: 'Products.OutOfStock', values: { ar: 'نفد مخزون {0}', en: '{0} is out of stock' } },
  { key: 'Account.Welcome', values: { en: 'Welcome, {0}' } },
];
const placesIn = (text: string) => [...new Set(text.match(/\{\d+\}/g))].toSorted().join(' ');

export function TextsPage({ t, state = 'ready' }: PatternProps) {
  const number = useNumber();
  const [texts, setTexts] = useState(start);
  const [languages, setLanguages] = useState(known.slice(0, 2));
  const [added, setAdded] = useState<string | null>(null);
  const [isAdding, setAdding] = useState(false);
  const [words, setWords] = useState('');
  const [show, setShow] = useState<string | null>(null);
  const [edited, setEdited] = useState<Text | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setSaving] = useState(false);
  const isMissing = ({ values }: Text) => languages.some(({ id }) => !values[id]);
  const free = known.filter(one => !languages.includes(one));
  const shown = texts.filter(text => (show !== 'missing' || isMissing(text)) && matches(words, text.key, ...Object.values(text.values)));
  const saved = texts.find(({ key }) => key === edited?.key);
  const isDirty = JSON.stringify(saved) !== JSON.stringify(edited ?? undefined);

  const save = async () => {
    if (!edited || !saved) return;
    /* The program puts a value in each {0}. A text that loses one would hide the value. */
    const needed = placesIn(Object.values(saved.values).join(' '));
    const wrong = languages.map(({ id }) => id).filter(id => edited.values[id] && placesIn(edited.values[id]) !== needed);
    setErrors(Object.fromEntries(wrong.map(id => [id, needed ? `${t('يجب أن يحتوي النص على:', 'The text must contain:')} ${needed}` : t('لا مكان لقيمة في هذا النص', 'This text has no place for a value')])));
    if (wrong.length) return;
    setSaving(true);
    await wait();
    setSaving(false);
    setTexts(texts.map(one => (one.key === edited.key ? edited : one)));
    setEdited(null);
    showToast(t('حُفظ النص', 'The text is saved'));
  };
  const addLanguage = () => {
    const chosen = free.find(({ id }) => id === added);
    if (!chosen) return;
    setLanguages([...languages, chosen]);
    setAdding(false);
    showToast(`${t('أُضيفت اللغة:', 'Language added:')} ${chosen.name}`);
  };
  return (
    <>
      <PageHeader title={t('اللغات والنصوص', 'Languages and texts')} actions={state === 'ready' ? <Button icon="plus" disabled={!free.length} onClick={() => { setAdded(null); setAdding(true); }}>{t('إضافة لغة', 'Add a language')}</Button> : undefined} />
      <PageState t={t} state={state} empty={<EmptyState kind="noData" title={t('لا نصوص بعد', 'No texts yet')} />}>
        <div className="pattern">
          <div className="pattern-fields">
            {languages.map(({ id, name }) => <ProgressBar key={id} label={name} max={texts.length} value={texts.filter(({ values }) => values[id]).length} />)}
          </div>
          <FilterBar search={words} onSearch={setWords} placeholder={t('المفتاح أو النص', 'Key or text')} count={show ? 1 : 0} onClear={() => { setWords(''); setShow(null); }} result={`${t('عدد النصوص:', 'Texts:')} ${number(shown.length)}`}>
            <Field label={t('العرض', 'Show')}><Select value={show} onChange={setShow} placeholder={t('كل النصوص', 'All texts')} items={[{ value: 'missing', text: t('الناقصة فقط', 'Missing only') }]} /></Field>
          </FilterBar>
          {shown.length ? (
            <SimpleTable label={t('النصوص', 'Texts')} rows={shown} rowId={({ key }) => key} rowName={({ key }) => key} columns={[
              { id: 'key', title: t('المفتاح', 'Key'), cell: text => <button type="button" className="pattern-open" aria-haspopup="dialog" onClick={() => { setErrors({}); setEdited(text); }}><bdi className="lz-ltr">{text.key}</bdi></button> },
              ...languages.map(({ id, name, dir }) => ({ id, title: name, cell: ({ values }: Text) => (values[id] ? <span lang={id} dir={dir}>{values[id]}</span> : <Badge tone="warning">{t('ناقص', 'Missing')}</Badge>) })),
            ]} />
          ) : <EmptyState kind="noResults" />}
        </div>
      </PageState>
      <SidePanel open={edited !== null} title={edited?.key ?? ''} dirty={isDirty} onClose={() => setEdited(null)} footer={<Button variant="main" busy={isSaving} disabled={!isDirty} onClick={save}>{t('حفظ', 'Save')}</Button>}>
        {edited ? <TranslationFields multiline label={t('النص', 'Text')} hint={t('أبقِ علامات مثل {0} كما هي، فمكانها قيمة من البرنامج', 'Keep marks such as {0}. The program puts a value there')} languages={languages} values={edited.values} errors={errors} onChange={(language, text) => setEdited({ ...edited, values: { ...edited.values, [language]: text } })} /> : null}
      </SidePanel>
      <Dialog open={isAdding} size="sm" title={t('إضافة لغة', 'Add a language')} onClose={() => setAdding(false)} onSubmit={addLanguage} footer={<Button type="submit" variant="main" disabled={!added}>{t('إضافة', 'Add')}</Button>}>
        <Field label={t('اللغة', 'Language')} hint={t('تبدأ بلا نصوص، ويظهر نص اللغة الأساسية مكان الناقص', 'It starts without texts. Where one is missing, the main language shows')}><Select value={added} onChange={setAdded} items={free.map(({ id, name }) => ({ value: id, text: name }))} /></Field>
      </Dialog>
    </>
  );
}
