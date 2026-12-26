/** @jsxImportSource react */
import { isLanguage } from '@lozema/core';
import { LozemaProvider } from '@lozema/react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { actions, actionsOpen } from './actions';
import { advancedChoices, advancedChoicesEmpty } from './advanced-choices';
import { advancedCharts } from './advanced-charts';
import { advancedRecords, sessionOver, sessionSoon, viewerOpen } from './advanced-records';
import { advancedForms, advancedFormsUsed } from './advanced-forms';
import { application } from './application';
import { change, changeAudit, changePairs } from './change';
import { charts, chartsLtr } from './charts';
import { choices, searching, searchingFull } from './choices';
import { content, contentLong } from './content';
import { dates, datesHijri } from './dates';
import { confirmOpen, dialogOpen, dialogs, panelOpen, record, records } from './dialogs';
import { arranging } from './arranging';
import { planning } from './planning';
import { combined } from './combined';
import { essentials } from './essentials';
import { extras } from './extras';
import { feedback, missing } from './feedback';
import { fields, secrets } from './fields';
import { eventCalendar, eventCalendarEmpty, eventDay, eventList, eventWeek } from './event-calendar';
import { dataGrids } from './data-grids';
import { gridImport, gridImportOpen } from './grid-import';
import { gridTools, gridToolsFilters, gridToolsUsed, manyViews } from './grid-tools';
import { kanban, kanbanFixed, kanbanLanes, kanbanStates } from './kanban';
import { pivotTable } from './pivot-table';
import { recordPicker, recordPickerCodes, recordPickerOne, recordPickerOpen } from './record-picker';
import { imageManager, imageManagerEmpty, imageManagerRead } from './image-manager';
import { form, settingRows, wizard } from './forms';
import { foundations } from './foundations';
import { frames } from './frames';
import { list } from './lists';
import { longPage } from './long-page';
import { pageTop, settings } from './pages';
import { patterns } from './patterns';
import { richText, richTextEmpty } from './rich-text';
import { gridPanels, gridPanelsExport } from './grid-panels';
import { simpleTable, simpleTablePaged, simpleTableStates } from './simple-table';
import { serverForm, serverFormLocked } from './server-form';
import { shared } from './shared';
import { diagram } from './diagram';
import { tour } from './tour';
import { dynamicDates } from './dynamic-dates';
import { filterSet } from './filter-set';
import { messages } from './messages';
import { workDialog } from './work-dialog';
import { recordMarks } from './record-marks';
import { businessCharts, scatterCharts, waterfallBullet } from './business-charts';
import { formula } from './formula';
import { fileManager } from './file-manager';
import { documentViewer } from './document-viewer';
import { specialCharts } from './special-charts';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import './examples.css';

/** One page of examples. The library site, the pictures, the accessibility check and the keyboard tests show the same ones. */
export type Example = (t: (ar: string, en: string) => string) => ReactNode;

const examples: Record<string, Example> = { ...frames, ...patterns, ...dataGrids, application, foundations, 'server-form': serverForm, 'server-form-locked': serverFormLocked, shared, actions, 'actions-open': actionsOpen, change, 'change-pairs': changePairs, 'change-audit': changeAudit, fields, secrets, choices, searching, 'searching-full': searchingFull, dates, 'dates-hijri': datesHijri, arranging, planning, diagram, tour, formula, 'dynamic-dates': dynamicDates, 'filter-set': filterSet, messages, 'record-marks': recordMarks, 'work-dialog': workDialog, 'business-charts': businessCharts, 'scatter-charts': scatterCharts, 'waterfall-bullet': waterfallBullet, 'file-manager': fileManager, 'document-viewer': documentViewer, 'special-charts': specialCharts, combined, essentials, extras, feedback, missing, dialogs, 'dialog-open': dialogOpen, 'confirm-open': confirmOpen, 'panel-open': panelOpen, record, records, 'page-top': pageTop, settings, 'long-page': longPage, form, 'setting-rows': settingRows, wizard, list, content, 'content-long': contentLong, charts, 'charts-ltr': chartsLtr, 'event-calendar': eventCalendar, 'event-week': eventWeek, 'event-day': eventDay, 'event-list': eventList, 'event-calendar-empty': eventCalendarEmpty, 'advanced-charts': advancedCharts, 'advanced-records': advancedRecords, 'viewer-open': viewerOpen, 'session-soon': sessionSoon, 'session-over': sessionOver, 'grid-import': gridImport, 'import-open': gridImportOpen, 'pivot-table': pivotTable, 'record-picker': recordPicker, 'record-picker-one': recordPickerOne, 'record-picker-codes': recordPickerCodes, 'record-picker-open': recordPickerOpen, 'grid-tools': gridTools, 'grid-tools-used': gridToolsUsed, 'grid-tools-filters': gridToolsFilters, 'many-views': manyViews, 'image-manager': imageManager, 'image-manager-empty': imageManagerEmpty, 'image-manager-read': imageManagerRead, 'rich-text': richText, 'rich-text-empty': richTextEmpty, 'advanced-choices': advancedChoices, 'advanced-choices-empty': advancedChoicesEmpty, 'advanced-forms': advancedForms, 'advanced-forms-used': advancedFormsUsed, 'grid-panels': gridPanels, 'grid-panels-export': gridPanelsExport, 'simple-table': simpleTable, 'simple-table-paged': simpleTablePaged, 'simple-table-states': simpleTableStates, kanban, 'kanban-lanes': kanbanLanes, 'kanban-states': kanbanStates, 'kanban-fixed': kanbanFixed };

/* <main data-example="shared"></main> in a page with lang and dir. The page is complete when the script has run. */
for (const place of document.querySelectorAll<HTMLElement>('[data-example]')) {
  const example = examples[place.dataset['example'] ?? ''];
  if (!example) throw new Error(`There is no example "${place.dataset['example']}"`);
  const lang = place.closest('[lang]')?.getAttribute('lang');
  const language = isLanguage(lang) ? lang : 'ar';
  flushSync(() => createRoot(place).render(<LozemaProvider language={language}>{example((ar, en) => (language === 'ar' ? ar : en))}</LozemaProvider>));
}
