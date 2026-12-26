import { adaptGrid } from '@lozema/bridge';
import { compareTexts, formatDate, formatMoney, formatNumber } from '@lozema/core';
import { useReader } from '@lozema/react';
import { Grid, type Column } from '@serenity-is/sleekgrid';
import { useEffect, useRef } from 'react';
import type { Product } from './products';

/** The grid draws itself, so React gives it a place and new rows. Only the rows in view are in the page, however many there are. */
export function ProductGrid({ products, labelledBy }: { products: readonly Product[]; labelledBy: string }) {
  const place = useRef<HTMLDivElement>(null);
  const reader = useReader();

  useEffect(() => {
    const t = (ar: string, en: string) => (reader.language === 'ar' ? ar : en);
    const compare = compareTexts(reader.language);
    const rows = [...products];
    const columns: Column<Product>[] = [
      { id: 'name', field: reader.language, name: t('المنتج', 'Product'), width: 260, minWidth: 180, sortable: true },
      { id: 'price', field: 'price', name: t('السعر', 'Price'), width: 160, minWidth: 130, sortable: true, cssClass: 'align-right', headerCssClass: 'align-right', format: ({ value }) => formatMoney(value, 'SAR', reader) },
      { id: 'stock', field: 'stock', name: t('المخزون', 'Stock'), width: 120, minWidth: 100, sortable: true, cssClass: 'align-right', headerCssClass: 'align-right', format: ({ value }) => formatNumber(value, reader) },
      { id: 'added', field: 'added', name: t('أضيف في', 'Added on'), width: 140, minWidth: 120, sortable: true, format: ({ value }) => formatDate(value, reader) },
    ];
    const box = place.current!;
    box.setAttribute('aria-labelledby', labelledBy);
    const grid = new Grid<Product>(box, rows, columns, { enableCellNavigation: true, enableColumnReorder: false, forceFitColumns: true });
    /* The Lozema design follows by itself. This adds the names for screen readers, sorting with the keyboard and the height of the rows. */
    adaptGrid(grid);
    grid.onSort.subscribe((_, sorted) => {
      const { sortCol, sortAsc } = sorted!;
      const field = sortCol?.field as keyof Product;
      rows.sort((a, b) => (sortAsc ? 1 : -1) * (typeof a[field] === 'number' ? Number(a[field]) - Number(b[field]) : compare(String(a[field]), String(b[field]))));
      grid.invalidate();
    });
    const resized = new ResizeObserver(() => { grid.resizeCanvas(); grid.autosizeColumns(); });
    resized.observe(box);
    return () => {
      resized.disconnect();
      grid.destroy();
    };
  }, [products, reader, labelledBy]);

  return <div ref={place} className="app-grid" />;
}
