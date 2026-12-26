/** @jsxImportSource react */
/* The pages of the library about the values under every component, for the pictures. */
import { Elevation, FocusRing, LayoutGrid, Motion, Spacing } from '../site/groups/foundations/samples';
import { Link, VerticalTabs } from '../site/groups/shell/samples';
import { Colors, Print, Typography } from '../site/samples';
import type { Example } from './main';
import { Part } from './Part';

export const foundations: Example = t => (
  <>
    <h1>{t('الأسس', 'Foundations')}</h1>
    <Part title={t('الألوان', 'Colors')} wide><Colors t={t} /></Part>
    <Part title={t('الخطوط', 'Typography')} wide><Typography t={t} /></Part>
    <Part title={t('المسافات', 'Spacing')} wide><Spacing t={t} values={{ density: 'compact' }} /></Part>
    <Part title={t('الارتفاع والحدود', 'Elevation and borders')} wide><Elevation t={t} values={{}} /></Part>
    <Part title={t('الحركة', 'Motion')} wide><Motion t={t} values={{ reduced: true }} /></Part>
    <Part title={t('شبكة الصفحة', 'Layout grid')} wide><LayoutGrid t={t} values={{}} /></Part>
    <Part title={t('حلقة التركيز', 'Focus ring')} wide><FocusRing t={t} values={{ surface: 'all' }} /></Part>
    <Part title={t('الطباعة', 'Print')} wide><Print t={t} /></Part>
    <Part title={t('الروابط', 'Links')} wide><Link t={t} /></Part>
    <Part title={t('التبويبات الرأسية', 'Vertical tabs')} wide><VerticalTabs t={t} /></Part>
  </>
);
