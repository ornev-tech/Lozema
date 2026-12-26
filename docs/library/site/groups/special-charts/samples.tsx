/** @jsxImportSource react */
import { formatPercent } from '@lozema/core';
import * as L from '@lozema/react';
import * as Charts from '@lozema/react/charts';
import * as Special from '@lozema/react/special-charts';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/special-charts/special-charts.css';

export const SankeyChart: Sample = ({ t }) => (
  <Special.SankeyChart
    title={t('من الزيارة إلى الطلب', 'From visit to order')}
    summary={t('من 12,400 زيارة انتهت 3,100 بطلب، وأكثرها من البحث.', 'Of 12,400 visits 3,100 ended with an order, most of them from search.')}
    nodes={[
      { id: 'search', name: t('البحث', 'Search') }, { id: 'ads', name: t('الإعلانات', 'Adverts') }, { id: 'direct', name: t('مباشرة', 'Direct') },
      { id: 'product', name: t('صفحة منتج', 'Product page') }, { id: 'home', name: t('الرئيسية', 'Home page') },
      { id: 'cart', name: t('السلة', 'Cart') }, { id: 'left', name: t('غادر', 'Left') }, { id: 'order', name: t('طلب', 'Order') },
    ]}
    links={[
      { from: 'search', to: 'product', value: 4800 }, { from: 'search', to: 'home', value: 1200 }, { from: 'ads', to: 'product', value: 3400 }, { from: 'direct', to: 'home', value: 3000 },
      { from: 'product', to: 'cart', value: 3900 }, { from: 'product', to: 'left', value: 4300 }, { from: 'home', to: 'cart', value: 1300 }, { from: 'home', to: 'left', value: 2900 },
      { from: 'cart', to: 'order', value: 3100 }, { from: 'cart', to: 'left', value: 2100 },
    ]}
  />
);

export const TreeMap: Sample = ({ t }) => {
  const reader = L.useReader();
  return (
    <Special.TreeMap
      title={t('المبيعات حسب المنتج', 'Sales by product')}
      summary={t('الأثاث أكثر من نصف المبيعات، والكراسي أكبر ما فيه.', 'Furniture is more than half of the sales, and chairs are the largest part of it.')}
      strength={{ name: t('هامش الربح', 'Margin'), format: value => formatPercent(value / 100, reader) }}
      items={[
        { id: 'furniture', name: t('الأثاث', 'Furniture'), items: [{ id: 'chairs', name: t('كراسي', 'Chairs'), value: 184_000, strength: 32 }, { id: 'desks', name: t('مكاتب', 'Desks'), value: 126_000, strength: 24 }, { id: 'shelves', name: t('رفوف', 'Shelves'), value: 58_000, strength: 18 }, { id: 'lockers', name: t('خزائن', 'Lockers'), value: 31_000, strength: 12 }] },
        { id: 'devices', name: t('الأجهزة', 'Devices'), items: [{ id: 'printers', name: t('طابعات', 'Printers'), value: 74_000, strength: 9 }, { id: 'screens', name: t('شاشات', 'Screens'), value: 66_000, strength: 11 }, { id: 'phones', name: t('هواتف', 'Phones'), value: 27_000, strength: 7 }] },
        { id: 'paper', name: t('الورقيات', 'Paper'), items: [{ id: 'copy', name: t('ورق طباعة', 'Copy paper'), value: 42_000, strength: 21 }, { id: 'books', name: t('دفاتر', 'Notebooks'), value: 19_000, strength: 38 }] },
        { id: 'other', name: t('أخرى', 'Other'), value: 16_000, strength: 15 },
      ]}
    />
  );
};

export const PolarChart: Sample = ({ t }) => (
  <Special.PolarChart
    title={t('تقييم الموردين', 'Rating of the suppliers')}
    summary={t('الأفق أفضل في الجودة والدعم، والنخيل أسرع وأرخص.', 'Horizon is better in quality and support, Palm is faster and cheaper.')}
    axis={t('المعيار', 'Criterion')}
    categories={[t('الجودة', 'Quality'), t('السرعة', 'Speed'), t('السعر', 'Price'), t('الدعم', 'Support'), t('الالتزام', 'Reliability'), t('التغليف', 'Packing')]}
    series={[{ id: 'horizon', name: t('الأفق', 'Horizon'), values: [9, 6, 5, 9, 8, 7] }, { id: 'palm', name: t('النخيل', 'Palm'), values: [6, 9, 9, 5, 7, 6] }]}
  />
);

export const RangeSelector: Sample = ({ t }) => {
  const [[from, to], setRange] = useState<readonly [number, number]>([8, 19]);
  const months = Array.from({ length: 24 }, (_, at) => `${2025 + Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}-01`);
  const sales = [42, 45, 51, 48, 56, 62, 58, 64, 71, 68, 83, 95, 61, 63, 70, 74, 79, 86, 81, 88, 94, 97, 112, 128];
  return (
    <>
      <Charts.LineChart
        title={t('المبيعات بالألف', 'Sales in thousands')}
        summary={t('المبيعات في الفترة المختارة.', 'The sales in the chosen period.')}
        axis={t('الشهر', 'Month')}
        categories={months.slice(from, to + 1)}
        series={[{ id: 'sales', name: t('المبيعات', 'Sales'), values: sales.slice(from, to + 1) }]}
        height={180}
      />
      <Special.RangeSelector label={t('فترة المبيعات', 'Period of the sales')} categories={months} values={sales} value={[from, to]} onChange={setRange} />
    </>
  );
};
