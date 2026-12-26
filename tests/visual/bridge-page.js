/* Builds the free widgets of the admin framework on a page, the way an application does. A plain script without a build step:
   it runs in the browser after the global scripts of the framework. <body data-part="..."> says which part to build. */
(() => {
  const S = window.Serenity;
  const arabic = document.documentElement.lang === 'ar';
  const t = (ar, en) => (arabic ? ar : en);
  const at = name => document.querySelector(`[data-at="${name}"]`);
  Object.assign(S.Culture, { dateOrder: 'dmy', dateFormat: 'dd/MM/yyyy', dateSeparator: '/', dateTimeFormat: 'dd/MM/yyyy HH:mm:ss' });

  /* The host sends these texts with every page; a page without a host has to say them itself. */
  S.addLocalText({
    'Controls.QuickSearch.Placeholder': t('بحث...', 'search...'),
    'Controls.QuickSearch.Hint': t('بحث في الجدول', 'search in the grid'),
    'Controls.QuickSearch.FieldSelection': t('حقل البحث', 'search field'),
    'Controls.Pager.NoRowStatus': t('لا توجد سجلات', 'No records'),
    'Controls.Pager.PageStatus': t('الطلبات من {from} إلى {to} من {total}', 'Showing {from} to {to} of {total} orders'),
    'Controls.Pager.DefaultStatus': t('الطلبات من {from} إلى {to} من {total}', 'Showing {from} to {to} of {total} orders'),
    'Validation.Required': t('اكتب قيمة في هذا الحقل', 'Fill in this field'),
    'Validation.Decimal': t('اكتب رقمًا', 'Enter a number'),
    'Controls.SelectEditor.EmptyItemText': t('اختر', 'select'),
  });

  let count = 0;
  /* One field as a form of the framework draws it: caption, editor, place for the mark of an error. */
  function field(parent, caption, type, options = {}, after = () => {}) {
    const id = `f${++count}`;
    const row = parent.appendChild(document.createElement('div'));
    row.className = 'field';
    const label = row.appendChild(document.createElement('label'));
    Object.assign(label, { className: 'caption', htmlFor: id, textContent: caption });
    const editor = new type({ id, element: node => row.append(node), ...options });
    editor.domNode.classList.add('editor');
    const mark = row.appendChild(document.createElement('div'));
    mark.className = 'vx';
    after(editor, row, mark);
    return editor;
  }
  const statuses = arabic ? ['جديد', 'قيد التجهيز', 'مشحون', 'تم التسليم', 'ملغي'] : ['New', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  const items = statuses.map((text, i) => ({ id: String(i + 1), text, disabled: i === 4 }));
  const combo = (options = {}) => class extends S.ComboboxEditor {
    constructor(props) { super(props); this.items = items; }
    getComboboxOptions() { return { ...super.getComboboxOptions(), ...options }; }
  };

  const parts = {
    fields() {
      const form = at('fields');
      field(form, t('اسم المنتج', 'Product name'), S.StringEditor, {}, e => { e.value = t('كرسي مكتب', 'Office chair'); });
      field(form, t('الرمز', 'Code'), S.StringEditor, {}, e => { e.domNode.placeholder = 'LZ-10760'; });
      field(form, t('للقراءة فقط', 'Read only'), S.StringEditor, {}, e => { e.value = 'LZ-10760'; S.EditorUtils.setReadOnly(e, true); });
      field(form, t('معطل', 'Disabled'), S.StringEditor, {}, e => { e.value = 'LZ-10760'; e.domNode.disabled = true; });
      field(form, t('السعر', 'Price'), S.DecimalEditor, {}, (e, row, mark) => {
        e.value = 1250.5;
        e.domNode.classList.add('error');
        e.domNode.setAttribute('aria-invalid', 'true');
        mark.innerHTML = `<span class="error">${t('السعر أكبر من الحد', 'The price is above the limit')}</span>`;
      });
      field(form, t('الكمية', 'Quantity'), S.IntegerEditor, {}, e => { e.value = 12; });
      field(form, t('الحالة', 'Status'), combo(), {}, e => { e.value = '2'; });
      field(form, t('الحالات', 'Statuses'), combo(), { multiple: true }, e => { e.values = ['1', '3']; });
      field(form, t('حالة معطلة', 'Disabled status'), combo(), {}, e => { e.value = '1'; e.readOnly = true; });
      field(form, t('تاريخ الطلب', 'Order date'), S.DateEditor, {}, e => { e.value = '2026-12-22'; });
      field(form, t('موعد التسليم', 'Delivery time'), S.DateTimeEditor, {}, e => { e.value = '2026-12-22T10:30:00'; });
      field(form, t('البريد', 'Email'), S.EmailAddressEditor, {}, e => { e.value = 'sales@example.com'; });
      field(form, t('كلمة المرور', 'Password'), S.PasswordEditor, {}, e => { e.value = '12345678'; });
      field(form, t('ملاحظات', 'Notes'), S.TextAreaEditor, { rows: 2 }, e => { e.value = t('يسلم بعد الظهر', 'Deliver in the afternoon'); });
      field(form, t('نشط', 'Active'), S.BooleanEditor, {}, e => { e.value = true; });
      field(form, t('مخفي', 'Hidden'), S.BooleanEditor);
      field(form, t('إشعارات', 'Notifications'), S.BooleanEditor, { switch: true }, e => { e.domNode.classList.add('s-switch'); e.value = true; });
      field(form, t('نشرة البريد', 'Newsletter'), S.BooleanEditor, {}, e => { e.domNode.classList.add('s-switch'); });
    },
    /* A form as the server describes it from a C# class: tabs, sections, a hint, a condition, and the errors of a first try to save. */
    form() {
      const item = (name, ar, en, editorType, more = {}) => ({ name, title: t(ar, en), editorType, ...more });
      const [general, stock, shipping] = [t('عام', 'General'), t('المخزون', 'Stock'), t('الشحن', 'Shipping')];
      const main = { tab: general, category: t('بيانات المنتج', 'Product details') };
      const more = { tab: general, category: stock, collapsible: true };
      const StatusEditor = combo();
      const form = document.createElement('form');
      at('fields').append(form);
      const element = form.appendChild(document.createElement('div'));
      window.productForm = new S.PropertyGrid({ element, idPrefix: 'Product_', mode: 1, value: { Code: 'LZ-10760', Active: true }, items: [
        item('Name', 'اسم المنتج', 'Product name', 'String', { ...main, required: true, maxLength: 80 }),
        item('Code', 'الرمز', 'Code', 'String', { ...main, hint: t('يظهر في الفاتورة ولا يتكرر', 'Shown on the invoice, never used twice') }),
        item('Status', 'الحالة', 'Status', StatusEditor, { ...main, required: true }),
        item('Price', 'السعر', 'Price', 'Decimal', { ...main, required: true, editorParams: { minValue: '0', maxValue: '999999.99' } }),
        item('Active', 'نشط', 'Active', 'Boolean', main),
        item('Quantity', 'الكمية', 'Quantity', 'Integer', { ...more, hint: t('الموجود في المخزن الآن', 'In the warehouse now') }),
        item('Tracked', 'تنبيه عند النقص', 'Warn when low', 'Boolean', more),
        item('Lowest', 'أقل كمية', 'Lowest quantity', 'Integer', { ...more, required: true, visibleWhen: [{ field: 'Tracked' }] }),
        item('Weight', 'الوزن بالكيلو', 'Weight in kg', 'Decimal', { tab: shipping, category: t('الطرد', 'Parcel'), required: true }),
      ] });
      window.productCheck = new S.Validator(form, S.validateOptions({ invalidHandler() {} }));
      window.productCheck.form();
    },
    /* A fixed day, so that the picture does not change with the date. */
    calendar() {
      window.flatpickr.defaultConfig.now = new Date(2026, 11, 21);
      const form = at('fields');
      form.style.minBlockSize = '28rem';
      field(form, t('موعد التسليم', 'Delivery time'), S.DateTimeEditor, {}, e => { e.value = '2026-12-22T10:30:00'; });
      form.querySelector('.ui-datepicker-trigger').click();
      for (const arrival of document.getAnimations()) arrival.finish();
    },
    actions() {
      const none = () => {};
      window.actions = new S.Toolbar({ element: at('toolbar'), buttons: [
        { title: t('طلب جديد', 'New order'), icon: 'fa fa-plus-circle', cssClass: 'add-button', onClick: none },
        { title: t('حفظ', 'Save'), icon: 'fa fa-save', kind: 'primary', onClick: none },
        { title: t('حذف', 'Delete'), icon: 'fa fa-trash', kind: 'danger', onClick: none },
        { title: t('إلغاء', 'Cancel'), kind: 'outline', onClick: none },
        { title: t('تصدير', 'Export'), type: 'menu', items: [{ title: 'Excel', icon: 'fa fa-file-excel', onClick: none }, { title: 'PDF', onClick: none, disabled: true }, { title: t('حذف الكل', 'Delete all'), kind: 'danger', onClick: none }] },
        { title: t('المجموعات', 'Groups'), type: 'toggle', pressed: true, onToggle: none },
        { title: t('معطل', 'Disabled'), icon: 'fa fa-sync', disabled: true, onClick: none },
        { type: 'segmented', title: t('العرض', 'View'), value: 'a', items: [{ value: 'a', title: t('جدول', 'Table'), count: 12 }, { value: 'b', title: t('بطاقات', 'Cards') }] },
      ] });
    },
    grid() {
      const customers = arabic ? ['شركة النور للتجارة', 'مؤسسة الأفق', 'أحمد إبراهيم', 'Blue Office LLC'] : ['Al Noor Trading', 'Horizon Est.', 'Ahmed Ibrahim', 'شركة الواحة'];
      const rows = Array.from({ length: 24 }, (_, i) => ({ id: 10760 - i, code: `LZ-${10760 - i}`, customer: customers[i % 4], date: `${22 - (i % 20)}/12/2026`, status: statuses[i % 5], total: (i % 7 === 3 ? '-' : '') + `${(i * 137.5 + 250).toFixed(2)}` }));
      const element = (name, cssClass, text) => Object.assign(document.createElement(name), { className: cssClass, textContent: text });
      const num = ctx => element('bdi', 'lz-num', ctx.value);
      class OrderGrid extends S.EntityGrid {
        getIdProperty() { return 'id'; }
        getService() { return 'Demo/Order'; }
        getInitialTitle() { return t('الطلبات', 'Orders'); }
        getQuickSearchFields() { return [{ name: '', title: t('الكل', 'All') }, { name: 'customer', title: t('العميل', 'Customer') }]; }
        getAddButtonCaption() { return t('طلب جديد', 'New order'); }
        getSlickOptions() { return { ...super.getSlickOptions(), rtl: arabic, frozenColumns: 0 }; }
        createColumns() {
          return [
            { field: 'code', name: t('الطلب', 'Order'), width: 110, sortable: true, format: ctx => Object.assign(element('a', 's-EditLink', ctx.value), { href: '#x' }) },
            { field: 'customer', name: t('العميل', 'Customer'), width: 220, sortable: true },
            { field: 'date', name: t('التاريخ', 'Date'), width: 120, sortable: true, format: num },
            { field: 'status', name: t('الحالة', 'Status'), width: 140 },
            { field: 'total', name: t('الإجمالي', 'Total'), width: 120, sortable: true, cssClass: 'align-right', headerCssClass: 'align-right', format: num },
          ];
        }
        getItems() { return rows; }
        initialPopulate() {}
        populateWhenVisible() { return false; }
      }
      const grid = new OrderGrid({ element: at('grid') });
      grid.view.addData({ Entities: rows, TotalCount: rows.length, Skip: 0, Take: 100 });
      grid.slickGrid.setSortColumn('date', false);
      grid.slickGrid.setActiveCell?.(2, 1);
      window.orders = grid;
    },
    dialog() {
      window.orderDialog = new S.Dialog({
        title: t('تعديل الطلب', 'Edit order'), size: 'md', fade: false,
        element: body => {
          const tabs = body.appendChild(document.createElement('div'));
          tabs.innerHTML = `<ul class="nav nav-tabs property-tabs" role="tablist"><li class="nav-item" role="presentation"><button class="nav-link active" role="tab" aria-selected="true">${t('عام', 'General')}</button></li><li class="nav-item" role="presentation"><button class="nav-link" role="tab" aria-selected="false" tabindex="-1">${t('الشحن', 'Shipping')}</button></li></ul>`;
          const form = body.appendChild(document.createElement('div'));
          form.className = 's-Form';
          form.innerHTML = `<div class="category"><div class="category-title"><a class="category-anchor">${t('بيانات العميل', 'Customer details')}</a></div></div>`;
          const box = form.firstChild;
          field(box, t('العميل', 'Customer'), S.StringEditor, {}, e => { e.value = t('شركة النور', 'Al Noor'); });
          field(box, t('الحالة', 'Status'), combo(), {}, e => { e.value = '2'; window.statusEditor = e; });
        },
        buttons: [{ text: t('حفظ', 'Save'), cssClass: 'btn-primary', click: () => false }, { text: t('إلغاء', 'Cancel'), cssClass: 'btn-secondary', click: () => false }],
      });
      S.notifySuccess(t('تم حفظ الطلب', 'The order was saved'), '', { timeOut: 0 });
      S.notifyError(t('تعذر الاتصال', 'The connection failed'), '', { timeOut: 0 });
    },
  };
  for (const part of document.body.dataset.part.split(' ').filter(Boolean)) parts[part]();
  document.documentElement.dataset.ready = '';
})();
