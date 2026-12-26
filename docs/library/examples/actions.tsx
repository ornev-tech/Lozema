/** @jsxImportSource react */
import { Button, ButtonGroup, CopyButton, IconButton, MenuButton, RowActions, SegmentedControl, SplitButton, ToggleButton, Toolbar, Tooltip, type MenuEntry, type ToolbarItem } from '@lozema/react';
import { useState } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];
const wait = () => new Promise(done => setTimeout(done, 400));

const recordActions = (t: Words, onPick: (what: string) => void) =>
  [
    { text: t('تعديل', 'Edit'), icon: 'edit', shortcut: 'Ctrl E', onSelect: () => onPick('edit') },
    { text: t('نسخ', 'Copy'), icon: 'copy', onSelect: () => onPick('copy') },
    {
      text: t('نقل إلى', 'Move to'),
      icon: 'box',
      items: [
        { text: t('المخزن الرئيسي', 'Main store'), onSelect: () => onPick('main store') },
        { text: t('مخزن جدة', 'Jeddah store'), onSelect: () => onPick('jeddah store') },
      ],
    },
    { text: t('أرشفة', 'Archive'), icon: 'file', disabled: true, onSelect: () => onPick('archive') },
    'separator',
    { text: t('حذف', 'Delete'), icon: 'trash', danger: true, permission: 'delete', onSelect: () => onPick('delete') },
  ] as const satisfies readonly (MenuEntry & object | 'separator' | { permission: string })[];

const sorting = (t: Words, sort: string, onSort: (sort: string) => void): MenuEntry[] => [
  { title: t('الترتيب', 'Sort by') },
  { text: t('الأحدث', 'Newest'), checked: sort === 'newest', onSelect: () => onSort('newest') },
  { text: t('الأقدم', 'Oldest'), checked: sort === 'oldest', onSelect: () => onSort('oldest') },
];

function Actions({ t }: { t: Words }) {
  const [last, setLast] = useState('');
  const [saves, setSaves] = useState(0);
  const [pinned, setPinned] = useState(true);
  const [period, setPeriod] = useState('week');
  const [view, setView] = useState('list');
  const [sort, setSort] = useState('newest');
  const save = async () => {
    setSaves(n => n + 1);
    await wait();
  };
  const tools: ToolbarItem[] = [
    { label: t('طلب جديد', 'New order'), icon: 'plus', variant: 'main', onClick: () => setLast('new') },
    'separator',
    { label: t('تحديث', 'Refresh'), icon: 'refresh', onClick: () => setLast('refresh') },
    { label: t('إظهار المحذوف', 'Show deleted'), icon: 'eye', pressed: pinned, onClick: () => setPinned(on => !on) },
    { group: t('تصدير', 'Export'), items: [{ label: 'Excel', onClick: () => setLast('excel') }, { label: 'PDF', onClick: () => setLast('pdf') }] },
    'separator',
    { label: t('الأعمدة', 'Columns'), icon: 'columns', items: sorting(t, sort, setSort) },
    { label: t('حذف المحدد', 'Delete selected'), icon: 'trash', variant: 'danger', disabled: true },
  ];
  return (
    <>
      <h1>{t('الأزرار والقوائم', 'Buttons and menus')}</h1>
      <Part title={t('زر', 'Button')}>
        <Button variant="main" onClick={save} data-test="save">
          {t('حفظ', 'Save')}
        </Button>
        <Button onClick={() => setLast('preview')}>{t('معاينة', 'Preview')}</Button>
        <Button variant="quiet">{t('إلغاء', 'Cancel')}</Button>
        <Button variant="danger" icon="trash">
          {t('حذف', 'Delete')}
        </Button>
        <Button size="sm" icon="filter">
          {t('تصفية', 'Filter')}
        </Button>
      </Part>
      <Part title={t('معطّل ومشغول', 'Disabled and busy')}>
        <Button variant="main" disabled>
          {t('حفظ', 'Save')}
        </Button>
        <Button disabled icon="download">
          {t('تصدير', 'Export')}
        </Button>
        <Button variant="quiet" disabled>
          {t('إلغاء', 'Cancel')}
        </Button>
        <Button variant="main" busy>
          {t('حفظ', 'Save')}
        </Button>
        <Button busy icon="download">
          {t('تصدير', 'Export')}
        </Button>
      </Part>
      <Part title={t('زر أيقونة وزر تبديل', 'Icon button and toggle button')}>
        <IconButton icon="edit" label={t('تعديل', 'Edit')} variant="default" />
        <IconButton icon="refresh" label={t('تحديث', 'Refresh')} data-test="refresh" />
        <IconButton icon="next" label={t('التالي', 'Next')} />
        <IconButton icon="trash" label={t('حذف', 'Delete')} disabled />
        <ToggleButton label={t('تثبيت', 'Pin')} icon="pin" pressed={pinned} onChange={setPinned} data-test="pin" />
        <ToggleButton label={t('إظهار المحذوف', 'Show deleted')} pressed={!pinned} onChange={on => setPinned(!on)} />
        <ToggleButton label={t('بطاقات', 'Cards')} icon="cards" iconOnly pressed={pinned} onChange={setPinned} />
        <Tooltip text={t('السعر قبل الضريبة', 'Price before tax')}>
          <Button icon="info" data-test="tip">
            {t('السعر', 'Price')}
          </Button>
        </Tooltip>
      </Part>
      <Part title={t('مجموعات وقوائم', 'Groups and menus')}>
        <ButtonGroup label={t('تصدير', 'Export')} joined>
          <Button>Excel</Button>
          <Button>PDF</Button>
          <Button>CSV</Button>
        </ButtonGroup>
        <SplitButton label={t('حفظ', 'Save')} variant="main" onClick={() => setLast('save')} items={[{ text: t('حفظ وإغلاق', 'Save and close'), icon: 'check', onSelect: () => setLast('save and close') }]} />
        <MenuButton label={t('إجراءات', 'Actions')} items={recordActions(t, setLast)} />
        <MenuButton label={t('الترتيب', 'Sort')} icon="list" items={sorting(t, sort, setSort)} />
      </Part>
      <Part title={t('مبدّل مقطعي', 'Segmented control')}>
        <SegmentedControl
          label={t('الفترة', 'Period')}
          value={period}
          onChange={setPeriod}
          items={[
            { value: 'day', text: t('يوم', 'Day') },
            { value: 'week', text: t('أسبوع', 'Week'), count: '12' },
            { value: 'month', text: t('شهر', 'Month') },
            { value: 'year', text: t('سنة', 'Year'), disabled: true },
          ]}
        />
        <SegmentedControl
          label={t('طريقة العرض', 'View')}
          value={view}
          onChange={setView}
          items={[
            { value: 'list', text: t('قائمة', 'List'), icon: 'list', iconOnly: true },
            { value: 'cards', text: t('بطاقات', 'Cards'), icon: 'cards', iconOnly: true },
          ]}
        />
      </Part>
      <Part title={t('شريط أدوات', 'Toolbar')} wide>
        <Toolbar label={t('أدوات الطلبات', 'Order tools')} items={tools} />
      </Part>
      <Part title={t('نسخ وإجراءات صف', 'Copy and row actions')} wide>
        <p>
          <code className="lz-ltr">FU-1007</code> <CopyButton value="FU-1007" label={t('نسخ الرمز', 'Copy code')} />
        </p>
        <table>
          <tbody>
            {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- stands for a list row that opens its record */}
            <tr onClick={() => setLast('row opened')} data-test="row">
              <td>
                {t('طلب', 'Order')} <bdi className="lz-num">11077</bdi>
              </td>
              <td>
                <RowActions record={t('الطلب 11077', 'order 11077')} items={recordActions(t, setLast)} can={permission => permission !== 'delete'} />
              </td>
            </tr>
          </tbody>
        </table>
      </Part>
      <p className="lz-small lz-muted">
        {t('آخر إجراء:', 'Last action:')} <output data-test="last">{last}</output> · {t('مرات الحفظ:', 'Saves:')} <output data-test="saves">{saves}</output>
      </p>
    </>
  );
}
export const actions: Example = t => <Actions t={t} />;

export const actionsOpen: Example = t => (
  <>
    <h1>{t('قائمة مفتوحة', 'Open menu')}</h1>
    <MenuButton label={t('إجراءات', 'Actions')} defaultOpen items={[...recordActions(t, () => undefined), 'separator', ...sorting(t, 'newest', () => undefined)]} />
  </>
);
