/* For pages that load the framework with <script> elements: load this one after the scripts of the grid and of the widgets. */
import { adaptAllGrids, adaptForms, type Framework, type GridClass } from './index.ts';

const { Serenity: framework, Slick, flatpickr } = globalThis as unknown as { Serenity?: Partial<Framework>; Slick?: { Grid?: GridClass }; flatpickr?: Framework['flatpickr'] }; // dependency-note
if (Slick?.Grid) adaptAllGrids(Slick.Grid);
else console.error('Lozema.Bridge: load lozema-bridge.global.js after the script of the grid.');
if (framework?.Validator && framework.Culture) adaptForms({ ...(framework as Framework), ...(flatpickr && { flatpickr }) });
else console.error('Lozema.Bridge: load lozema-bridge.global.js after the script of the widgets.');
