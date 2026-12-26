/** @jsxImportSource react */
import { createRoot } from 'react-dom/client';
import { ThemeEditor } from '../../../theme-editor/ThemeEditor';
import { language } from './page';

createRoot(document.querySelector('[data-theme-editor]')!).render(<ThemeEditor language={language} />);
