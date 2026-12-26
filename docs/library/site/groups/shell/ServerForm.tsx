/** @jsxImportSource react */
/* A form that the server describes from a C# class, drawn by the free widgets of the framework. The page of the example loads them. */
import { Button, showToast } from '@lozema/react';
import { useEffect, useRef } from 'react';
import type { Words } from './Frame';

interface FormItem {
  name: string;
  title: string;
  editorType: unknown;
  tab: string;
  category: string;
  hint?: string;
  required?: boolean;
  readOnly?: boolean;
  maxLength?: number;
  collapsible?: boolean;
  editorParams?: Record<string, unknown>;
  visibleWhen?: readonly { field: string }[];
}
/** Only what this example uses of the global name of the framework. */
interface Framework {
  PropertyGrid: new (options: { element: HTMLElement; idPrefix: string; mode: number; value: Record<string, unknown>; items: readonly FormItem[] }) => { destroy: () => void };
  Validator: new (form: HTMLFormElement, options: unknown) => { form: () => boolean };
  validateOptions: (options: Record<string, unknown>) => unknown;
  ComboboxEditor: new (props: unknown) => { items: readonly { id: string; text: string }[] };
  Culture: Record<string, string>;
  addLocalText: (texts: Record<string, string>) => void;
}

const statuses = [['active', 'متاح', 'Available'], ['paused', 'موقوف', 'Paused'], ['draft', 'مسودة', 'Draft']] as const;

/* What the server sends for the class ProductForm. */
const itemsOf = (t: Words, S: Framework): FormItem[] => {
  const StatusEditor = class extends S.ComboboxEditor {
    constructor(props: unknown) {
      super(props);
      this.items = statuses.map(([id, ar, en]) => ({ id, text: t(ar, en) }));
    }
  };
  const tab = t('عام', 'General');
  const main = { tab, category: t('بيانات المنتج', 'Product details') };
  const stock = { tab, category: t('المخزون', 'Stock'), collapsible: true };
  return [
    { ...main, name: 'Name', title: t('اسم المنتج', 'Product name'), editorType: 'String', required: true, maxLength: 80 },
    { ...main, name: 'Code', title: t('الرمز', 'Code'), editorType: 'String', readOnly: true, hint: t('يظهر في الفاتورة ولا يتغير بعد الحفظ', 'Shown on the invoice, fixed after saving') },
    { ...main, name: 'Status', title: t('الحالة', 'Status'), editorType: StatusEditor, required: true },
    { ...main, name: 'Price', title: t('السعر', 'Price'), editorType: 'Decimal', required: true, editorParams: { minValue: '0', maxValue: '999999.99' } },
    { ...stock, name: 'Quantity', title: t('الكمية', 'Quantity'), editorType: 'Integer' },
    { ...stock, name: 'Tracked', title: t('تنبيه عند النقص', 'Warn when low'), editorType: 'Boolean' },
    { ...stock, name: 'Lowest', title: t('أقل كمية', 'Lowest quantity'), editorType: 'Integer', required: true, visibleWhen: [{ field: 'Tracked' }] },
    { tab: t('الشحن', 'Shipping'), category: t('الطرد', 'Parcel'), name: 'Weight', title: t('الوزن بالكيلو', 'Weight in kg'), editorType: 'Decimal' },
  ];
};

export function ServerForm({ t, isTracked, isLocked }: { t: Words; isTracked: boolean; isLocked: boolean }) {
  const place = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const check = useRef<() => boolean>(() => false);
  const language = t('ar', 'en');
  useEffect(() => {
    const say: Words = (ar, en) => (language === 'ar' ? ar : en);
    const S = (window as unknown as Record<string, Framework>)['Serenity']!; // dependency-note: the global name of the framework
    const holder = place.current!;
    Object.assign(S.Culture, { dateOrder: 'dmy', dateFormat: 'dd/MM/yyyy', dateSeparator: '/' });
    S.addLocalText({
      'Validation.Required': say('اكتب قيمة في هذا الحقل', 'Fill in this field'),
      'Validation.Decimal': say('اكتب رقمًا', 'Enter a number'),
      'Validation.Integer': say('اكتب رقمًا بلا كسور', 'Enter a whole number'),
      'Controls.SelectEditor.EmptyItemText': say('اختر', 'select'),
    });
    const element = holder.appendChild(document.createElement('div'));
    const fields = new S.PropertyGrid({ element, idPrefix: 'Product_', mode: 2, items: itemsOf(say, S).map(item => ({ ...item, ...(isLocked ? { readOnly: true } : {}) })), value: { Name: say('كرسي مكتب بظهر شبكي', 'Office chair with a mesh back'), Code: 'LZ-10760', Status: 'active', Price: 1250, Quantity: 12, Tracked: isTracked, Lowest: 5 } });
    const validator = new S.Validator(form.current!, S.validateOptions({ invalidHandler() {} }));
    check.current = () => validator.form();
    return () => {
      fields.destroy();
      holder.replaceChildren();
    };
  }, [language, isTracked, isLocked]);
  return (
    <form ref={form} className="frame-form s-Form" onSubmit={event => {
      event.preventDefault();
      if (check.current()) showToast(t('حُفظ المنتج', 'The product is saved'));
    }}>
      <div ref={place} />
      <div><Button type="submit" variant="main" disabled={isLocked}>{t('حفظ', 'Save')}</Button></div>
    </form>
  );
}
