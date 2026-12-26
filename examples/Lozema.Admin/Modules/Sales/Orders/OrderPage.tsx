/** @jsxImportSource react */
import { Toasts } from '@lozema/react';
import { createRoot } from 'react-dom/client';
import { inPage, pageData } from '../../Shared/page.tsx';
import type { PageData } from './orders.ts';
import { OrderView } from './OrderView.tsx';
import { readOrder } from './steps.ts';

const { OrderId } = pageData<PageData>();
createRoot(document.getElementById('order')!).render(inPage(<><OrderView initial={await readOrder(OrderId!)} /><Toasts /></>));
