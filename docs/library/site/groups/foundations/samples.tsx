/** @jsxImportSource react */
/* Spacing, elevation, motion, columns, theme and focus: what every component is made of, as small working examples. */
import { Badge, Button, Field, Icon, Select, TextInput } from '@lozema/react';
import * as Shell from '@lozema/react/shell';
import { useCallback, useState } from 'react';
import { themeNames } from '../../themes.mjs';
import type { Example } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import './style.css';

const steps = ['1', '1-5', '2', '2-5', '3', '3-5', '4', '5', '6', '7', '8', '9', '10', '12', '14'];
function Step({ step }: { step: string }) {
  const name = `--lozema-space-${step}`;
  const paint = useCallback((element: HTMLDivElement | null) => element?.style.setProperty('--fnd-step', `var(${name})`), [name]);
  return <li><code className="lz-ltr">{name}</code><div ref={paint} className="fnd-bar" /></li>;
}
export const Spacing: Example = ({ t, values }) => (
  <div data-density={String(values['density'])} data-shows={String(values['density'])}>
    <ul className="fnd-steps" aria-label={t('درجات المسافات', 'Steps of space')}>{steps.map(step => <Step key={step} step={step} />)}</ul>
    <div className="fnd-form">
      <Field label={t('اسم المنتج', 'Name of the product')}><TextInput defaultValue={t('كرسي مكتب', 'Office chair')} /></Field>
      <Field label={t('المدينة', 'City')}><TextInput defaultValue={t('الرياض', 'Riyadh')} /></Field>
      <div><Button variant="main">{t('حفظ', 'Save')}</Button></div>
    </div>
  </div>
);

const levels = [['flat', 'مسطح', 'Flat', 'border-default'], ['card', 'بطاقة', 'Card', 'shadow-card'], ['menu', 'قائمة ورسالة', 'Menu and message', 'shadow'], ['panel', 'لوحة جانبية', 'Side panel', 'shadow-panel'], ['dialog', 'نافذة', 'Dialog', 'shadow-dialog']] as const;
export const Elevation: Example = ({ t, values }) => (
  <ul className="fnd-levels" aria-label={values['show'] === 'corners' ? t('الحواف', 'Corners') : t('المستويات', 'Levels')}>
    {values['show'] === 'corners'
      ? ['sm', 'md', 'lg', 'full'].map(size => <li key={size} className={`fnd-level fnd-flat fnd-corner-${size}`}><code className="lz-ltr">--lozema-radius-{size}</code></li>)
      : levels.map(([id, ar, en, token]) => <li key={id} className={`fnd-level fnd-${id}`} data-shows={id === 'flat' ? 'flat' : id === 'card' ? 'raised' : 'overlay'}><strong>{t(ar, en)}</strong><code className="lz-ltr">--lozema-{token}</code></li>)}
  </ul>
);

export const Motion: Example = ({ t, values }) => {
  const [isMoved, setMoved] = useState(false);
  return (
    <div className={`${isMoved ? 'fnd-moved' : ''}${values['reduced'] ? ' fnd-still' : ''}`} data-shows={values['reduced'] ? 'reduced' : 'normal'}>
      <Button onClick={() => setMoved(now => !now)}>{t('حرّك', 'Move')}</Button>
      <div className="fnd-moves">
        {[['fast', 'fnd-fast'], ['base', ''], ['slow', 'fnd-slow']].map(([name, own]) => <div key={name}><code className="lz-ltr">--lozema-motion-{name}</code><div className="fnd-track"><div className={`fnd-runner ${own}`} /></div></div>)}
      </div>
    </div>
  );
};

const gaps: Record<string, string> = { near: ' lz-cols-near', usual: '', far: ' lz-cols-far' };
export const LayoutGrid: Example = ({ t, values }) => {
  const cols = `lz-cols${gaps[String(values['gap'])] ?? ''}`;
  if (values['layout'] === 'columns') return <div className={cols}>{Array.from({ length: 12 }, (_, i) => <div key={i} className="fnd-place lz-span-1"><bdi className="lz-num">{i + 1}</bdi></div>)}</div>;
  const equal = values['layout'] === 'equal';
  return (
    <div className={values['fixed'] ? `lz-container` : undefined} data-shows={values['fixed'] ? 'fixed' : 'fluid'}>
      <div className={cols}>
        {equal
          ? [t('المبيعات', 'Sales'), t('الطلبات', 'Orders'), t('المرتجعات', 'Returns'), t('العملاء', 'Customers')].map(name => <section key={name} className="lz-card fnd-place lz-span-6 lz-wide-span-3"><h3>{name}</h3></section>)
          : <><section className="lz-card fnd-place lz-span-8"><h3>{t('تفاصيل الطلب', 'Details of the order')}</h3><p>{t('ثمانية أعمدة', 'Eight columns')}</p></section><section className="lz-card fnd-place lz-span-4"><h3>{t('الملخص', 'Summary')}</h3><p>{t('أربعة أعمدة', 'Four columns')}</p></section></>}
      </div>
    </div>
  );
};

export const ThemeProvider: Example = ({ t, values }) => {
  const [theme, setTheme] = useState<Shell.Look>('azure-dark');
  const language = values['language'] === 'en' ? 'en' : 'ar';
  const text = (ar: string, en: string) => (language === 'ar' ? ar : en);
  return (
    <>
      <Field label={t('مظهر هذا الجزء', 'Theme of this part')}>
        <Select value={theme} onChange={next => { if (next) setTheme(next as Shell.Look); }} items={[...Object.entries(themeNames).map(([id, [ar, en]]) => ({ value: id, text: t(ar!, en!) })), { value: 'contrast', text: t('تباين عالٍ', 'High contrast') }]} />
      </Field>
      <Shell.ThemeProvider part language={language} theme={theme} density={values['density'] as 'regular'}>
        <div className="fnd-scope">
          <p>{text('الطلب', 'Order')} <bdi className="lz-num">11077</bdi> <Badge tone="success">{text('مدفوع', 'Paid')}</Badge></p>
          <Button variant="main" icon="arrow">{text('التالي', 'Next')}</Button>
        </div>
      </Shell.ThemeProvider>
    </>
  );
};

export const FocusRing: Example = ({ t, values }) => {
  const isShown = (surface: string) => values['surface'] === surface || values['surface'] === 'all';
  return (
    <div className="fnd-rings">
      {isShown('page') ? <div className="fnd-ring" data-shows="default"><p>{t('عادية', 'Usual')}</p><Button>{t('حفظ', 'Save')}</Button><a href="#focus">{t('تفاصيل', 'Details')}</a></div> : null}
      {isShown('dark') ? <div className="fnd-ring fnd-on-dark" data-shows="on-dark"><p>{t('على خلفية داكنة', 'On a dark surface')}</p><button type="button" className="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" aria-label={t('بحث', 'Search')}><Icon name="search" /></button></div> : null}
      {isShown('inside') ? <div className="fnd-ring" data-shows="inset"><p>{t('داخل الحد، حيث يُقص ما في الخارج', 'Inside the edge, where the outside is cut off')}</p><ul className="fnd-inside"><li><button type="button" className="lz-item">{t('الطلبات', 'Orders')}</button></li><li><button type="button" className="lz-item">{t('المنتجات', 'Products')}</button></li></ul></div> : null}
    </div>
  );
};
