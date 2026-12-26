import { themes, type Language } from '@lozema/core';
import { Field, Icon, SegmentedControl, Select, Switch, Toasts } from '@lozema/react';
import { ColumnChart } from '@lozema/react/charts';
import { ThemeProvider, type Look } from '@lozema/react/shell';
import { useState } from 'react';
import { Delivery } from './Delivery';
import { Planning } from './Planning';
import { Visits } from './Visits';
import { ProductDetails } from './ProductDetails';
import { ProductForm } from './ProductForm';
import { ProductGrid } from './ProductGrid';
import { products as first } from './products';

/** Arabic and right to left at first, as index.html says. ThemeProvider writes the language and the theme on the root element, where every style reads them. */
export function App() {
  const [language, setLanguage] = useState<Language>('ar');
  const [theme, setTheme] = useState<Look>('azure-accessible');
  const [own, setOwn] = useState(false);
  const [products, setProducts] = useState(first);
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);

  function showLanguage(next: Language) {
    document.title = next === 'ar' ? 'لوزيما في تطبيق مستقل' : 'Lozema in an application of its own';
    setLanguage(next);
  }
  function showOwn(next: boolean) {
    document.documentElement.classList.toggle('own-theme', next);
    setOwn(next);
  }

  return (
    <ThemeProvider language={language} theme={theme}>
      <main className="app">
        <header className="app-head">
          <h1><Icon name="box" /> {t('المنتجات', 'Products')}</h1>
          <SegmentedControl label={t('اللغة', 'Language')} items={[{ value: 'ar', text: 'العربية' }, { value: 'en', text: 'English' }]} value={language} onChange={showLanguage} />
          <Field label={t('المظهر', 'Theme')}>
            <Select items={themes.map(({ id, name }) => ({ value: id, text: name[language] }))} value={theme} onChange={id => id && setTheme(id)} />
          </Field>
          <Switch label={t('ألوان شركتي', 'Colors of my company')} checked={own} onChange={showOwn} />
        </header>
        <section className="lz-card">
          <h2>{t('منتج جديد', 'New product')}</h2>
          <ProductForm onSave={product => setProducts(now => [{ ...product, id: now.length + 1 }, ...now])} />
        </section>
        <section className="lz-card">
          <h2 id="products">{t('كل المنتجات', 'All products')}</h2>
          <ProductGrid products={products} labelledBy="products" />
        </section>
        <section className="lz-card">
          <h2>{t('ملفات المنتج ورمزه', 'Files and code of a product')}</h2>
          <ProductDetails />
        </section>
        <section className="lz-card">
          <h2>{t('التوصيل', 'Delivery')}</h2>
          <Delivery />
        </section>
        <section className="lz-card">
          <h2>{t('التخطيط', 'Planning')}</h2>
          <Planning language={language} />
          <Visits language={language} />
        </section>
        <section className="lz-card">
          <ColumnChart
            title={t('المخزون', 'Stock')}
            summary={t('المخزون في كل منتج', 'The stock of each product')}
            axis={t('المنتج', 'Product')}
            categories={products.slice(0, 5).map(one => one[language])}
            series={[{ id: 'stock', name: t('القطع', 'Pieces'), values: products.slice(0, 5).map(one => one.stock) }]}
          />
        </section>
      </main>
      <Toasts />
    </ThemeProvider>
  );
}
