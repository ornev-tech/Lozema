/* The code to copy. */
const t = (lang, ar, en) => (lang === 'ar' ? ar : en);
const fields = lang => `    <Field label="${t(lang, 'اسم المنتج', 'Name of the product')}">
      <TextInput defaultValue="${t(lang, 'كرسي مكتب', 'Office chair')}" />
    </Field>`;

export const code = {
  Spacing: {
    react: lang => `import { Button, Field, TextInput } from '@lozema/react';

/* The density of one part. For a whole page, write it on the html element. */
export const Example = () => (
  <form data-density="compact" className="product-form">
${fields(lang)}
    <Button variant="main">${t(lang, 'حفظ', 'Save')}</Button>
  </form>
);
`,
    css: '.product-form {\n  display: grid;\n  gap: var(--lozema-field-gap);\n  padding: var(--lozema-space-4);\n}\n',
    html: lang => `<html lang="${lang}" dir="${t(lang, 'rtl', 'ltr')}" data-lz-theme="azure-accessible" data-density="compact">\n`,
  },
  Elevation: {
    react: lang => `/* A part that stands on the page like a card. The look is in the CSS below. */
export const Example = () => (
  <section className="note">
    <h2>${t(lang, 'العميل', 'Customer')}</h2>
    <p>${t(lang, 'شركة النور للتجارة', 'Al Noor Trading')}</p>
  </section>
);
`,
    css: '.note {\n  border: var(--lozema-line) var(--lozema-border-default);\n  border-radius: var(--lozema-radius-md);\n  background: var(--lozema-bg-raised);\n  box-shadow: var(--lozema-shadow-card);\n}\n',
    html: lang => `<section class="lz-card">\n  <h2>${t(lang, 'العميل', 'Customer')}</h2>\n  <p>${t(lang, 'شركة النور للتجارة', 'Al Noor Trading')}</p>\n</section>\n`,
  },
  Motion: {
    react: lang => `import { Button } from '@lozema/react';
import { useState } from 'react';

/* The message arrives like every menu of Lozema: the class lz-arrive has duration and curve. */
export const Example = () => {
  const [isSaved, setSaved] = useState(false);
  return (
    <>
      <Button onClick={() => setSaved(true)}>${t(lang, 'حفظ', 'Save')}</Button>
      {isSaved && <p className="lz-arrive" role="status">${t(lang, 'تم الحفظ', 'Saved')}</p>}
    </>
  );
};
`,
    css: '.drawer {\n  transition: translate var(--lozema-motion-base) var(--lozema-motion-ease-out);\n}\n/* No rule for people who ask for less motion: the token is 0ms for them. */\n',
    html: lang => `<!-- Arrives like every menu of Lozema -->\n<div class="lz-arrive">${t(lang, 'تم الحفظ', 'Saved')}</div>\n`,
  },
  LayoutGrid: {
    react: lang => `/* Import '@lozema/core/layout.css' once, where the application starts. */
export const Example = () => (
  <div className="lz-cols">
    <section className="lz-card lz-span-8">
      <h2>${t(lang, 'تفاصيل الطلب', 'Details of the order')}</h2>
    </section>
    <section className="lz-card lz-span-4">
      <h2>${t(lang, 'الملخص', 'Summary')}</h2>
    </section>
  </div>
);
`,
    html: lang => `<link rel="stylesheet" href="~/_content/Lozema/lozema-layout.css">

<!-- Two beside each other on a tablet, four on a wide screen, one below the other on a phone -->
<div class="lz-cols">
  <section class="lz-card lz-span-6 lz-wide-span-3">${t(lang, 'المبيعات', 'Sales')}</section>
  <section class="lz-card lz-span-6 lz-wide-span-3">${t(lang, 'الطلبات', 'Orders')}</section>
  <section class="lz-card lz-span-6 lz-wide-span-3">${t(lang, 'المرتجعات', 'Returns')}</section>
  <section class="lz-card lz-span-6 lz-wide-span-3">${t(lang, 'العملاء', 'Customers')}</section>
</div>
`,
  },
  ThemeProvider: {
    html: lang => `<!-- The whole page. The server writes the saved choice, so nothing flashes while the page loads. -->
<html lang="${lang}" dir="${t(lang, 'rtl', 'ltr')}" data-lz-theme="azure-accessible" data-density="regular">

<!-- A part of a page with a theme and a language of its own -->
<section class="lz-scope" data-lz-theme="azure-dark" lang="en" dir="ltr">Order 11077</section>
`,
    react: lang => `import { Button } from '@lozema/react';
import { ThemeProvider } from '@lozema/react/shell';

/* Around the whole application. It writes lang, dir and the theme on the html element. */
export const App = () => (
  <ThemeProvider language="${lang}" theme="device" density="compact">
    <Button variant="main">${t(lang, 'حفظ', 'Save')}</Button>
    {/* A part with a look of its own, such as the preview of a message in another language */}
    <ThemeProvider part language="${t(lang, 'en', 'ar')}" theme="azure-dark">${t(lang, 'Order', 'الطلب')} 11077</ThemeProvider>
  </ThemeProvider>
);
`,
  },
  FocusRing: {
    react: lang => `import { Button } from '@lozema/react';

/* The components have the ring. Your own button has it too, as long as it is a real button. */
export const Example = () => (
  <>
    <Button>${t(lang, 'حفظ', 'Save')}</Button>
    <button type="button" className="lz-item">${t(lang, 'الطلبات', 'Orders')}</button>
  </>
);
`,
    css: '/* On a dark surface only the color changes. */\n.my-dark-bar :focus-visible {\n  outline-color: var(--lozema-header-focus);\n}\n/* Where the outside is cut off, the ring moves inside. */\n.my-list :focus-visible {\n  outline-offset: -2px;\n}\n',
    html: lang => `<!-- Nothing to write: every button, link and field has the ring -->\n<button type="button" class="lz-btn">${t(lang, 'حفظ', 'Save')}</button>\n`,
  },
};
