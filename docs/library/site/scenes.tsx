/** @jsxImportSource react */
/* Examples of single states that the example of a component does not show. Which state each one stands for says states.mjs. */
import * as L from '@lozema/react';
import * as Arranged from '@lozema/react/arrange';
import { matches } from '@lozema/core';
import type * as AllIcons from '@lozema/core/icon-library';
import { showToast } from '@lozema/react';
import * as Choices from '@lozema/react/advanced-choices';
import * as Advanced from '@lozema/react/advanced-forms';
import * as Charts from '@lozema/react/charts';
import * as Fields from '@lozema/react/combined-fields';
import * as Compared from '@lozema/react/comparison';
import * as Rich from '@lozema/react/rich-text';
import * as Content from '@lozema/react/content';
import * as Events from '@lozema/react/event-calendar';
import * as Files from '@lozema/react/attachments';
import * as Extras from '@lozema/react/extras';
import * as Layout from '@lozema/react/layout';
import * as Codes from '@lozema/react/qr-code';
import * as Figures from '@lozema/react/advanced-charts';
import * as Reading from '@lozema/react/reading';
import * as Records from '@lozema/react/advanced-records';
import * as Heat from '@lozema/react/heatmap';
import * as Plans from '@lozema/react/planning';
import * as Rules from '@lozema/react/rules';
import * as Grids from '@lozema/react/grid-tools';
import * as Images from '@lozema/react/image-manager';
import * as Imports from '@lozema/react/grid-import';
import * as Pivots from '@lozema/react/pivot-table';
import * as Shell from '@lozema/react/shell';
import * as Flow from '@lozema/react/diagram';
import * as Documents from '@lozema/react/document-viewer';
import * as Folders from '@lozema/react/file-manager';
import * as Dates from '@lozema/react/dynamic-dates';
import * as Filters from '@lozema/react/filter-set';
import * as Marks from '@lozema/react/record-marks';
import * as Messages from '@lozema/react/messages';
import * as Reports from '@lozema/react/business-charts';
import * as Work from '@lozema/react/work-dialog';
import * as Pickers from '@lozema/react/record-picker';
import * as Formulas from '@lozema/react/formula';
import * as Tables from '@lozema/react/simple-table';
import * as Special from '@lozema/react/special-charts';
import { useEffect, useState } from 'react';
import { pictures } from './data/pictures';
import { orderFiles, pageStorage } from './groups/attachments/storage';
import { barcodeStream } from './groups/combined-fields/barcode-picture';
import { launch, prices } from './groups/document-viewer/files';
import { projectFiles, treeStorage } from './groups/file-manager/storage';
import type { Sample } from './samples';

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
/** An answer that never comes, for what is shown while somebody waits. */
const unanswered = () => new Promise<never>(() => {});
const nothing = () => {};

/* ---------- basics ---------- */
export const ThemeModes: Sample = ({ t }) => {
  /* What the device asks for. An application saves "as the device" and looks at this again when it changes. */
  const device = matchMedia('(prefers-color-scheme: dark)').matches ? 'azure-dark' : 'azure-accessible';
  const modes = [{ id: 'light', theme: 'azure-accessible', name: t('فاتح', 'Light') }, { id: 'dark', theme: 'azure-dark', name: t('داكن', 'Dark') }, { id: 'contrast', theme: 'contrast', name: t('تباين عالٍ', 'High contrast') }, { id: 'device', theme: device, name: t('كما في الجهاز', 'As the device') }];
  return (
    <div className="lib-cards">
      {modes.map(({ id, theme, name }) => (
        <div key={id} className="lz-scope" data-mode={id} data-lz-theme={theme}>
          <Content.Card title={name}><L.Button variant="main">{t('حفظ', 'Save')}</L.Button></Content.Card>
        </div>
      ))}
    </div>
  );
};

export const IconDirections: Sample = ({ t }) => (
  <p className="site-turning">
    <L.Icon name="next" /> {t('السهم يتبع اتجاه الصفحة.', 'The arrow follows the direction of the page.')} <L.Icon name="clock" /> {t('الساعة لا تنقلب.', 'The clock does not turn.')}
  </p>
);

export const IconLibrary: Sample = ({ t }) => {
  const at = L.useReader().language === 'ar' ? 0 : 1;
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [groups, setGroups] = useState<readonly AllIcons.IconGroup[]>([]);
  /* It holds every icon with its words, so it comes when somebody looks for one. */
  useEffect(() => { void import('@lozema/core/icon-library').then(library => setGroups(library.iconGroups)); }, []);
  const found = groups.filter(one => group === 'all' || one.id === group).flatMap(one => one.icons).filter(icon => matches(query, ...icon.words, icon.name));
  const clear = () => { setQuery(''); setGroup('all'); };
  return (
    <>
      <L.FilterBar search={query} onSearch={setQuery} placeholder={t('كلمة بالعربية أو الإنجليزية', 'A word in Arabic or English')} count={group === 'all' ? 0 : 1} onClear={clear}>
        <L.Field label={t('المجموعة', 'Group')}><L.Select value={group} onChange={next => setGroup(next ?? 'all')} items={[{ value: 'all', text: t('كل المجموعات', 'All groups') }, ...groups.map(one => ({ value: one.id, text: one.title[at] }))]} /></L.Field>
      </L.FilterBar>
      <ul className="site-icons">{found.map(icon => <li key={icon.name} title={icon.words[at]}><L.Icon name={icon} /> <code className="lz-ltr">{icon.name}</code></li>)}</ul>
      {found.length || !groups.length ? null : <L.EmptyState kind="noResults" />}
    </>
  );
};

export const IconOwn: Sample = ({ t }) => {
  const gate = { name: 'farm.gate', path: 'M4 6v12M20 6v12M4 9h16M4 15h16' };
  return (
    <div className="lz-actions site-own-icon">
      <L.Button icon={gate}>{t('البوابات', 'Gates')}</L.Button>
    </div>
  );
};

export const IconPickerGroups: Sample = ({ t }) => {
  const [icon, setIcon] = useState<string | null>('box');
  const [groups, setGroups] = useState<readonly AllIcons.IconGroup[]>([]);
  /* It holds every icon with its words, so it comes when somebody looks for one. */
  useEffect(() => { void import('@lozema/core/icon-library').then(library => setGroups(library.iconGroups)); }, []);
  return <L.Field label={t('أيقونة التصنيف', 'Icon of the category')}><Advanced.IconPicker<string> groups={groups} value={icon} onChange={setIcon} /></L.Field>;
};

export const PrintRecord: Sample = ({ t }) => (
  <div className="site-paper">
    <L.PageHeader title={t('الطلب 11077', 'Order 11077')} summary={t('شركة النور للتجارة', 'Al Noor Trading')} actions={<L.Button>{t('تعديل', 'Edit')}</L.Button>} />
    <Content.KeyValueList items={[{ label: t('التاريخ', 'Date'), value: <L.DateText value="2026-12-22" /> }, { label: t('الإجمالي', 'Total'), value: <bdi className="lz-num">1,250.00</bdi> }]} />
  </div>
);

export const PrintTable: Sample = ({ t }) => (
  <div className="site-paper">
    <L.Toolbar label={t('أدوات الطلبات', 'Order tools')} items={[{ label: t('تصدير', 'Export'), onClick: nothing }]} />
    <table>
      <thead><tr><th scope="col">{t('الطلب', 'Order')}</th><th scope="col">{t('العميل', 'Customer')}</th><th scope="col">{t('الإجمالي', 'Total')}</th></tr></thead>
      <tbody>
        <tr><td><bdi className="lz-num">11077</bdi></td><td>{t('شركة النور', 'Al Noor')}</td><td><bdi className="lz-num">1,250.00</bdi></td></tr>
        <tr><td><bdi className="lz-num">11078</bdi></td><td>{t('مؤسسة البيان', 'Albayan Trading')}</td><td><bdi className="lz-num">320.00</bdi></td></tr>
      </tbody>
    </table>
  </div>
);

/* ---------- page head and tabs ---------- */
export const PageHeaderBack: Sample = ({ t }) => <L.PageHeader title={t('الطلب 11077', 'Order 11077')} crumbs={[{ text: t('الطلبات', 'Orders'), href: '#orders' }]} />;

export const BreadcrumbLong: Sample = ({ t }) => (
  <L.Breadcrumb
    items={[{ text: t('المخزون', 'Stock'), href: '#stock' }, { text: t('أثاث', 'Furniture'), href: '#furniture' }, { text: t('مكاتب', 'Office'), href: '#office' }, { text: t('كراسي', 'Chairs'), href: '#chairs' }]}
    current={t('كرسي شبكي', 'Mesh chair')}
  />
);

export const TabsCounted: Sample = ({ t }) => {
  const [tab, setTab] = useState('open');
  return (
    <L.Tabs
      label={t('الطلبات', 'Orders')}
      selected={tab}
      onSelect={setTab}
      items={[
        { id: 'open', label: t('مفتوحة', 'Open'), count: 12, content: t('الطلبات المفتوحة', 'Open orders') },
        { id: 'late', label: t('متأخرة', 'Late'), count: 3, content: t('الطلبات المتأخرة', 'Late orders') },
        { id: 'old', label: t('الأرشيف', 'Archive'), disabled: true, content: '' },
      ]}
    />
  );
};

export const TabsMany: Sample = ({ t }) => {
  const [tab, setTab] = useState('7');
  const names = [t('البيانات', 'Details'), t('المنتجات', 'Products'), t('الشحن', 'Shipping'), t('الدفع', 'Payment'), t('الملفات', 'Files'), t('التعليقات', 'Comments'), t('السجل', 'History')];
  return <div className="site-narrow"><L.Tabs label={t('أجزاء الطلب', 'Parts of the order')} selected={tab} onSelect={setTab} items={names.map((label, at) => ({ id: String(at + 1), label, content: label }))} /></div>;
};

/* ---------- buttons and menus ---------- */
export const ButtonLinks: Sample = ({ t }) => (
  <>
    <p><L.Button href="#orders">{t('كل الطلبات', 'All orders')}</L.Button></p>
    <L.Button variant="main" wide>{t('تسجيل الدخول', 'Sign in')}</L.Button>
  </>
);

export const ButtonOff: Sample = ({ t }) => (
  <L.Tooltip text={t('أضف منتجًا واحدًا على الأقل أولًا', 'Add at least one product first')}>
    <L.Button variant="main" aria-disabled>{t('تأكيد الطلب', 'Confirm order')}</L.Button>
  </L.Tooltip>
);

export const IconButtonToggled: Sample = ({ t }) => {
  const [isOn, setOn] = useState(true);
  return <L.ToggleButton iconOnly icon="star" label={t('في المفضلة', 'Favorite')} pressed={isOn} onChange={setOn} />;
};

export const ToggleButtonOff: Sample = ({ t }) => {
  const [isOn, setOn] = useState(false);
  return <L.ToggleButton icon="pin" label={t('تثبيت', 'Pin')} pressed={isOn} onChange={setOn} />;
};

export const ButtonGroupApart: Sample = ({ t }) => (
  <L.ButtonGroup label={t('الطلب', 'The order')}>
    <L.Button variant="main">{t('حفظ', 'Save')}</L.Button>
    <L.Button>{t('معاينة', 'Preview')}</L.Button>
  </L.ButtonGroup>
);

export const MenuNested: Sample = ({ t }) => (
  <L.MenuButton
    label={t('إجراءات', 'Actions')}
    items={[
      { text: t('تصدير', 'Export'), icon: 'download', items: [{ text: 'Excel', onSelect: nothing }, { text: 'PDF', onSelect: nothing }] },
      { text: t('طباعة', 'Print'), icon: 'file', onSelect: nothing },
    ]}
  />
);

export const MenuChecked: Sample = ({ t }) => {
  const [shown, setShown] = useState(['customer']);
  const column = (id: string, text: string) => ({ text, choice: 'many' as const, checked: shown.includes(id), onSelect: () => setShown(shown.includes(id) ? shown.filter(one => one !== id) : [...shown, id]) });
  return <L.MenuButton label={t('الأعمدة', 'Columns')} icon="columns" items={[column('customer', t('العميل', 'Customer')), column('total', t('الإجمالي', 'Total'))]} />;
};

export const ToolbarNarrow: Sample = ({ t }) => (
  <div className="site-narrow">
    <L.Toolbar
      label={t('أدوات الطلبات', 'Order tools')}
      items={[
        { label: t('طلب جديد', 'New order'), icon: 'plus', variant: 'main', onClick: nothing },
        { label: t('تحديث', 'Refresh'), icon: 'refresh', onClick: nothing },
        { label: t('تصدير', 'Export'), icon: 'download', onClick: nothing },
        { label: t('طباعة', 'Print'), icon: 'file', onClick: nothing },
      ]}
    />
  </div>
);

export const RowActionsAll: Sample = ({ t }) => (
  <L.RowActions record={t('الطلب 11077', 'order 11077')} items={[{ text: t('تعديل', 'Edit'), icon: 'edit', onSelect: nothing }, { text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: nothing }]} />
);

/* ---------- fields ---------- */
export const FieldWarning: Sample = ({ t }) => {
  const [price, setPrice] = useState<number | null>(90);
  return <L.Field label={t('سعر البيع', 'Selling price')} warning={price !== null && price < 100 ? t('أقل من التكلفة: 100', 'Below the cost of 100') : undefined}><L.NumberInput value={price} onChange={setPrice} /></L.Field>;
};

export const TextInputClear: Sample = ({ t }) => {
  const [name, setName] = useState(t('شركة النور', 'Al Noor'));
  return <L.Field label={t('اسم العميل', 'Name of the customer')}><L.TextInput clearable value={name} onChange={setName} placeholder={t('كل العملاء', 'Every customer')} /></L.Field>;
};

export const LetterCountOver: Sample = ({ t }) => {
  const [title, setTitle] = useState(t('عباية سوداء مطرزة يدويًا', 'Hand-embroidered black abaya'));
  return <L.Field label={t('اسم المنتج', 'Product name')}><L.TextInput value={title} onChange={setTitle} /><L.LetterCount value={title} max={20} /></L.Field>;
};

export const TextAreaLong: Sample = ({ t }) => {
  const [note, setNote] = useState([t('اتصل العميل يوم الأحد.', 'The customer called on Sunday.'), t('طلب تغيير العنوان.', 'They asked for another address.'), t('المصعد معطّل.', 'The lift is out of order.'), t('التسليم في الدور الثالث.', 'Deliver to the third floor.'), t('اتصل قبل الوصول بساعة.', 'Call an hour before.'), t('الدفع عند الاستلام.', 'Payment on delivery.')].join('\n'));
  return <L.Field label={t('ملاحظة', 'Note')}><L.TextArea value={note} onChange={setNote} rows={2} maxRows={8} /></L.Field>;
};

export const NumberInputLowest: Sample = ({ t }) => {
  const [count, setCount] = useState<number | null>(1);
  return <L.Field label={t('الكمية', 'Quantity')}><L.NumberInput steps min={1} max={10} value={count} onChange={setCount} /></L.Field>;
};

export const NumberInputHighest: Sample = ({ t }) => {
  const [count, setCount] = useState<number | null>(10);
  return <L.Field label={t('الكمية', 'Quantity')}><L.NumberInput steps min={1} max={10} value={count} onChange={setCount} /></L.Field>;
};

export const MoneyInputCurrencies: Sample = ({ t }) => {
  const [price, setPrice] = useState<number | null>(1250.5);
  return (
    <div className="lib-form">
      <L.Field label={t('بالريال: منزلتان', 'Riyal: two decimals')}><L.MoneyInput currency="SAR" value={price} onChange={setPrice} /></L.Field>
      <L.Field label={t('بالدينار الكويتي: ثلاث منازل', 'Kuwaiti dinar: three decimals')}><L.MoneyInput currency="KWD" value={price} onChange={setPrice} /></L.Field>
      <L.Field label={t('بالين: بلا منازل', 'Yen: no decimals')}><L.MoneyInput currency="JPY" value={price === null ? null : Math.round(price)} onChange={setPrice} /></L.Field>
    </div>
  );
};

export const PasswordStrengthAgain: Sample = ({ t }) => {
  const [password, setPassword] = useState('abcdefghij1!');
  const [again, setAgain] = useState('abcdef');
  return (
    <div className="lib-form">
      <L.Field label={t('كلمة المرور الجديدة', 'New password')}><L.PasswordInput autoComplete="new-password" value={password} onChange={setPassword} /></L.Field>
      <L.Field label={t('مرة أخرى', 'Once more')}><L.PasswordInput autoComplete="new-password" value={again} onChange={setAgain} /></L.Field>
      <L.PasswordStrength value={password} again={again} />
    </div>
  );
};

export const PasswordStrengthSteps: Sample = () => (
  <div className="lib-form">
    {['abc', 'abcdefghij1', 'abcdefghij1!'].map(word => <L.PasswordStrength key={word} value={word} />)}
  </div>
);

export const CodeInputFull: Sample = ({ t }) => {
  const [code, setCode] = useState('482916');
  return <L.Field label={t('رمز التحقق', 'Verification code')} group><L.CodeInput value={code} onChange={setCode} /></L.Field>;
};

export const MaskedInputShort: Sample = ({ t }) => {
  const [id, setId] = useState('1023');
  return <L.Field label={t('رقم الهوية', 'National number')} error={id.length < 10 ? t('الرقم من 10 خانات', 'The number has 10 digits') : undefined}><Advanced.MaskedInput mask="# ### ### ###" value={id} onChange={setId} /></L.Field>;
};

export const FileUploadSlow: Sample = ({ t }) => (
  <L.Field label={t('صورة المنتج', 'Picture of the product')} group>
    <L.FileUpload upload={async (_file, { onProgress }) => { onProgress(0.6); await unanswered(); }} />
  </L.Field>
);

export const FileUploadQuick: Sample = ({ t }) => (
  <L.Field label={t('صورة المنتج', 'Picture of the product')} group>
    <L.FileUpload upload={async () => wait(100)} />
  </L.Field>
);

export const FileUploadFails: Sample = ({ t }) => (
  <L.Field label={t('صورة المنتج', 'Picture of the product')} group>
    <L.FileUpload upload={async () => { throw new Error(t('انقطع الاتصال', 'The connection was lost')); }} />
  </L.Field>
);

export const FileUploadTwo: Sample = ({ t }) => (
  <L.Field label={t('صور المنتج', 'Pictures of the product')} hint={t('ملفان على الأكثر', 'Two files at most')} group>
    <L.FileUpload multiple maxFiles={2} upload={async () => wait(100)} />
  </L.Field>
);

export const ImageManagerSlow: Sample = ({ t }) => <Images.ImageManager label={t('صور المنتج', 'Images of the product')} images={[{ id: 'front', url: pictures.chairFront, name: 'front.jpg', size: 240_000 }]} onAdd={async () => { await unanswered(); }} />;

export const ImageManagerFails: Sample = ({ t }) => <Images.ImageManager label={t('صور المنتج', 'Images of the product')} images={[{ id: 'front', url: pictures.chairFront, name: 'front.jpg', size: 240_000 }]} onAdd={async () => { throw new Error(t('الصورة تالفة', 'The image is damaged')); }} />;

export const ImageManagerWide: Sample = ({ t }) => <Images.ImageManager label={t('صور المنتج', 'Images of the product')} aspect={4 / 3} readOnly images={[{ id: 'front', url: pictures.chairFront, name: 'front.jpg', size: 240_000 }, { id: 'side', url: pictures.chairSide, name: 'side.jpg', size: 210_000 }]} />;

export const ImageManagerEmpty: Sample = ({ t }) => <Images.ImageManager label={t('صور المنتج', 'Images of the product')} images={[]} onAdd={async () => wait(400)} />;

export const RatingShown: Sample = ({ t }) => <p>{t('تقييم العملاء', 'Rating by customers')} <Extras.Rating value={4.5} /></p>;

export const SignaturePadSigned: Sample = ({ t }) => (
  <L.Field label={t('توقيع المستلم', 'Signature of the receiver')} group>
    <Extras.SignaturePad readOnly onChange={nothing} value={{ kind: 'drawn', width: 400, height: 160, lines: ['M40 100Q80 50 95 80Q110 110 130 85Q150 60 175 82Q200 105 230 88Q260 70 330 90'] }} />
  </L.Field>
);

export const TagInputTwice: Sample = ({ t }) => {
  const [tags, setTags] = useState(['office']);
  return <L.Field label={t('وسوم المنتج', 'Tags of the product')}><Advanced.TagInput value={tags} onChange={setTags} /></L.Field>;
};

/* ---------- choices ---------- */
export const CheckboxWrong: Sample = ({ t }) => {
  const [isOn, setOn] = useState(false);
  return <L.Field label={t('الشروط', 'Terms')} error={isOn ? undefined : t('وافق على الشروط للمتابعة', 'Accept the terms to continue')} group><L.Checkbox label={t('أوافق على شروط البيع', 'I accept the terms of sale')} checked={isOn} onChange={setOn} /></L.Field>;
};

export const CheckboxCards: Sample = ({ t }) => {
  const [chosen, setChosen] = useState(['fit', 'gift']);
  return <L.Field label={t('خدمات إضافية', 'Extra services')} group><L.CheckboxGroup cards value={chosen} onChange={setChosen} items={[{ value: 'fit', icon: 'gear', text: t('تركيب', 'Assembly') }, { value: 'gift', icon: 'box', text: t('تغليف هدية', 'Gift wrap') }, { value: 'fast', icon: 'clock', text: t('توصيل سريع', 'Fast delivery') }]} /></L.Field>;
};

export const SwitchOff: Sample = ({ t }) => {
  const [isOn, setOn] = useState(false);
  return <L.Switch label={t('عرض المنتج في المتجر', 'Show the product in the store')} checked={isOn} onChange={setOn} />;
};

export const SwitchSlow: Sample = ({ t }) => <L.Switch label={t('عرض المنتج في المتجر', 'Show the product in the store')} checked={false} onChange={unanswered} />;

export const SwitchFails: Sample = ({ t }) => (
  <L.Switch label={t('عرض المنتج في المتجر', 'Show the product in the store')} checked={false} onChange={async () => { throw new Error(t('المنتج بلا سعر', 'The product has no price')); }} />
);

export const ComboboxSlow: Sample = ({ t }) => <L.Field label={t('العميل', 'Customer')}><L.Combobox value={null} onChange={nothing} load={unanswered} /></L.Field>;

export const MultiSelectMany: Sample = ({ t }) => {
  const items = [t('مكاتب', 'Desks'), t('كراسي', 'Chairs'), t('إضاءة', 'Lamps'), t('خزائن', 'Cabinets'), t('سجاد', 'Carpets')].map((text, at) => ({ value: String(at), text }));
  const [chosen, setChosen] = useState(items.map(item => item.value));
  return <L.Field label={t('الفئات', 'Categories')}><L.MultiSelect maxShown={2} items={items} value={chosen} onChange={setChosen} /></L.Field>;
};

export const FilterBuilderUnfinished: Sample = ({ t }) => {
  const [filter, setFilter] = useState<Choices.FilterGroup>({ match: 'all', rules: [{ field: 'Total', operator: 'more', value: null }] });
  return <Choices.FilterBuilder showProblems fields={[{ name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' }]} value={filter} onChange={setFilter} />;
};

/* ---------- date and time ---------- */
export const DatePickerLimited: Sample = ({ t }) => {
  const [day, setDay] = useState<string | null>('2026-12-22');
  return <L.Field label={t('تاريخ التسليم', 'Delivery date')} hint={t('خلال أسبوعين من اليوم', 'Within two weeks from today')}><L.DatePicker value={day} onChange={setDay} min="2026-12-22" max="2027-01-05" /></L.Field>;
};

export const CalendarLimited: Sample = () => {
  const [day, setDay] = useState<string | null>('2026-12-22');
  return <L.Calendar value={day} onChange={setDay} min="2026-12-10" max="2026-12-28" />;
};

export const DateRangeUnfinished: Sample = ({ t }) => {
  const [period, setPeriod] = useState<L.DateRange>({ from: '2026-12-01', to: null });
  return <L.Field label={t('فترة التقرير', 'Report period')} error={period.to ? undefined : t('اختر نهاية الفترة', 'Choose the end of the period')} group><L.DateRangePicker value={period} onChange={setPeriod} /></L.Field>;
};

export const TimePickerClocks: Sample = ({ t }) => {
  const [time, setTime] = useState<string | null>('15:30');
  return (
    <div className="lib-form site-clocks">
      <L.LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ hour12: false }}><L.Field label={t('24 ساعة', '24 hours')}><L.TimePicker value={time} onChange={setTime} /></L.Field></L.LozemaProvider>
      <L.LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ hour12: true }}><L.Field label={t('12 ساعة', '12 hours')}><L.TimePicker value={time} onChange={setTime} /></L.Field></L.LozemaProvider>
    </div>
  );
};

export const EventCalendarEmpty: Sample = ({ t }) => {
  const [date, setDate] = useState('2026-12-22');
  return <Events.EventCalendar label={t('التسليم', 'Deliveries')} events={[]} view="agenda" onViewChange={nothing} date={date} onDateChange={setDate} />;
};

/* ---------- forms and filters ---------- */
export const FormSectionClosed: Sample = ({ t }) => (
  <L.FormSection title={t('الشحن', 'Shipping')} collapsible defaultOpen={false}>
    <L.Field label={t('الوزن', 'Weight')}><L.TextInput defaultValue="12" /></L.Field>
  </L.FormSection>
);

export const SaveBarDirty: Sample = () => <L.SaveBar dirty onSave={() => wait(600)} onDiscard={nothing} />;

export const SaveBarSaving: Sample = () => <L.SaveBar dirty saving onSave={unanswered} onDiscard={nothing} />;

export const SettingRowLocked: Sample = ({ t }) => (
  <L.SettingRow label={t('عملة الشركة', 'Currency of the company')} locked={t('لا تتغير بعد أول فاتورة', 'Fixed after the first invoice')}>
    <L.TextInput disabled value="SAR" />
  </L.SettingRow>
);

export const WizardWrong: Sample = ({ t }) => {
  const [step, setStep] = useState(2);
  return (
    <L.Wizard
      label={t('استيراد المنتجات', 'Import products')}
      current={step}
      onStep={setStep}
      onFinish={nothing}
      steps={[
        { id: 'file', title: t('الملف', 'File'), content: t('اختر الملف', 'Choose the file') },
        { id: 'columns', title: t('الأعمدة', 'Columns'), hasError: true, content: t('عمود السعر غير محدد', 'The column of the price is not chosen') },
        { id: 'check', title: t('المراجعة', 'Review'), content: t('راجع البيانات', 'Check the data') },
      ]}
    />
  );
};

export const FilterBarNothing: Sample = ({ t }) => {
  const [text, setText] = useState('99999');
  return (
    <>
      <L.FilterBar search={text} onSearch={setText} count={0} onClear={() => setText('')} result={t('عدد الطلبات: 0', 'Orders: 0')}>{null}</L.FilterBar>
      <L.EmptyState kind="noResults" action={<L.Button onClick={() => setText('')}>{t('مسح البحث', 'Clear search')}</L.Button>} />
    </>
  );
};

export const ColumnFilterOn: Sample = ({ t }) => {
  const [filter, setFilter] = useState<Grids.GridFilter | null>({ field: 'total', is: 'above', values: ['100'] });
  return <Grids.ColumnFilter field={{ id: 'total', title: t('الإجمالي', 'Total'), kind: 'number' }} value={filter} onChange={setFilter} />;
};

export const SavedViewsShared: Sample = ({ t }) => {
  const [current, setCurrent] = useState<string | null>('late');
  return <Grids.SavedViews views={[{ id: 'today', name: t('طلبات اليوم', 'Orders of today') }, { id: 'late', name: t('المتأخرة', 'Late ones'), shared: true }]} current={current} first="late" changed={false} canShare onOpen={setCurrent} onFirst={async () => {}} onCreate={async () => {}} onSave={async () => {}} onRename={async () => {}} onRemove={async () => {}} />;
};

export const SavedViewsMany: Sample = ({ t }) => {
  const [current, setCurrent] = useState<string | null>('1');
  const [views, setViews] = useState<Grids.SavedView[]>(() => Array.from({ length: 12 }, (_, at) => ({ id: String(at + 1), name: `${t('طلبات الفرع', 'Orders of branch')} ${at + 1}`, favorite: at < 2, ...(at % 3 ? {} : { shared: true, owner: t('منى', 'Mona') }) })));
  return <Grids.SavedViews views={views} current={current} first="1" changed={false} onOpen={setCurrent} onFavorite={async (id, favorite) => setViews(views.map(view => (view.id === id ? { ...view, favorite } : view)))} onCreate={async () => {}} onSave={async () => {}} onRename={async () => {}} onRemove={async () => {}} />;
};

export const ImportProblems: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(true);
  return (
    <Imports.ImportDialog
      open={isOpen}
      title={t('استيراد منتجات', 'Import products')}
      fields={[{ id: 'name', title: t('اسم المنتج', 'Product name'), required: true }, { id: 'price', title: t('السعر', 'Price') }]}
      onRead={async () => ({ token: 'file-1', columns: [t('اسم المنتج', 'Product name'), t('السعر', 'Price')], sample: [[t('كرسي', 'Chair'), '1250']], rows: 3 })}
      onRun={async () => ({ added: 1, updated: 0, failed: 2, problems: [{ row: 2, field: 'price', message: t('السعر ليس رقمًا', 'The price is not a number') }, { row: 3, field: 'name', message: t('الاسم ناقص', 'The name is missing') }] })}
      onClose={() => setOpen(false)}
    />
  );
};

export const PivotTableGroups: Sample = ({ t }) => {
  const [layout, setLayout] = useState<Pivots.PivotLayout>({ rows: ['status', 'payment'], column: null, measure: 'total' });
  return (
    <Pivots.PivotTable
      label={t('ملخص الطلبات', 'Summary of orders')}
      records={[{ status: 'new', payment: 'cash', total: 1250 }, { status: 'new', payment: 'card', total: 90 }, { status: 'done', payment: 'cash', total: 410 }]}
      fields={[
        { id: 'status', title: t('الحالة', 'Status'), kind: 'group', options: [{ value: 'new', text: t('جديد', 'New') }, { value: 'done', text: t('مكتمل', 'Done') }] },
        { id: 'payment', title: t('الدفع', 'Payment'), kind: 'group', options: [{ value: 'cash', text: t('نقدًا', 'Cash') }, { value: 'card', text: t('بطاقة', 'Card') }] },
        { id: 'total', title: t('الإجمالي', 'Total'), kind: 'number' },
      ]}
      value={layout}
      onChange={setLayout}
    />
  );
};

/* ---------- content ---------- */
export const CardCover: Sample = ({ t }) => (
  <div className="lib-cards">
    <Content.Card title={t('كرسي مكتب', 'Office chair')} cover={{ src: pictures.chairFront, text: t('كرسي مكتب من الأمام', 'An office chair from the front') }}><bdi className="lz-num">1,250.00</bdi></Content.Card>
    <Content.Card title={t('آخر الطلبات', 'Latest orders')} loading>{null}</Content.Card>
  </div>
);

export const ItemListLoading: Sample = ({ t }) => <Content.ItemList label={t('المنتجات', 'Products')} loading items={[]} />;

export const ItemListEmpty: Sample = ({ t }) => <Content.ItemList label={t('المنتجات', 'Products')} items={[]} empty={<L.EmptyState kind="noData" level={3} action={<L.Button icon="plus">{t('إضافة منتج', 'Add product')}</L.Button>} />} />;

export const KeyValueGrid: Sample = ({ t }) => <Content.KeyValueList layout="grid" items={[{ label: t('الاسم', 'Name'), value: t('شركة النور للتجارة', 'Al Noor Trading') }, { label: t('المدينة', 'City'), value: t('الرياض', 'Riyadh') }, { label: t('الرقم الضريبي', 'Tax number') }, { label: t('الهاتف', 'Phone'), value: '+966 11 234 5678', ltr: true }]} />;

export const LineChartArea: Sample = ({ t }) => <Charts.LineChart area title={t('الزيارات', 'Visits')} summary={t('الجوال أعلى من المكتب.', 'More came from phones than from desks.')} axis={t('اليوم', 'Day')} categories={['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']} series={[{ id: 'phone', name: t('الجوال', 'Phone'), values: [62, 71, null, 78, 92] }, { id: 'desk', name: t('المكتب', 'Desk'), values: [38, 40, 45, 44, 50] }]} />;

export const StatusTrackerDates: Sample = ({ t }) => (
  <Content.StatusTracker
    label={t('سير الشحنة', 'Progress of the parcel')}
    steps={[
      { id: 'packed', label: t('التجهيز', 'Packed'), date: <L.DateText value="2026-12-20" />, state: 'done' },
      { id: 'road', label: t('في الطريق', 'On the way'), date: <L.DateText value="2026-12-22" />, state: 'current' },
      { id: 'end', label: t('التسليم', 'Delivered'), date: <L.DateText value="2026-12-24" />, state: 'todo' },
    ]}
  />
);

export const ErrorSummaryLinked: Sample = ({ t }) => (
  <div className="lib-form">
    <L.ErrorSummary errors={[{ fieldId: 'phone-of-customer', message: t('رقم الهاتف ناقص', 'The phone number is not complete') }]} />
    <L.Field id="phone-of-customer" label={t('هاتف العميل', 'Phone of the customer')} error={t('رقم الهاتف ناقص', 'The phone number is not complete')}><L.TextInput defaultValue="+966 50 12" /></L.Field>
  </div>
);

export const AvatarStatus: Sample = ({ t }) => (
  <div className="lib-row">
    <Content.Person name={t('سارة أحمد', 'Sara Ahmed')} status={{ tone: 'success', text: t('متصل', 'Online') }} />
    <Content.Person name={t('عمر حسن', 'Omar Hassan')} status={{ tone: 'neutral', text: t('غير متصل', 'Offline') }} />
    <Content.Avatar name={t('نورة علي', 'Noura Ali')} size="lg" status={{ tone: 'success', text: t('متصل', 'Online') }} alone />
  </div>
);

export const CommentThreadOnly: Sample = ({ t }) => <Records.CommentThread comments={[{ id: '1', author: { name: 'Mona Ali' }, at: '2026-12-20T09:00:00Z', text: t('هل وصلت الشحنة؟', 'Has the shipment arrived?') }]} />;

export const TreeViewFails: Sample = ({ t }) => (
  <Records.TreeView label={t('التصنيفات', 'Categories')} selected={null} onSelect={nothing} onLoad={async () => { throw new Error('offline'); }} nodes={[{ id: 'furniture', text: t('أثاث', 'Furniture'), more: true }]} />
);

/* ---------- status and messages ---------- */
export const TagsChosen: Sample = ({ t }) => {
  const [chosen, setChosen] = useState<string[]>(['whole']);
  return <L.Tags label={t('التصنيفات', 'Categories')} items={[{ value: 'whole', text: t('جملة', 'Wholesale') }, { value: 'retail', text: t('تجزئة', 'Retail') }]} selected={chosen} onSelect={(value, isOn) => setChosen(isOn ? [...chosen, value] : chosen.filter(one => one !== value))} />;
};

export const ToastsAll: Sample = ({ t }) => (
  <L.Button
    onClick={() => {
      void showToast(t('بدأ الاستيراد', 'The import has started'), { tone: 'info' });
      void showToast(t('تم الحفظ', 'Saved'));
      void showToast(t('بقي مكان لملفين', 'Room for two more files'), { tone: 'warning' });
      void showToast(t('تعذر الإرسال', 'Could not send'), { tone: 'danger' });
    }}
  >
    {t('أربع رسائل', 'Four messages')}
  </L.Button>
);

export const SpinnerLate: Sample = () => <L.Spinner delay={1000} />;

export const ErrorPage403: Sample = () => <L.ErrorPage code={403} />;

export const ErrorPage404: Sample = () => <L.ErrorPage code={404} homeHref="#home" />;

export const ErrorPageOffline: Sample = () => <L.ErrorPage code="offline" onRetry={nothing} />;

export const SessionEnded: Sample = ({ t }) => {
  const [endsAt, setEndsAt] = useState('2099-01-01T00:00:00Z');
  return (
    <>
      <L.Button onClick={() => setEndsAt('2020-01-01T00:00:00Z')}>{t('إنهاء الجلسة', 'End the session')}</L.Button>
      <Records.SessionNotice endsAt={endsAt} onStay={async () => {}} onLeave={nothing} signInHref="#sign-in" />
    </>
  );
};

/* ---------- dialogs and panels ---------- */
export const DialogSizes: Sample = ({ t }) => {
  const [size, setSize] = useState<'sm' | 'md' | 'lg' | null>(null);
  return (
    <>
      <L.ButtonGroup label={t('المقاس', 'Size')} joined>
        <L.Button onClick={() => setSize('sm')}>{t('صغير', 'Small')}</L.Button>
        <L.Button onClick={() => setSize('md')}>{t('متوسط', 'Medium')}</L.Button>
        <L.Button onClick={() => setSize('lg')}>{t('كبير', 'Large')}</L.Button>
      </L.ButtonGroup>
      <L.Dialog open={size !== null} size={size ?? 'md'} title={t('الشروط', 'Terms')} onClose={() => setSize(null)} footer={<L.CloseButton />}>{t('يمكن الإرجاع خلال 14 يومًا.', 'Returns are possible for 14 days.')}</L.Dialog>
    </>
  );
};

export const DialogUnsaved: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  const [name, setName] = useState('');
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('عميل جديد', 'New customer')}</L.Button>
      <L.Dialog open={isOpen} dirty={name !== ''} title={t('عميل جديد', 'New customer')} onClose={() => { setOpen(false); setName(''); }} footer={<L.CloseButton />}>
        <L.Field label={t('الاسم', 'Name')}><L.TextInput value={name} onChange={setName} /></L.Field>
      </L.Dialog>
    </>
  );
};

export const DialogFirst: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('رفض الطلب', 'Refuse the order')}</L.Button>
      <L.Dialog open={isOpen} title={t('رفض الطلب', 'Refuse the order')} onClose={() => setOpen(false)} footer={<L.CloseButton />}>
        <L.Field label={t('رقم الطلب', 'Number of the order')}><L.TextInput readOnly value="11077" /></L.Field>
        <L.Field label={t('السبب', 'Reason')}><L.TextInput data-first="" /></L.Field>
      </L.Dialog>
    </>
  );
};

export const SidePanelPinned: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  const [isPinned, setPinned] = useState(true);
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('تفاصيل العميل', 'Customer details')}</L.Button>
      <L.SidePanel open={isOpen} pinned={isPinned} onPin={setPinned} title={t('شركة النور للتجارة', 'Al Noor Trading')} onClose={() => setOpen(false)}>{t('الرياض', 'Riyadh')}</L.SidePanel>
    </>
  );
};

export const RecordPanelNew: Sample = ({ t }) => (
  <L.RecordPanel title={t('طلب جديد', 'New order')} dirty onSave={() => wait(500)} onClose={nothing}>
    <L.Field label={t('العميل', 'Customer')} required><L.TextInput /></L.Field>
  </L.RecordPanel>
);

export const RecordPanelRead: Sample = ({ t }) => (
  <L.RecordPanel title={t('الطلب 11077', 'Order 11077')} readOnly onClose={nothing}>
    <L.Field label={t('العميل', 'Customer')}><L.TextInput readOnly value={t('شركة النور', 'Al Noor')} /></L.Field>
  </L.RecordPanel>
);

export const HoverCardSlow: Sample = ({ t }) => <p>{t('طلب للعميل', 'Order for')} <Records.HoverCard href="#customer" load={unanswered}>Mona Ali</Records.HoverCard></p>;

/* ---------- charts and figures ---------- */
export const KpiTileWorse: Sample = ({ t }) => (
  <div className="lz-kpis">
    <Charts.KpiTile label={t('المرتجعات', 'Returns')} value="42" change={0.18} better="down" />
    <Charts.KpiTile label={t('المبيعات', 'Sales')} value="" loading />
  </div>
);

export const ColumnChartGrouped: Sample = ({ t }) => <Charts.ColumnChart title={t('المبيعات حسب الفرع', 'Sales by branch')} summary={t('الرياض هي الأعلى.', 'Riyadh is the highest.')} axis={t('الفرع', 'Branch')} categories={[t('الرياض', 'Riyadh'), t('جدة', 'Jeddah')]} series={[{ id: 'desks', name: t('مكاتب', 'Desks'), values: [120, 90] }, { id: 'chairs', name: t('كراسي', 'Chairs'), values: [80, 70] }]} />;

export const BarChartStacked: Sample = ({ t }) => <Charts.BarChart stacked title={t('المرتجعات حسب السبب', 'Returns by reason')} summary={t('أكثرها تغليف تالف.', 'Most have damaged packaging.')} axis={t('السبب', 'Reason')} categories={[t('تغليف تالف', 'Damaged packaging'), t('وصل متأخرًا', 'Arrived late')]} series={[{ id: 'online', name: t('المتجر', 'Online'), values: [42, 31] }, { id: 'shops', name: t('الفروع', 'Shops'), values: [16, 4] }]} />;

export const DonutChartMany: Sample = ({ t }) => <Figures.DonutChart label={t('الطلبات حسب المدينة', 'Orders by city')} parts={[t('الرياض', 'Riyadh'), t('جدة', 'Jeddah'), t('الدمام', 'Dammam'), t('مكة', 'Makkah'), t('أبها', 'Abha'), t('مدن أخرى', 'Other cities')].map((name, at) => ({ id: String(at), name, value: 70 - at * 9 }))} />;

export const GaugeChartTones: Sample = ({ t }) => (
  <div className="lib-row">
    {[45, 84, 97].map(value => <Figures.GaugeChart key={value} label={t('امتلاء المخزن', 'Warehouse space used')} value={value} max={100} limits={{ near: 80, past: 95 }} />)}
  </div>
);

/* ---------- values of a property that need more than the main example ---------- */
export const TooltipSides: Sample = ({ t }) => (
  <L.ButtonGroup label={t('جهة التلميح', 'Side of the tooltip')}>
    <L.Tooltip text={t('يفتح فوق الزر', 'Opens above the button')} side="block-start"><L.Button>{t('فوق', 'Above')}</L.Button></L.Tooltip>
    <L.Tooltip text={t('يفتح تحت الزر', 'Opens below the button')} side="block-end"><L.Button>{t('تحت', 'Below')}</L.Button></L.Tooltip>
    <L.Tooltip text={t('يفتح قبل الزر', 'Opens before the button')} side="inline-start"><L.Button>{t('قبل', 'Before')}</L.Button></L.Tooltip>
    <L.Tooltip text={t('يفتح بعد الزر', 'Opens after the button')} side="inline-end"><L.Button>{t('بعد', 'After')}</L.Button></L.Tooltip>
  </L.ButtonGroup>
);

export const IconButtonSides: Sample = ({ t }) => (
  <L.ButtonGroup label={t('جهة الاسم', 'Side of the name')}>
    <L.IconButton icon="edit" label={t('تعديل', 'Edit')} side="block-start" />
    <L.IconButton icon="copy" label={t('نسخ', 'Copy')} side="block-end" />
    <L.IconButton icon="download" label={t('تنزيل', 'Download')} side="inline-start" />
    <L.IconButton icon="trash" label={t('حذف', 'Delete')} side="inline-end" />
  </L.ButtonGroup>
);

export const ValueChangeTypes: Sample = ({ t }) => (
  <Content.KeyValueList items={[
    { label: t('الاسم', 'Name'), value: <span data-type="text"><L.ValueChange before={t('مكتب', 'Desk')} after={t('مكتب خشبي', 'Wooden desk')} /></span> },
    { label: t('المخزون', 'Stock'), value: <span data-type="number"><L.ValueChange before={40} after={1250} type="number" /></span> },
    { label: t('موعد التسليم', 'Delivery'), value: <span data-type="date"><L.ValueChange before="2026-12-22" after="2026-12-27" type="date" /></span> },
    { label: t('الرمز', 'Code'), value: <span data-type="code"><L.ValueChange before="DSK-14" after="DSK-14B" type="code" /></span> },
    { label: t('كلمة المرور', 'Password'), value: <span data-type="secret"><L.ValueChange before="" after="" type="secret" /></span> },
  ]}
  />
);

export const TwoLanguages: Sample = () => (
  <>
    <div lang="ar" dir="rtl"><L.LozemaProvider language="ar"><L.CopyButton value="1042" label="نسخ الرقم" /> <L.DateText value="2026-12-22" /></L.LozemaProvider></div>
    <div lang="en" dir="ltr"><L.LozemaProvider language="en"><L.CopyButton value="1042" label="Copy the number" /> <L.DateText value="2026-12-22" /></L.LozemaProvider></div>
  </>
);

export const ThemeProviderLooks: Sample = ({ t }) => {
  const { language } = L.useReader();
  return (
    <div className="lib-cards">
      {(['haly', 'haly-red', 'lozema-white', 'azure-classic', 'azure-accessible', 'azure-dark', 'contrast', 'device'] as const).map(look => (
        <div key={look} data-look={look}>
          <Shell.ThemeProvider part language={language} theme={look}>
            <Content.Card title={look}><L.Button variant="main">{t('حفظ', 'Save')}</L.Button></Content.Card>
          </Shell.ThemeProvider>
        </div>
      ))}
    </div>
  );
};

export const ThemeProviderDirections: Sample = () => (
  <div className="lib-cards">
    {(['rtl', 'ltr'] as const).map(direction => (
      <Shell.ThemeProvider key={direction} part language="ar" direction={direction}>
        <Content.Card title={direction}><L.Button icon="arrow">التالي</L.Button></Content.Card>
      </Shell.ThemeProvider>
    ))}
  </div>
);

export const ThemeProviderDigits: Sample = () => (
  <div className="lib-cards">
    {(['latn', 'arab'] as const).map(digits => (
      <div key={digits} data-digits={digits}>
        <Shell.ThemeProvider part language="ar" digits={digits}>
          <Content.Card title={digits}><L.DateText value="2026-12-22" /></Content.Card>
        </Shell.ThemeProvider>
      </div>
    ))}
  </div>
);

/* ---------- content that comes later ---------- */
export const AccordionLoads: Sample = ({ t }) => {
  const [orders, setOrders] = useState<string[] | null>(null);
  const load = async (id: string, open: boolean) => {
    if (id !== 'orders' || !open || orders) return;
    await wait(300);
    setOrders(['11077', '11076']);
  };
  return (
    <Content.Accordion
      onToggle={(id, open) => void load(id, open)}
      items={[
        { id: 'address', title: t('العنوان', 'Address'), open: true, content: t('الرياض، حي العليا', 'Olaya district, Riyadh') },
        { id: 'orders', title: t('آخر الطلبات', 'Last orders'), content: orders ? orders.map(id => <p key={id}><bdi className="lz-num">{id}</bdi></p>) : <L.Spinner label={t('جارٍ تحميل الطلبات', 'Loading the orders')} /> },
      ]}
    />
  );
};

export const ItemListMore: Sample = ({ t }) => {
  const [count, setCount] = useState(2);
  const [isLoading, setLoading] = useState(false);
  const all = [t('كرسي مكتب', 'Office chair'), t('مكتب خشبي', 'Wooden desk'), t('مصباح', 'Lamp'), t('خزانة ملفات', 'Filing cabinet')];
  const more = async () => {
    setLoading(true);
    await wait(300);
    setCount(all.length);
    setLoading(false);
  };
  return <Content.ItemList label={t('المنتجات', 'Products')} items={all.slice(0, count).map((title, at) => ({ id: String(at), title }))} loadingMore={isLoading} {...(count < all.length ? { onMore: () => void more() } : {})} />;
};

/* These stand on a helper that no application has, so their states show no code: the example of the component has it. */
/** The files of an order, with one answer of the storage that is not the usual one. */
function OrderFiles({ t, change, ...rest }: { t: Parameters<Sample>[0]['t']; change: Partial<Files.AttachmentStorage> } & Partial<Files.AttachmentManagerProps>) {
  const [storage] = useState((): Files.AttachmentStorage => ({ ...pageStorage(t, orderFiles(t), 0), ...change }));
  return <Files.AttachmentManager label={t('ملفات الطلب', 'Files of the order')} storage={storage} {...rest} />;
}
export const AttachmentsEmpty = (({ t }) => <OrderFiles t={t} change={{ list: async () => [] }} />) satisfies Sample;

export const AttachmentsLoading = (({ t }) => <OrderFiles t={t} change={{ list: unanswered }} />) satisfies Sample;

export const AttachmentsBroken = (({ t }) => <OrderFiles t={t} change={{ list: async () => { throw new Error(t('لا يوجد اتصال بالخادم', 'There is no connection to the server')); } }} />) satisfies Sample;

export const AttachmentsSlow = (({ t }) => <OrderFiles t={t} change={{ upload: async (_, { onProgress }) => { onProgress(0.4); return unanswered(); } }} />) satisfies Sample;

export const AttachmentsFail = (({ t }) => <OrderFiles t={t} change={{ upload: async () => { throw new Error(t('الصورة تالفة', 'The image is damaged')); } }} />) satisfies Sample;

export const AttachmentsDenied = (({ t }) => <OrderFiles t={t} rights={{ add: false, remove: false }} change={{ address: async () => { throw new Error(t('ليس لديك صلاحية لفتح هذا الملف', 'You do not have permission to open this file')); } }} />) satisfies Sample;

export const AttachmentsReadOnly = (({ t }) => <OrderFiles t={t} rights={{ add: false, remove: false }} change={{}} />) satisfies Sample;

export const SplitterClosed: Sample = ({ t }) => <Layout.Splitter height={160} panels={[{ id: 'orders', label: t('الطلبات', 'Orders'), size: 30, collapsible: true, collapsed: true, content: <p>{t('ثلاثة طلبات', 'Three orders')}</p> }, { id: 'order', label: t('الطلب', 'Order'), content: <p>{t('كرسيان ومكتب', 'Two chairs and a desk')}</p> }]} />;

export const SplitterFixed: Sample = ({ t }) => <Layout.Splitter disabled height={160} panels={[{ id: 'orders', label: t('الطلبات', 'Orders'), size: 30, content: <p>{t('ثلاثة طلبات', 'Three orders')}</p> }, { id: 'order', label: t('الطلب', 'Order'), content: <p>{t('كرسيان ومكتب', 'Two chairs and a desk')}</p> }]} />;

export const QrCodeEmpty: Sample = ({ t }) => <Codes.QrCode value="" label={t('رابط الطلب', 'Link of the order')} size={160} />;

export const QrCodeTooLong: Sample = ({ t }) => <Codes.QrCode value={'https://example.com/'.repeat(200)} label={t('رابط الطلب', 'Link of the order')} />;

export const ShortTextOpen: Sample = ({ t }) => <Reading.ShortText defaultOpen lines={1} text={t('اتصل العميل يوم الأحد وطلب تأجيل التسليم أسبوعًا لأن المكتب الجديد لم يجهز بعد. اتفقنا على أن يبقى الطلب في المستودع حتى نهاية الشهر دون رسوم تخزين. طلب أيضًا أن يصل المكتب مفككًا لأن المصعد ضيق.', 'The customer called on Sunday and asked to move the delivery by a week, because the new office is not ready. We agreed to keep the order in the warehouse until the end of the month without a storage fee. The desk should arrive in parts, because the lift is narrow.')} />;

export const AvatarGroupEmpty: Sample = ({ t }) => <L.Field group label={t('المسؤولون', 'Responsible')}><Reading.AvatarGroup label={t('المسؤولون', 'Responsible')} people={[]} /></L.Field>;

export const TimeRangeWrong: Sample = ({ t }) => {
  const [hours, setHours] = useState<Fields.TimeRange>({ from: '17:00', to: '09:00' });
  return <L.Field group label={t('ساعات العمل', 'Working hours')}><Fields.TimeRangePicker value={hours} onChange={setHours} /></L.Field>;
};

export const TimeRangeOff: Sample = ({ t }) => <L.Field group label={t('ساعات العمل', 'Working hours')}><Fields.TimeRangePicker disabled value={{ from: '09:00', to: '17:30' }} onChange={nothing} /></L.Field>;

export const TimeRangeRead: Sample = ({ t }) => <L.Field group label={t('ساعات العمل', 'Working hours')}><Fields.TimeRangePicker readOnly value={{ from: '09:00', to: '17:30' }} onChange={nothing} /></L.Field>;

export const QuantityWrong: Sample = ({ t }) => {
  const [weight, setWeight] = useState<{ value: number | null; unit: string }>({ value: 45, unit: 'kg' });
  return <L.Field label={t('وزن الطرد', 'Weight of the parcel')}><Fields.QuantityInput units={[{ id: 'g', text: t('جم', 'g'), factor: 1 }, { id: 'kg', text: t('كجم', 'kg'), factor: 1000 }]} max={30_000} value={weight.value} unit={weight.unit} onChange={(value, unit) => setWeight({ value, unit })} /></L.Field>;
};

export const QuantityOff: Sample = ({ t }) => <L.Field label={t('وزن الطرد', 'Weight of the parcel')}><Fields.QuantityInput disabled units={[{ id: 'g', text: t('جم', 'g'), factor: 1 }, { id: 'kg', text: t('كجم', 'kg'), factor: 1000 }]} value={2} unit="kg" onChange={nothing} /></L.Field>;

export const QuantityRead: Sample = ({ t }) => <L.Field label={t('وزن الطرد', 'Weight of the parcel')}><Fields.QuantityInput readOnly units={[{ id: 'g', text: t('جم', 'g'), factor: 1 }, { id: 'kg', text: t('كجم', 'kg'), factor: 1000 }]} value={2} unit="kg" onChange={nothing} /></L.Field>;

/** A drawn barcode in place of a camera. No code is shown here either. */
function Barcode({ t, source }: { t: Parameters<Sample>[0]['t']; source: () => Promise<MediaStream> }) {
  const [code, setCode] = useState<string | null>(null);
  return <L.Field label={t('باركود المنتج', 'Barcode of the product')}><Fields.BarcodeInput source={source} value={code} onChange={setCode} /></L.Field>;
}
export const BarcodeWrong: Sample = ({ t }) => {
  const [code, setCode] = useState<string | null>('2001234567890');
  return <L.Field label={t('باركود المنتج', 'Barcode of the product')}><Fields.BarcodeInput value={code} onChange={setCode} /></L.Field>;
};

export const BarcodeOff: Sample = ({ t }) => <L.Field label={t('باركود المنتج', 'Barcode of the product')}><Fields.BarcodeInput disabled value="2001234567893" onChange={nothing} /></L.Field>;

/** Without a barcode in the picture, so that it stays open. */
export const BarcodeAims = (({ t }) => <Barcode t={t} source={async () => barcodeStream('')} />) satisfies Sample;

export const BarcodeReads = (({ t }) => <Barcode t={t} source={async () => barcodeStream('2001234567893')} />) satisfies Sample;

export const BarcodeDenied = (({ t }) => <Barcode t={t} source={async () => { throw new DOMException('', 'NotAllowedError'); }} />) satisfies Sample;

export const AddressWrong: Sample = ({ t }) => {
  const [address, setAddress] = useState<Fields.Address>({ country: 'SA', building: '29', street: t('شارع العليا', 'Olaya Street'), short: 'RRRD29' });
  return <L.Field group label={t('عنوان الشحن', 'Shipping address')}><Fields.AddressEditor showProblems value={address} onChange={setAddress} /></L.Field>;
};

export const AddressOff: Sample = ({ t }) => <L.Field group label={t('عنوان الشحن', 'Shipping address')}><Fields.AddressEditor disabled value={{ country: 'EG', region: 'EG-C', city: t('مدينة نصر', 'Nasr City'), street: t('شارع مكرم عبيد', 'Makram Ebeid Street'), building: '14', floor: '3', unit: '12', landmark: t('بجوار الصيدلية', 'Beside the pharmacy') }} onChange={nothing} /></L.Field>;

export const AddressRead: Sample = ({ t }) => <L.Field group label={t('عنوان الشحن', 'Shipping address')}><Fields.AddressEditor readOnly value={{ country: 'EG', region: 'EG-C', city: t('مدينة نصر', 'Nasr City'), street: t('شارع مكرم عبيد', 'Makram Ebeid Street'), building: '14', floor: '3', unit: '12', landmark: t('بجوار الصيدلية', 'Beside the pharmacy') }} onChange={nothing} /></L.Field>;

export const RuleEmpty: Sample = ({ t }) => {
  const [rule, setRule] = useState<Rules.Rule>(Rules.emptyRule);
  return <Rules.RuleBuilder value={rule} onChange={setRule} events={[{ id: 'low', text: t('قلّ مخزون منتج', 'stock of a product is low'), fields: [{ name: 'Quantity', text: t('الكمية', 'Quantity'), type: 'number' }] }]} actions={[{ id: 'notify', text: t('أبلغ شخصًا', 'tell a person'), inputs: [{ name: 'to', label: t('الشخص', 'Person'), type: 'text' }] }]} />;
};

export const RuleWrong: Sample = ({ t }) => {
  const [rule, setRule] = useState<Rules.Rule>({ event: 'low', conditions: { match: 'all', rules: [] }, steps: [{ action: 'notify', values: {} }, { action: null, values: {} }] });
  return <Rules.RuleBuilder showProblems value={rule} onChange={setRule} events={[{ id: 'low', text: t('قلّ مخزون منتج', 'stock of a product is low'), fields: [{ name: 'Quantity', text: t('الكمية', 'Quantity'), type: 'number' }] }]} actions={[{ id: 'notify', text: t('أبلغ شخصًا', 'tell a person'), inputs: [{ name: 'to', label: t('الشخص', 'Person'), type: 'text' }] }]} />;
};

export const RuleOff: Sample = ({ t }) => <Rules.RuleBuilder disabled value={{ event: 'low', conditions: { match: 'all', rules: [{ field: 'Quantity', operator: 'less', value: 5 }] }, steps: [{ action: 'notify', values: { to: t('سارة', 'Sara') } }] }} onChange={nothing} events={[{ id: 'low', text: t('قلّ مخزون منتج', 'stock of a product is low'), fields: [{ name: 'Quantity', text: t('الكمية', 'Quantity'), type: 'number' }] }]} actions={[{ id: 'notify', text: t('أبلغ شخصًا', 'tell a person'), inputs: [{ name: 'to', label: t('الشخص', 'Person'), type: 'text' }] }]} />;

export const RecurrenceWrong: Sample = ({ t }) => {
  const [rule, setRule] = useState<Rules.Recurrence>({ start: '2026-12-27', every: 1, unit: 'week', weekdays: [], until: null });
  return <L.FormSection title={t('جرد المخزن', 'Stock count')}><Rules.RecurrenceEditor showProblems value={rule} onChange={setRule} /></L.FormSection>;
};

export const RecurrenceOff: Sample = ({ t }) => <L.FormSection title={t('جرد المخزن', 'Stock count')}><Rules.RecurrenceEditor disabled preview={0} value={{ start: '2026-12-27', every: 1, unit: 'day' }} onChange={nothing} /></L.FormSection>;

export const RecurrenceMonthly: Sample = ({ t }) => {
  const [rule, setRule] = useState<Rules.Recurrence>({ start: '2026-12-31', every: 1, unit: 'month', times: 4 });
  return <L.FormSection title={t('إغلاق الحسابات', 'Closing the books')}><Rules.RecurrenceEditor value={rule} onChange={setRule} /></L.FormSection>;
};

export const ComparisonSame: Sample = ({ t }) => <Compared.ComparisonViewer label={t('نسختان من الطلب', 'Two versions of the order')} records={[{ id: '1', title: t('النسخة 1', 'Version 1') }, { id: '2', title: t('النسخة 2', 'Version 2') }]} fields={[{ id: 'city', label: t('المدينة', 'City'), values: [t('جدة', 'Jeddah'), t('جدة', 'Jeddah')] }, { id: 'total', label: t('الإجمالي', 'Total'), values: [840, 840] }]} />;

export const ComparisonLoading: Sample = ({ t }) => <Compared.ComparisonViewer loading label={t('نسختان من الطلب', 'Two versions of the order')} records={[]} fields={[]} />;

export const ComparisonEmpty: Sample = ({ t }) => <Compared.ComparisonViewer label={t('نسختان من الطلب', 'Two versions of the order')} records={[]} fields={[]} />;

export const HeatmapTones: Sample = ({ t }) => <Heat.Heatmap numbers={false} title={t('الزيارات حسب الأسبوع', 'Visits by week')} rows={[{ id: 'web', text: t('الموقع', 'Website') }, { id: 'app', text: t('التطبيق', 'App') }]} columns={[1, 2, 3, 4].map(week => ({ id: String(week), text: String(week) }))} values={[[120, 180, 260, 410], [90, 60, 300, 520]]} />;

export const HeatmapLoading: Sample = ({ t }) => <Heat.Heatmap loading title={t('الزيارات حسب الأسبوع', 'Visits by week')} rows={[]} columns={[]} values={[]} />;

export const HeatmapEmpty: Sample = ({ t }) => <Heat.Heatmap title={t('الزيارات حسب الأسبوع', 'Visits by week')} rows={[]} columns={[]} values={[]} empty={t('لا زيارات في هذا الشهر بعد', 'No visits in this month yet')} />;

export const ArrangeGrid: Sample = ({ t }) => {
  const [order, setOrder] = useState(['cover', 'front', 'side', 'back', 'size']);
  const names: Record<string, string> = { cover: t('الغلاف', 'Cover'), front: t('من الأمام', 'Front'), side: t('من الجانب', 'Side'), back: t('من الخلف', 'Back'), size: t('المقاسات', 'Sizes') };
  return <Arranged.Arrange layout="grid" label={t('صور المنتج', 'Pictures of the product')} items={order.map(id => ({ id, label: names[id]!, fixed: id === 'cover' }))} onChange={setOrder} />;
};

export const ArrangeOff: Sample = ({ t }) => <Arranged.Arrange disabled label={t('خطوات الموافقة', 'Steps of the approval')} items={[{ id: 'lead', label: t('المدير المباشر', 'Direct manager') }, { id: 'finance', label: t('المالية', 'Finance') }]} onChange={nothing} />;

export const ArrangeEmpty: Sample = ({ t }) => <Arranged.Arrange label={t('خطوات الموافقة', 'Steps of the approval')} items={[]} onChange={nothing} empty={t('لا خطوات بعد', 'No steps yet')} />;

export const SchedulerWeek: Sample = ({ t }) => {
  const [date, setDate] = useState('2026-12-22');
  const [view, setView] = useState<Plans.SchedulerView>('week');
  const rooms = [{ id: 'large', text: t('القاعة الكبيرة', 'Large room'), detail: t('20 مقعدًا', '20 seats') }, { id: 'small', text: t('القاعة الصغيرة', 'Small room'), detail: t('6 مقاعد', '6 seats') }];
  const [events, setEvents] = useState<readonly Plans.SchedulerEvent[]>([
    { id: 'daily', title: t('اجتماع يومي', 'Daily meeting'), row: 'small', start: '2026-12-20T06:00:00Z', end: '2026-12-20T06:30:00Z', days: ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'], tone: 'info', fixed: true },
    { id: 'offer', title: t('عرض للعميل', 'Offer to a customer'), row: 'large', start: '2026-12-22T10:00:00Z', end: '2026-12-22T11:30:00Z', tone: 'success' },
  ]);
  return <Plans.Scheduler label={t('حجز القاعات', 'Room bookings')} rows={rooms} events={events} view={view} onViewChange={setView} date={date} onDateChange={setDate} work={{ from: '08:00', to: '16:00', days: [0, 1, 2, 3, 4] }} onChange={({ event, start, end, row }) => setEvents(events.map(one => (one.id === event.id ? { ...one, start, end, row } : one)))} />;
};

export const SchedulerLocked: Sample = ({ t }) => {
  const [date, setDate] = useState('2026-12-22');
  return <Plans.Scheduler readOnly label={t('حجز القاعات', 'Room bookings')} rows={[{ id: 'large', text: t('القاعة الكبيرة', 'Large room') }]} events={[{ id: 'offer', title: t('عرض للعميل', 'Offer to a customer'), row: 'large', start: '2026-12-22T10:00:00Z', end: '2026-12-22T11:30:00Z' }]} view="day" onViewChange={nothing} date={date} onDateChange={setDate} />;
};

export const SchedulerLoading: Sample = ({ t }) => <Plans.Scheduler loading label={t('حجز القاعات', 'Room bookings')} rows={[]} events={[]} view="day" onViewChange={nothing} date="2026-12-22" onDateChange={nothing} />;

export const SchedulerEmpty: Sample = ({ t }) => <Plans.Scheduler label={t('حجز القاعات', 'Room bookings')} rows={[]} events={[]} view="day" onViewChange={nothing} date="2026-12-22" onDateChange={nothing} empty={t('لا قاعات بعد', 'No rooms yet')} />;

export const GanttTooEarly: Sample = ({ t }) => {
  const [tasks, setTasks] = useState<readonly Plans.GanttTask[]>([
    { id: 'order', text: t('طلب الأجهزة', 'Order the devices'), start: '2026-12-20', end: '2026-12-26', progress: 60 },
    { id: 'train', text: t('تدريب الفريق', 'Train the team'), start: '2026-12-24', end: '2026-12-30', after: ['order'] },
  ]);
  return <Plans.GanttChart label={t('نظام المخزن', 'Stock system')} tasks={tasks} scale="days" onChange={({ id, start, end }) => setTasks(tasks.map(task => (task.id === id ? { ...task, start, end } : task)))} />;
};

export const GanttLocked: Sample = ({ t }) => <Plans.GanttChart readOnly label={t('خطة العام', 'Plan of the year')} scale="months" tasks={[{ id: 'a', text: t('الدراسة', 'Research'), start: '2026-09-01', end: '2026-10-15', progress: 100, tone: 'success' }, { id: 'b', text: t('البناء', 'Building'), start: '2026-10-16', end: '2027-02-28', progress: 45, after: ['a'] }]} />;

export const GanttLoading: Sample = ({ t }) => <Plans.GanttChart loading label={t('خطة العام', 'Plan of the year')} tasks={[]} />;

export const GanttEmpty: Sample = ({ t }) => <Plans.GanttChart label={t('خطة العام', 'Plan of the year')} tasks={[]} empty={t('لا مهام في هذه الخطة بعد', 'No tasks in this plan yet')} />;

/* ---------- more that a component can do ---------- */
export const ButtonIconEnd: Sample = ({ t }) => <L.Button variant="main" iconEnd="next">{t('التالي', 'Next')}</L.Button>;

export const ComboboxFree: Sample = ({ t }) => {
  const [reason, setReason] = useState<string | null>(t('تأخر الشحن', 'Late delivery'));
  const items = [t('تأخر الشحن', 'Late delivery'), t('غيّر العميل رأيه', 'The customer changed their mind'), t('مقاس غير مناسب', 'Wrong size')].map(text => ({ value: text, text }));
  return <L.Field label={t('سبب الإرجاع', 'Reason for the return')} hint={t('اختر سببًا أو اكتب غيره', 'Choose a reason or write another one')}><L.Combobox free clearable items={items} value={reason} onChange={setReason} /></L.Field>;
};

export const MultiSelectAll: Sample = ({ t }) => {
  const items = [t('مكاتب', 'Desks'), t('كراسي', 'Chairs'), t('إضاءة', 'Lamps'), t('خزائن', 'Cabinets'), t('كنب', 'Couches')].map((text, at) => ({ value: String(at), text }));
  const [chosen, setChosen] = useState<string[]>([]);
  return <L.Field label={t('الفئات', 'Categories')}><L.MultiSelect all items={items} value={chosen} onChange={setChosen} /></L.Field>;
};

export const CalendarWeeks: Sample = ({ t }) => {
  const [day, setDay] = useState<string | null>('2026-12-22');
  return <L.LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ weekNumbers: true, weekStart: 1, now: '2026-12-22T09:00:00Z' }}><L.Calendar value={day} onChange={setDay} /></L.LozemaProvider>;
};

export const DatePickerClearable: Sample = ({ t }) => {
  const [day, setDay] = useState<string | null>('2026-12-22');
  return <L.Field label={t('تاريخ الانتهاء', 'End date')}><L.DatePicker clearable value={day} onChange={setDay} /></L.Field>;
};

export const DateRangeTwoMonths: Sample = ({ t }) => {
  const [period, setPeriod] = useState<L.DateRange>({ from: '2026-12-22', to: '2027-01-05' });
  return <L.Field label={t('الإجازة', 'Holiday')} group><L.DateRangePicker twoMonths value={period} onChange={setPeriod} /></L.Field>;
};

export const WizardVertical: Sample = ({ t }) => {
  const [step, setStep] = useState(2);
  const names = [t('الشركة', 'Company'), t('العنوان', 'Address'), t('الضرائب', 'Taxes'), t('الشحن', 'Shipping'), t('الدفع', 'Payment'), t('المراجعة', 'Review')];
  return <L.Wizard vertical label={t('إعداد المتجر', 'Set up the store')} current={step} onStep={setStep} onFinish={nothing} steps={names.map((title, at) => ({ id: String(at), title, content: <L.Field label={title}><L.TextInput /></L.Field> }))} />;
};

export const ItemListChosen: Sample = ({ t }) => {
  const [chosen, setChosen] = useState(['1']);
  return <Content.ItemList label={t('المنتجات', 'Products')} chosen={chosen} onChoose={setChosen} items={[t('كرسي مكتب', 'Office chair'), t('مصباح', 'Lamp'), t('خزانة', 'Cabinet')].map((title, at) => ({ id: String(at), title }))} />;
};

export const SliderMarks: Sample = ({ t }) => {
  const [stock, setStock] = useState(20);
  return <L.Field label={t('حد إعادة الطلب', 'Reorder level')}><Advanced.Slider value={stock} onChange={setStock} marks={[{ value: 0 }, { value: 20, text: t('المعتاد', 'Usual') }, { value: 75, text: t('موسم', 'Season') }]} /></L.Field>;
};

export const RangeSliderMarks: Sample = ({ t }) => {
  const [price, setPrice] = useState<[number, number]>([200, 600]);
  return <L.Field group label={t('السعر', 'Price')}><Advanced.RangeSlider value={price} onChange={setPrice} max={1000} step={50} marks={[{ value: 0 }, { value: 500, text: t('المتوسط', 'Average') }, { value: 1000 }]} /></L.Field>;
};

export const LineChartNotes: Sample = ({ t }) => <Charts.LineChart title={t('الطلبات', 'Orders')} summary={t('قفزت الطلبات يوم العرض.', 'Orders jumped on the day of the offer.')} axis={t('اليوم', 'Day')} categories={['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']} series={[{ id: 'orders', name: t('الطلبات', 'Orders'), values: [31, 29, 74, 40, 38] }]} notes={[{ at: 2, text: t('بدأ عرض نهاية السنة', 'The offer of the year\'s end began') }]} />;

export const ColumnChartNotes: Sample = ({ t }) => <Charts.ColumnChart title={t('المبيعات', 'Sales')} summary={t('ديسمبر هو الأعلى.', 'December is the highest.')} axis={t('الشهر', 'Month')} categories={[t('أكتوبر', 'October'), t('نوفمبر', 'November'), t('ديسمبر', 'December')]} series={[{ id: 'sales', name: t('المبيعات', 'Sales'), values: [310, 290, 740] }]} notes={[{ at: 2, text: t('فُتح الفرع الثاني', 'The second branch opened') }]} />;

export const RichTextPlaceholders: Sample = ({ t }) => {
  const [text, setText] = useState(`<p>${t('مرحبًا {{customer}}، طلبك في الطريق.', 'Hello {{customer}}, your order is on its way.')}</p>`);
  return <L.Field label={t('رسالة الشحن', 'Message about the delivery')}><Rich.RichTextEditor value={text} onChange={setText} placeholders={[{ name: 'customer', text: t('اسم العميل', 'Name of the customer') }, { name: 'order', text: t('رقم الطلب', 'Number of the order') }]} /></L.Field>;
};

export const CommentThreadKept: Sample = ({ t }) => {
  const [gone, setGone] = useState<string[]>(['1']);
  const said = [
    { id: '1', author: { name: 'Mona Ali' }, at: '2026-12-20T09:00:00Z', text: t('رقم خاطئ', 'Wrong number') },
    { id: '2', author: { name: 'Sami Omar' }, at: '2026-12-20T10:00:00Z', text: t('هذا إيصال التسليم.', 'This is the receipt of the delivery.'), own: true, files: [{ id: 'receipt', name: 'receipt-1042.pdf', size: 184_320, href: '#receipt' }] },
  ];
  return <Records.CommentThread comments={said.map(one => ({ ...one, deleted: gone.includes(one.id) }))} onAdd={async () => undefined} onDelete={async id => setGone([...gone, id])} attach={{ accept: '.pdf,image/*', maxFiles: 5, upload: async file => file.name }} />;
};

/* ---------- special charts ---------- */
export const SankeyEmpty: Sample = ({ t }) => <Special.SankeyChart title={t('حركة البضاعة', 'How goods move')} summary={t('لا حركة بعد.', 'Nothing has moved yet.')} nodes={[]} links={[]} />;

export const TreeMapPlain: Sample = ({ t }) => (
  <Special.TreeMap
    height={200}
    title={t('الطلبات حسب المدينة', 'Orders by city')}
    summary={t('الرياض وجدة أكثر من النصف.', 'Riyadh and Jeddah are more than half.')}
    items={[{ id: 'riyadh', name: t('الرياض', 'Riyadh'), value: 420 }, { id: 'jeddah', name: t('جدة', 'Jeddah'), value: 310 }, { id: 'dammam', name: t('الدمام', 'Dammam'), value: 180 }, { id: 'cairo', name: t('القاهرة', 'Cairo'), value: 160 }, { id: 'abha', name: t('أبها', 'Abha'), value: 60 }, { id: 'tabuk', name: t('تبوك', 'Tabuk'), value: 25 }, { id: 'hail', name: t('حائل', 'Hail'), value: 8 }]}
  />
);

export const TreeMapEmpty: Sample = ({ t }) => <Special.TreeMap title={t('الطلبات حسب المدينة', 'Orders by city')} summary={t('لا طلبات بعد.', 'No orders yet.')} items={[]} />;

export const PolarHours: Sample = ({ t }) => (
  <Special.PolarChart
    type="bars"
    title={t('الطلبات حسب الساعة', 'Orders by hour')}
    summary={t('أكثر الطلبات بين الثامنة والعاشرة مساءً.', 'Most orders come between eight and ten in the evening.')}
    axis={t('الساعة', 'Hour')}
    categories={['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20', '22']}
    series={[{ id: 'orders', name: t('الطلبات', 'Orders'), values: [18, 6, 2, 5, 22, 41, 48, 39, 44, 61, 86, 57] }]}
  />
);

export const PolarGap: Sample = ({ t }) => (
  <Special.PolarChart
    height={240}
    title={t('تقييم مورد جديد', 'Rating of a new supplier')}
    summary={t('لم يُقيَّم الدعم بعد.', 'The support is not rated yet.')}
    axis={t('المعيار', 'Criterion')}
    categories={[t('الجودة', 'Quality'), t('السرعة', 'Speed'), t('السعر', 'Price'), t('الدعم', 'Support'), t('الالتزام', 'Reliability')]}
    series={[{ id: 'new', name: t('التقييم', 'Rating'), values: [7, 8, 6, null, 9] }]}
  />
);

export const PolarEmpty: Sample = ({ t }) => <Special.PolarChart title={t('الطلبات حسب الساعة', 'Orders by hour')} summary={t('لا طلبات بعد.', 'No orders yet.')} axis={t('الساعة', 'Hour')} categories={[]} series={[]} />;

export const RangePlain: Sample = ({ t }) => {
  const [range, setRange] = useState<readonly [number, number]>([1, 3]);
  return <Special.RangeSelector label={t('مراحل المشروع', 'Phases of the project')} categories={[t('دراسة', 'Research'), t('تصميم', 'Design'), t('بناء', 'Building'), t('اختبار', 'Testing'), t('تشغيل', 'Launch')]} value={range} onChange={setRange} />;
};

export const RangeOff: Sample = ({ t }) => <Special.RangeSelector disabled label={t('فترة التقرير', 'Period of the report')} categories={['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01']} values={[3, 5, 4, 8, 7, 9]} value={[2, 4]} onChange={nothing} />;

export const FlowDown: Sample = ({ t }) => (
  <Flow.FlowDiagram
    direction="down"
    label={t('اعتماد المصروف', 'Approval of an expense')}
    nodes={[
      { id: 'sent', name: t('إرسال المصروف', 'Expense sent'), kind: 'end' },
      { id: 'large', name: t('أكثر من 5,000؟', 'More than 5,000?'), kind: 'decision' },
      { id: 'manager', name: t('المدير المباشر', 'Line manager'), note: t('وافق اليوم', 'Agreed today'), tone: 'success' },
      { id: 'finance', name: t('المدير المالي', 'Finance manager'), note: t('ينتظر منذ يومين', 'Waiting for two days'), tone: 'warning' },
      { id: 'paid', name: t('الدفع', 'Payment'), kind: 'end' },
    ]}
    links={[
      { from: 'sent', to: 'manager' }, { from: 'manager', to: 'large' }, { from: 'large', to: 'finance', name: t('نعم', 'Yes') },
      { from: 'large', to: 'paid', name: t('لا', 'No') }, { from: 'finance', to: 'paid' }, { from: 'finance', to: 'sent', name: t('إعادة', 'Return') },
    ]}
  />
);

export const FlowEmpty: Sample = ({ t }) => <Flow.FlowDiagram label={t('مسار جديد', 'A new process')} nodes={[]} links={[]} onChange={nothing} />;

const FormulaScene = ({ t, value, ...rest }: Pick<Parameters<Sample>[0], 't'> & Partial<Formulas.FormulaEditorProps>) => {
  const [formula, setFormula] = useState(value ?? '');
  return (
    <L.Field label={t('سعر الوحدة', 'Unit price')}>
      <Formulas.FormulaEditor fields={[{ id: 'total', name: t('الإجمالي', 'Total'), type: 'number', example: 960 }, { id: 'count', name: t('العدد', 'Quantity'), type: 'number', example: 0 }]} gives="number" value={formula} onChange={setFormula} {...rest} />
    </L.Field>
  );
};
export const FormulaText = (({ t }) => <FormulaScene t={t} gives="text" value={`IF([total] > 500, "${t('كبير', 'large')}", "${t('صغير', 'small')}")`} />) satisfies Sample;
export const FormulaYesNo = (({ t }) => <FormulaScene t={t} gives="yesno" value="[total] > 500" />) satisfies Sample;
export const FormulaDate = (({ t }) => <FormulaScene t={t} gives="date" value="DATE(2026, 12, 22)" />) satisfies Sample;
export const FormulaWrong = (({ t }) => <FormulaScene t={t} value="ROUND([total] / ([count] + 1, 2)" />) satisfies Sample;
export const FormulaZero = (({ t }) => <FormulaScene t={t} value="[total] / [count]" />) satisfies Sample;
export const FormulaOff = (({ t }) => <FormulaScene t={t} disabled value="[total] / 2" />) satisfies Sample;
export const FormulaRead = (({ t }) => <FormulaScene t={t} readOnly value="[total] / 2" />) satisfies Sample;

/* As for the files of an order: one answer of the storage is not the usual one. */
function Project({ t, change = {}, first, ...rest }: { t: Parameters<Sample>[0]['t']; change?: Partial<Folders.FileStorage>; first?: ReturnType<typeof projectFiles> } & Partial<Folders.FileManagerProps>) {
  const [storage] = useState((): Folders.FileStorage => ({ ...treeStorage(t, first, 0), ...change }));
  return <Folders.FileManager label={t('ملفات المشروع', 'Files of the project')} storage={storage} {...rest} />;
}
export const FolderCards = (({ t }) => <Project t={t} view="cards" />) satisfies Sample;
export const FolderEmpty = (({ t }) => <Project t={t} first={[]} />) satisfies Sample;
export const FolderLoading = (({ t }) => <Project t={t} change={{ open: unanswered }} />) satisfies Sample;
export const FolderBroken = (({ t }) => <Project t={t} change={{ open: async () => { throw new Error(t('لا يوجد اتصال بالخادم', 'There is no connection to the server')); } }} />) satisfies Sample;
export const FolderSlow = (({ t }) => <Project t={t} change={{ upload: async (_file, _folder, { onProgress }) => { onProgress(0.4); return unanswered(); } }} />) satisfies Sample;
export const FolderFail = (({ t }) => <Project t={t} change={{ upload: async () => { throw new Error(t('لا توجد مساحة كافية', 'There is not enough room')); } }} />) satisfies Sample;
export const FolderDenied = (({ t }) => <Project t={t} change={{ remove: async () => { throw new Error(t('ليس لديك صلاحية لهذا الإجراء', 'You may not do this')); } }} />) satisfies Sample;
export const FolderReadOnly = (({ t }) => {
  const nothingElse = { rename: false, move: false, remove: false };
  return <Project t={t} change={{ open: async (folder, tools) => {
    const found = await treeStorage(t, undefined, 0).open(folder, tools);
    return { ...found, can: { addFiles: false, addFolders: false }, entries: found.entries.map(entry => ({ ...entry, can: nothingElse })) };
  } }} />;
}) satisfies Sample;

/* The files stand on a helper of the examples, as those of the storages do. */
const Viewed = ({ make, ...rest }: Omit<Documents.DocumentViewerProps, 'src'> & { make: () => string | Blob }) => {
  const [file] = useState(make);
  return <Documents.DocumentViewer src={file} height={460} {...rest} />;
};
/** A file that is lost on its way the first time. */
const unsteady = (text: string) => {
  const file = new Blob([text]);
  let tries = 0;
  file.stream = () => (tries++ ? new Blob([text]).stream() : new ReadableStream({ start: control => control.error(new Error('lost')) }));
  return file;
};
export const DocumentSheets = (({ t }) => <Viewed name={t('قائمة الأسعار.xlsx', 'Price list.xlsx')} make={() => prices(t)} />) satisfies Sample;
export const DocumentSlides = (({ t }) => <Viewed name={t('خطة الافتتاح.pptx', 'Opening plan.pptx')} make={() => launch(t)} />) satisfies Sample;

export const DocumentPicture: Sample = ({ t }) => <Documents.DocumentViewer name={t('الكرسي.jpg', 'Chair.jpg')} src={pictures.chairFront} height={460} />;

export const DocumentText = (({ t }) => <Viewed name={t('ملاحظات.txt', 'Notes.txt')} make={() => new Blob([t('اجتماع الأربعاء\n\n- مراجعة عقد التوريد\n- موعد التسليم 20 يناير', 'Meeting on Wednesday\n\n- Look at the supply contract\n- Delivery on 20 January')])} />) satisfies Sample;
export const DocumentLoading = (({ t }) => <Viewed name={t('العقد.docx', 'Contract.docx')} download={null} make={() => { const held = new Blob([]); held.stream = () => new ReadableStream(); return held; }} />) satisfies Sample;
export const DocumentBroken = (({ t }) => <Viewed name={t('العقد.docx', 'Contract.docx')} make={() => new Blob(['PK damaged'])} />) satisfies Sample;
export const DocumentGone = (({ t }) => <Viewed name={t('ملاحظات.txt', 'Notes.txt')} make={() => unsteady(t('وصل الملف في المحاولة الثانية', 'The file came at the second try'))} />) satisfies Sample;
export const DocumentLarge = (({ t }) => <Viewed name={t('التقرير السنوي.docx', 'Annual report.docx')} download="#report" maxSize={10} make={() => new Blob(['more than ten bytes'])} />) satisfies Sample;

export const DocumentUnknown: Sample = ({ t }) => <Documents.DocumentViewer name={t('المخطط.dwg', 'Floor plan.dwg')} src="#plan" height={460} />;

export const DocumentEmpty = (({ t }) => <Viewed name={t('جديد.txt', 'New.txt')} make={() => new Blob([])} />) satisfies Sample;

const PeriodScene = ({ t, value, ...rest }: Pick<Parameters<Sample>[0], 't'> & Partial<Dates.DynamicDateRangeProps>) => {
  const [period, setPeriod] = useState(value ?? null);
  return <L.Field group label={t('تاريخ الطلب', 'Order date')}><Dates.DynamicDateRange value={period} onChange={setPeriod} {...rest} /></L.Field>;
};
export const DynamicQuarter = (({ t }) => <PeriodScene t={t} value={{ kind: 'this', unit: 'quarter' }} />) satisfies Sample;
export const DynamicAround = (({ t }) => <PeriodScene t={t} value={{ kind: 'around', before: 3, after: 10 }} />) satisfies Sample;
export const DynamicBetween = (({ t }) => <PeriodScene t={t} value={{ kind: 'between', from: '2026-12-01', to: '2026-12-22' }} />) satisfies Sample;
export const DynamicOwn = (({ t }) => <PeriodScene t={t} value={{ kind: 'between', from: '2026-07-01', to: '2027-06-30' }} own={[{ text: t('السنة المالية 2026/2027', 'Fiscal year 2026/2027'), rule: { kind: 'between', from: '2026-07-01', to: '2027-06-30' } }]} offers={['this-month', 'toDate-year', 'last']} />) satisfies Sample;
export const DynamicOff = (({ t }) => <PeriodScene t={t} disabled value={{ kind: 'last', count: 3, unit: 'month' }} />) satisfies Sample;
export const DynamicRead = (({ t }) => <PeriodScene t={t} readOnly value={{ kind: 'last', count: 3, unit: 'month' }} />) satisfies Sample;

const FilterScene = ({ t, start, shown }: Pick<Parameters<Sample>[0], 't'> & { start: readonly Filters.FilterCondition[]; shown: readonly string[] }) => {
  const [conditions, setConditions] = useState(start);
  const [ids, setIds] = useState(shown);
  const filters = Filters.useConditionFilters([{ name: 'City', text: t('المدينة', 'City'), type: 'text' }, { name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' }], conditions, setConditions);
  return <Filters.FilterSet filters={filters} shown={ids} usual={['City', 'Total']} onShown={setIds} search="" onSearch={nothing} onClear={() => setConditions([])} />;
};
export const FiltersHidden = (({ t }) => <FilterScene t={t} shown={['City']} start={[{ field: 'City', operator: 'without', value: t('الرياض', 'Riyadh') }, { field: 'Total', operator: 'more', value: 1500 }]} />) satisfies Sample;
export const FiltersNone = (({ t }) => <FilterScene t={t} shown={['City', 'Total']} start={[]} />) satisfies Sample;
const ConditionScene = ({ t, value, disabled }: Pick<Parameters<Sample>[0], 't'> & { value: Filters.FilterCondition | null; disabled?: boolean }) => (
  <L.Field group label={t('الإجمالي', 'Total')}><Filters.ConditionFilter disabled={disabled} field={{ name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' }} value={value} onChange={nothing} /></L.Field>
);
export const ConditionEmpty = (({ t }) => <ConditionScene t={t} value={null} />) satisfies Sample;
export const ConditionBetween = (({ t }) => <ConditionScene t={t} value={{ field: 'Total', operator: 'between', value: [500, 1500] }} />) satisfies Sample;
export const ConditionOff = (({ t }) => <ConditionScene t={t} disabled value={{ field: 'Total', operator: 'more', value: 1500 }} />) satisfies Sample;
export const FilterButtonOff = (({ t }) => <L.Field group label={t('المخزون', 'Stock')}><Filters.FilterButton disabled label={t('المخزون', 'Stock')} active={null}>{null}</Filters.FilterButton></L.Field>) satisfies Sample;

export const PickerMore: Sample = ({ t }) => {
  const [open, setOpen] = useState(false);
  const products = [{ id: '001', name: t('مضخة', 'Pump') }, { id: '002', name: t('خرطوم', 'Hose') }, { id: '003', name: t('صمام', 'Valve') }];
  const fields: Pickers.FilterField[] = [{ name: 'Name', text: t('الاسم', 'Name'), type: 'text' }];
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('اختيار منتجات', 'Choose products')}</L.Button>
      <Pickers.RecordPicker<(typeof products)[number]>
        open={open} title={t('اختيار منتجات', 'Choose products')} onClose={() => setOpen(false)} onAnswer={() => setOpen(false)}
        columns={[{ id: 'id', title: t('الرمز', 'Code'), show: one => one.id }, { id: 'name', title: t('الاسم', 'Name'), show: one => one.name }]}
        keyOf={one => one.id} nameOf={one => one.name}
        onLoad={({ skip, take }) => Promise.resolve({ records: products.slice(skip, skip + take), total: products.length })}
        onFindCodes={codes => Promise.resolve(products.filter(one => codes.includes(one.id)).map(one => ({ code: one.id, record: one })))}
        filterFields={fields} ruleFields={fields}
      />
    </>
  );
};

export const MessagesErrors = (({ t }) => (
  <>
    <Messages.MessageCenter messages={[{ message: t('اكتب اسم المنتج.', 'Enter the name of the product.'), fieldId: 'only-name' }, { message: t('اختر التصنيف.', 'Choose a category.') }]} />
    <L.Field id="only-name" label={t('الاسم', 'Name')} error={t('اكتب اسم المنتج.', 'Enter the name of the product.')}><L.TextInput defaultValue="" /></L.Field>
  </>
)) satisfies Sample;
export const MessagesGood = (({ t }) => {
  const [messages, setMessages] = useState<readonly Messages.PageMessage[]>([{ tone: 'success', message: t('تم استيراد 38 منتجًا.', '38 products were imported.') }, { tone: 'info', message: t('تُحدَّث الأسعار الليلة.', 'The prices are updated tonight.') }]);
  return <Messages.MessageCenter messages={messages} onDismiss={gone => setMessages(messages.filter(one => one.message !== gone.message))} />;
}) satisfies Sample;
export const MessagesDialog = (({ t }) => {
  const [isOpen, setOpen] = useState(false);
  const [code, setCode] = useState('A-7');
  const { messages, put, remove } = Messages.useMessages();
  /* Each source replaces only what it said itself. */
  const save = () => {
    put('form', code ? [] : [{ message: t('اكتب الكود.', 'Enter the code.'), fieldId: 'warehouse-code' }]);
    put('server', [{ tone: 'warning', message: t('المخزن المجاور فيه أصناف بلا كود.', 'The next warehouse has items without a code.') }]);
  };
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('مخزن جديد', 'New warehouse')}</L.Button>
      <L.Dialog open={isOpen} title={t('مخزن جديد', 'New warehouse')} onClose={() => setOpen(false)} footer={<><Messages.MessageCenter messages={messages} onDismiss={remove} /><L.Button variant="main" onClick={save}>{t('حفظ', 'Save')}</L.Button></>}>
        <L.Field id="warehouse-code" label={t('الكود', 'Code')} {...Messages.fieldMessage(messages, 'warehouse-code')}><L.TextInput value={code} onChange={setCode} /></L.Field>
      </L.Dialog>
    </>
  );
}) satisfies Sample;
export const WorkDialogSizes: Sample = ({ t }) => {
  const [size, setSize] = useState<'sm' | 'md' | 'lg' | null>(null);
  return (
    <>
      <L.ButtonGroup label={t('المقاس عند الفتح', 'Size at first')} joined>
        <L.Button onClick={() => setSize('sm')}>{t('صغير', 'Small')}</L.Button>
        <L.Button onClick={() => setSize('md')}>{t('متوسط', 'Medium')}</L.Button>
        <L.Button onClick={() => setSize('lg')}>{t('كبير', 'Large')}</L.Button>
      </L.ButtonGroup>
      <Work.WorkDialog open={size !== null} size={size ?? 'md'} movable resizable title={t('الشروط', 'Terms')} onClose={() => setSize(null)} footer={<L.CloseButton />}>{t('يمكن الإرجاع خلال 14 يومًا.', 'Returns are possible for 14 days.')}</Work.WorkDialog>
    </>
  );
};

/* ---------- charts for reports ---------- */
export const ComboStacked: Sample = ({ t }) => (
  <Reports.ComboChart
    stacked title={t('الطلبات حسب القناة', 'Orders by channel')} summary={t('أكثر الطلبات من المتجر، وارتفع متوسط الطلب.', 'Most orders come from the shop, and the average order rose.')}
    categoryName={t('الشهر', 'Month')} categories={[t('يناير', 'Jan'), t('فبراير', 'Feb'), t('مارس', 'Mar'), t('أبريل', 'Apr')]}
    first={{ title: t('عدد الطلبات', 'Number of orders'), format: value => t(`${value} طلبًا`, `${value} orders`) }}
    second={{ title: t('متوسط الطلب بالريال', 'Average order in SAR'), format: value => t(`${value} ر.س`, `SAR ${value}`) }}
    series={[
      { id: 'shop', name: t('المتجر', 'Shop'), values: [120, 140, 150, 170], goals: [200, 210, 220, 230] },
      { id: 'phone', name: t('الهاتف', 'Phone'), values: [60, 55, 70, 80] },
      { id: 'average', name: t('متوسط الطلب', 'Average order'), as: 'line', axis: 'second', values: [310, 330, 325, 360] },
    ]}
  />
);

export const ComboOneAxis: Sample = ({ t }) => (
  <Reports.ComboChart
    title={t('الإيراد والتكلفة', 'Income and cost')} summary={t('التكلفة تحت الإيراد كل شهر.', 'The cost is below the income in every month.')}
    categoryName={t('الشهر', 'Month')} categories={[t('يناير', 'Jan'), t('فبراير', 'Feb'), t('مارس', 'Mar'), t('أبريل', 'Apr')]} first={{ title: t('بالألف ر.س', 'In thousand SAR'), format: value => t(`${value} ألف ر.س`, `SAR ${value}K`) }}
    series={[{ id: 'income', name: t('الإيراد', 'Income'), values: [80, 95, 90, 120] }, { id: 'cost', name: t('التكلفة', 'Cost'), as: 'line', values: [60, 71, 74, null] }]}
    notes={[{ at: 3, text: t('التكلفة لم تُقفل بعد.', 'The cost is not closed yet.') }]}
  />
);

export const ComboBelowZero: Sample = ({ t }) => (
  <Reports.ComboChart
    title={t('التغير في المخزون', 'Change of the stock')} summary={t('نقص المخزون في فبراير ومارس.', 'The stock fell in February and March.')}
    categoryName={t('الشهر', 'Month')} categories={[t('يناير', 'Jan'), t('فبراير', 'Feb'), t('مارس', 'Mar'), t('أبريل', 'Apr')]}
    first={{ title: t('قطع', 'Pieces'), format: value => t(`${value} قطعة`, `${value} pieces`) }} second={{ title: t('نسبة التغير', 'Change in percent'), format: value => `${value}%` }}
    series={[{ id: 'pieces', name: t('القطع', 'Pieces'), values: [40, -25, -60, 80] }, { id: 'share', name: t('النسبة', 'Share'), as: 'line', axis: 'second', values: [4, -2.5, -6.2, 8.8] }]}
  />
);

export const ComboCut: Sample = ({ t }) => (
  <Reports.ComboChart
    title={t('جودة التسليم', 'Quality of delivery')} summary={t('تحسنت النسبة نقطتين.', 'The share is two points better.')}
    categoryName={t('الشهر', 'Month')} categories={[t('يناير', 'Jan'), t('فبراير', 'Feb'), t('مارس', 'Mar'), t('أبريل', 'Apr')]}
    first={{ title: t('عدد الشحنات', 'Number of shipments'), format: value => t(`${value} شحنة`, `${value} shipments`) }} second={{ title: t('سُلّم في موعده', 'Delivered in time'), format: value => `${value}%`, cut: true }}
    series={[{ id: 'sent', name: t('الشحنات', 'Shipments'), values: [420, 460, 455, 510] }, { id: 'share', name: t('في الموعد', 'In time'), as: 'line', axis: 'second', values: [96.4, 97.1, 97.9, 98.6], goals: [97, 97, 98, 98] }]}
  />
);

/* For people who are used to time from left to right in Arabic too. */
export const ComboLtr: Sample = ({ t }) => (
  <L.LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ chartsLtr: true }}>
    <Reports.ComboChart
      time title={t('المبيعات اليومية', 'Sales by day')} summary={t('ارتفعت المبيعات في آخر يومين.', 'Sales rose in the last two days.')}
      categoryName={t('اليوم', 'Day')} categories={['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']}
      first={{ title: t('ر.س', 'SAR'), format: value => t(`${value} ر.س`, `SAR ${value}`) }} second={{ title: t('طلبات', 'Orders'), format: value => t(`${value} طلبًا`, `${value} orders`) }}
      series={[{ id: 'sales', name: t('المبيعات', 'Sales'), values: [900, 850, 1200, 1350] }, { id: 'orders', name: t('الطلبات', 'Orders'), as: 'line', axis: 'second', values: [11, 12, 15, 16] }]}
    />
  </L.LozemaProvider>
);

export const ComboEmpty: Sample = ({ t }) => <Reports.ComboChart title={t('المبيعات', 'Sales')} summary="" categoryName={t('الشهر', 'Month')} categories={[]} first={{ title: t('ر.س', 'SAR'), format: String }} series={[]} />;

export const WaterfallBelowZero: Sample = ({ t }) => (
  <Reports.WaterfallChart
    title={t('النقد في الربع الأول', 'Cash in the first quarter')} summary={t('نزل الرصيد تحت الصفر بعد الإيجار ثم عاد.', 'The balance fell below zero after the rent and came back.')} format={value => t(`${value} ألف ر.س`, `SAR ${value}K`)}
    steps={[{ id: 'start', name: t('أول الربع', 'Start of the quarter'), value: 40 }, { id: 'pay', name: t('الرواتب', 'Salaries'), value: -65 }, { id: 'rent', name: t('الإيجار', 'Rent'), value: -30 }, { id: 'low', name: t('الرصيد في فبراير', 'Balance in February'), total: true }, { id: 'in', name: t('تحصيل العملاء', 'Paid by customers'), value: 90 }, { id: 'end', name: t('آخر الربع', 'End of the quarter'), total: true }]}
  />
);

export const WaterfallCosts: Sample = ({ t }) => (
  <Reports.WaterfallChart
    better="down" title={t('تكلفة الشحن هذا العام', 'Cost of shipping this year')} summary={t('خفّض العقد الجديد التكلفة أكثر مما زادها الوقود.', 'The new contract saved more than the fuel added.')} format={value => t(`${value} ألف ر.س`, `SAR ${value}K`)}
    steps={[{ id: 'before', name: t('العام الماضي', 'Last year'), value: 120 }, { id: 'fuel', name: t('الوقود', 'Fuel'), value: 14 }, { id: 'contract', name: t('العقد الجديد', 'New contract'), value: -31 }, { id: 'now', name: t('هذا العام', 'This year'), total: true }]}
  />
);

export const WaterfallOpens: Sample = ({ t }) => {
  const [step, setStep] = useState('');
  return (
    <>
      <Reports.WaterfallChart onSelect={setStep} title={t('حركة المخزون', 'Movements of the stock')} summary={t('زاد المخزون بعد الاستلام.', 'The stock grew after the delivery.')} steps={[{ id: 'open', name: t('الرصيد الأول', 'Opening stock'), value: 300 }, { id: 'in', name: t('استلام', 'Received'), value: 180 }, { id: 'out', name: t('صرف', 'Sold'), value: -140 }, { id: 'close', name: t('الرصيد الأخير', 'Closing stock'), total: true }]} />
      <output>{step ? t(`فُتح البند ${step}`, `Opened ${step}`) : t('لم يُفتح بند بعد', 'Nothing is open yet')}</output>
    </>
  );
};

export const WaterfallEmpty: Sample = ({ t }) => <Reports.WaterfallChart title={t('الربح', 'Profit')} summary="" steps={[]} />;

export const BulletUnits: Sample = ({ t }) => (
  <Reports.BulletChart
    scale="row" title={t('مؤشرات المتجر', 'Figures of the shop')} summary={t('التسليم أبطأ من الهدف، وبقية المؤشرات عنده أو أفضل.', 'Delivery is slower than its target, the other figures are on it or better.')}
    rows={[{ id: 'orders', name: t('الطلبات', 'Orders'), value: 1240, target: 1200 }, { id: 'days', name: t('أيام التسليم', 'Days to deliver'), value: 3.4, target: 2.5, better: 'down', format: value => t(`${value} يوم`, `${value} days`) }, { id: 'returns', name: t('المرتجعات', 'Returns'), value: 38, target: 50, better: 'down' }, { id: 'rating', name: t('تقييم العملاء', 'Rating of customers'), value: 4.5, target: 4.5 }]}
  />
);

export const BulletBelowZero: Sample = ({ t }) => (
  <Reports.BulletChart
    title={t('ربح الأقسام', 'Profit of the departments')} summary={t('قسم الإلكترونيات خاسر هذا الشهر.', 'Electronics made a loss this month.')} comparison={t('الشهر الماضي', 'Last month')} format={value => t(`${value} ألف ر.س`, `SAR ${value}K`)}
    rows={[{ id: 'home', name: t('المنزل', 'Home'), value: 42, target: 40, compare: 35 }, { id: 'tech', name: t('الإلكترونيات', 'Electronics'), value: -18, target: 15, compare: -5 }, { id: 'toys', name: t('الألعاب', 'Toys'), value: 9, compare: 12 }]}
  />
);

export const BulletOpens: Sample = ({ t }) => {
  const [row, setRow] = useState('');
  return (
    <>
      <Reports.BulletChart onSelect={setRow} title={t('زيارات المندوبين', 'Visits of the sales team')} summary={t('سارة أقرب إلى هدفها.', 'Sara is closer to her target.')} rows={[{ id: 'sara', name: t('سارة', 'Sara'), value: 46, target: 50 }, { id: 'omar', name: t('عمر', 'Omar'), value: 31, target: 50 }]} />
      <output>{row ? t(`فُتح الصف ${row}`, `Opened ${row}`) : t('لم يُفتح صف بعد', 'Nothing is open yet')}</output>
    </>
  );
};

export const BulletEmpty: Sample = ({ t }) => <Reports.BulletChart title={t('الأهداف', 'Targets')} summary="" rows={[]} />;

export const ScatterBubbles: Sample = ({ t }) => (
  <Reports.ScatterChart
    title={t('العملاء', 'Customers')} summary={t('أكبر العملاء يطلب كثيرًا ويتأخر في السداد.', 'The largest customer orders often and pays late.')} pointName={t('العميل', 'Customer')}
    x={{ title: t('الطلبات في السنة', 'Orders in a year') }} y={{ title: t('أيام السداد', 'Days until paid'), format: value => t(`${value} يومًا`, `${value} days`) }} size={{ title: t('المبيعات بالألف ر.س', 'Sales in thousand SAR') }}
    points={[{ id: 'a', name: t('الأفق', 'Horizon'), x: 48, y: 52, size: 900 }, { id: 'b', name: t('النخبة', 'Elite'), x: 30, y: 28, size: 400 }, { id: 'c', name: t('الواحة', 'Oasis'), x: 22, y: 31, size: 225 }, { id: 'd', name: t('المدار', 'Orbit'), x: 12, y: 18, size: 100 }, { id: 'e', name: t('السنابل', 'Harvest'), x: 28, y: 26, size: 36 }]}
  />
);

export const ScatterTogether: Sample = ({ t }) => (
  <Reports.ScatterChart
    title={t('تقييم الموردين', 'Rating of the suppliers')} summary={t('ثلاثة موردين لهم التقييم والالتزام نفسه.', 'Three suppliers have the same rating and the same reliability.')} pointName={t('المورد', 'Supplier')}
    x={{ title: t('في الموعد', 'In time'), format: value => `${value}%`, tick: value => `${value}%` }} y={{ title: t('التقييم من 5', 'Rating out of 5') }}
    points={[{ id: 'a', name: t('الشرق', 'East'), x: 92, y: 4.5 }, { id: 'b', name: t('الغرب', 'West'), x: 92, y: 4.5 }, { id: 'c', name: t('الشمال', 'North'), x: 92, y: 4.5 }, { id: 'd', name: t('الجنوب', 'South'), x: 81, y: 3.9 }, { id: 'e', name: t('الوسط', 'Center'), x: 97, y: 4.8 }]}
  />
);

export const ScatterOpens: Sample = ({ t }) => {
  const [point, setPoint] = useState('');
  return (
    <>
      <Reports.ScatterChart
        height={220} onSelect={setPoint} title={t('الفروع', 'Branches')} summary={t('الفرع الأكبر أكثر ربحًا.', 'The larger branch earns more.')} pointName={t('الفرع', 'Branch')} x={{ title: t('المساحة بالمتر المربع', 'Area in square meters') }} y={{ title: t('الربح بالألف ر.س', 'Profit in thousand SAR') }}
        points={[{ id: 'riyadh', name: t('الرياض', 'Riyadh'), x: 420, y: 96 }, { id: 'jeddah', name: t('جدة', 'Jeddah'), x: 310, y: 61 }, { id: 'abha', name: t('أبها', 'Abha'), x: 150, y: -12 }]}
      />
      <output>{point ? t(`فُتح الفرع ${point}`, `Opened ${point}`) : t('لم يُفتح فرع بعد', 'Nothing is open yet')}</output>
    </>
  );
};

/* As many as it takes. The numbers are always the same ones. */
export const ScatterMany: Sample = ({ t }) => {
  const many = Array.from({ length: 1000 }, (_, at) => ({ id: String(at), name: `#${at + 1}`, x: 20 + ((at * 7919) % 997) / 2, y: 10 + ((at * at * 31 + at * 17) % 401) / 4 + ((at * 7919) % 997) / 12, group: at % 3 ? 'open' : 'paid' }));
  return (
    <Reports.ScatterChart
      title={t('ألف فاتورة', 'A thousand invoices')} summary={t('الفواتير الأكبر تُسدد متأخرة.', 'Larger invoices are paid later.')} pointName={t('الفاتورة', 'Invoice')} x={{ title: t('المبلغ بالألف ر.س', 'Amount in thousand SAR') }} y={{ title: t('أيام السداد', 'Days until paid') }}
      groups={[{ id: 'open', name: t('مفتوحة', 'Open') }, { id: 'paid', name: t('مسددة', 'Paid') }]} points={many}
    />
  );
};

export const ScatterEmpty: Sample = ({ t }) => <Reports.ScatterChart title={t('المنتجات', 'Products')} summary="" pointName={t('المنتج', 'Product')} x={{ title: t('السعر', 'Price') }} y={{ title: t('المبيعات', 'Sales') }} points={[]} />;

/* ---------- marks on records ---------- */
export const MarksQuiet: Sample = ({ t }) => (
  <div className="lib-row"><strong>{t('عقد الصيانة', 'Maintenance contract')}</strong><Marks.RecordMark quiet kind="locked" by={t('سارة أحمد', 'Sara Ahmed')} /><Marks.RecordMark quiet kind="flagged" /></div>
);

export const MarksNameless: Sample = () => <Marks.RecordMark kind="locked" />;

export const MarksPlaces: Sample = ({ t }) => {
  const contracts = [{ id: '1', name: t('عقد الصيانة', 'Maintenance contract'), locked: true }, { id: '2', name: t('عقد التوريد', 'Supply contract'), locked: false }];
  const nameCell = (one: (typeof contracts)[number]) => <>{one.name}{' '}{one.locked ? <Marks.RecordMark quiet kind="locked" by={t('سارة أحمد', 'Sara Ahmed')} /> : null}</>;
  return (
    <>
      <L.PageHeader title={t('عقد الصيانة', 'Maintenance contract')} status={<Marks.RecordMark kind="locked" by={t('سارة أحمد', 'Sara Ahmed')} />} summary={t('شركة النور للتجارة', 'Al Noor Trading')} />
      <Content.Card title={t('عقد الصيانة', 'Maintenance contract')} href="#contract" actions={<Marks.RecordMark kind="locked" by={t('سارة أحمد', 'Sara Ahmed')} />}>{t('شركة النور للتجارة', 'Al Noor Trading')}</Content.Card>
      <Tables.SimpleTable
        label={t('العقود', 'Contracts')} rows={contracts} rowId={one => one.id} rowName={one => one.name}
        columns={[{ id: 'name', title: t('العقد', 'Contract'), cell: nameCell }]}
      />
    </>
  );
};

export const MarksPicker: Sample = ({ t }) => {
  const [open, setOpen] = useState(false);
  const contracts = [{ id: '1', name: t('عقد الصيانة', 'Maintenance contract'), locked: true }, { id: '2', name: t('عقد التوريد', 'Supply contract'), locked: false }];
  const nameCell = (one: (typeof contracts)[number]) => <>{one.name}{' '}{one.locked ? <Marks.RecordMark kind="locked" /> : null}</>;
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('اختيار عقد', 'Choose a contract')}</L.Button>
      <Pickers.RecordPicker<(typeof contracts)[number]>
        open={open} title={t('اختيار عقد', 'Choose a contract')} onClose={() => setOpen(false)} onAnswer={() => setOpen(false)}
        columns={[{ id: 'name', title: t('العقد', 'Contract'), show: nameCell }]}
        keyOf={one => one.id} nameOf={one => one.name} onLoad={() => Promise.resolve({ records: contracts, total: contracts.length })}
      />
    </>
  );
};

export const TogglesOff: Sample = () => (
  <div className="lib-row"><Marks.MarkToggle kind="favorite" on={false} onChange={nothing} /><Marks.MarkToggle kind="flag" on={false} onChange={nothing} /></div>
);

export const ToggleOff: Sample = () => (
  <div className="lib-row"><Marks.MarkToggle disabled kind="favorite" on onChange={nothing} /><Marks.MarkToggle disabled kind="flag" on={false} onChange={nothing} /></div>
);

export const ToggleFailed: Sample = ({ t }) => (
  <Marks.MarkToggle kind="favorite" on={false} onChange={() => Promise.reject(new Error(t('انقطع الاتصال. لم تُحفظ العلامة.', 'The connection was lost. The mark was not kept.')))} />
);

export const TogglesInList: Sample = ({ t }) => {
  const [stars, setStars] = useState(['2']);
  const products = [{ id: '1', name: t('كرسي مكتب', 'Office chair') }, { id: '2', name: t('مصباح', 'Lamp') }];
  const starCell = (one: (typeof products)[number]) => <Marks.MarkToggle size="sm" kind="favorite" of={one.name} on={stars.includes(one.id)} onChange={on => setStars(on ? [...stars, one.id] : stars.filter(id => id !== one.id))} />;
  return (
    <Tables.SimpleTable
      label={t('المنتجات', 'Products')} rows={products} rowId={one => one.id} rowName={one => one.name}
      columns={[{ id: 'star', title: t('مفضل', 'Favorite'), cell: starCell }, { id: 'name', title: t('الاسم', 'Name'), cell: one => one.name }]}
    />
  );
};

export const StatusesAll: Sample = () => {
  const statuses = Marks.defineStatuses([
    { id: 'new', name: { ar: 'جديد', en: 'New' }, tone: 'info', icon: 'plus' },
    { id: 'waiting', name: { ar: 'بانتظار الاعتماد', en: 'Waiting for approval' }, tone: 'warning', icon: 'clock' },
    { id: 'approved', name: { ar: 'معتمد', en: 'Approved' }, tone: 'success', icon: 'check' },
    { id: 'refused', name: { ar: 'مرفوض', en: 'Refused' }, tone: 'danger', icon: 'x' },
    { id: 'closed', name: { ar: 'مغلق', en: 'Closed' }, icon: 'stop' },
  ]);
  return <div className="lib-row">{statuses.all.map(({ id }) => <Marks.StatusMark key={id} statuses={statuses} value={id} />)}</div>;
};

export const StatusUnknown: Sample = () => {
  const statuses = Marks.defineStatuses([{ id: 'new', name: { ar: 'جديد', en: 'New' }, tone: 'info', icon: 'plus' }]);
  return <Marks.StatusMark statuses={statuses} value="archived" />;
};
