/** @jsxImportSource react */
import { createRoot } from 'react-dom/client';
import { Dashboard, type CoverageData } from '../completeness/Dashboard';
import { dataBeside, language } from './page';

const place = document.querySelector('[data-coverage]')!;
createRoot(place).render(<Dashboard language={language} data={dataBeside<CoverageData>(place)} />);
