import '@lozema/core/styles.css';
import '@lozema/core/charts.css';
import '@lozema/core/layout.css';
import '@lozema/core/qr-code.css';
import '@lozema/core/attachments.css';
import '@lozema/core/combined-fields.css';
import '@lozema/core/reading.css';
import '@lozema/core/advanced-forms.css';
import '@lozema/core/rules.css';
import '@lozema/core/heatmap.css';
import '@lozema/core/comparison.css';
import '@lozema/core/arrange.css';
import '@lozema/core/planning.css';
import '@lozema/bridge/grid.css';
import './app.css';
import './own-theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
