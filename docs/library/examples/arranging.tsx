/** @jsxImportSource react */
/* The second part of the recommended parts of the second inventory, all on one page, for the pictures. */
import { RecurrenceEditor, RuleBuilder } from '../site/groups/automation/samples';
import { Arrange, ComparisonViewer, Heatmap } from '../site/groups/overview/samples';
import { ArrangeEmpty, ArrangeGrid, ArrangeOff, ComparisonEmpty, ComparisonLoading, ComparisonSame, HeatmapEmpty, HeatmapLoading, HeatmapTones, RecurrenceMonthly, RecurrenceOff, RecurrenceWrong, RuleEmpty, RuleOff, RuleWrong } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const arranging: Example = t => (
  <>
    <h1>{t('قواعد ومقارنة وترتيب', 'Rules, comparing and arranging')}</h1>
    <Part title={t('منشئ القواعد', 'Rule builder')} wide><RuleBuilder t={t} /><RuleEmpty t={t} /><RuleWrong t={t} /><RuleOff t={t} /></Part>
    <Part title={t('محرر التكرار', 'Recurrence editor')} wide><RecurrenceEditor t={t} /><RecurrenceMonthly t={t} /><RecurrenceWrong t={t} /><RecurrenceOff t={t} /></Part>
    <Part title={t('عارض المقارنة', 'Comparison viewer')} wide><ComparisonViewer t={t} /><ComparisonSame t={t} /><ComparisonLoading t={t} /><ComparisonEmpty t={t} /></Part>
    <Part title={t('خريطة حرارية', 'Heatmap')} wide><Heatmap t={t} /><HeatmapTones t={t} /><HeatmapLoading t={t} /><HeatmapEmpty t={t} /></Part>
    <Part title={t('ترتيب بالسحب', 'Free arrangement')} wide><Arrange t={t} /><ArrangeGrid t={t} /><ArrangeOff t={t} /><ArrangeEmpty t={t} /></Part>
  </>
);
