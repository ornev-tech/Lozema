/** @jsxImportSource react */
/* A form from a C# class for the pictures. Its page also has the scripts of the admin framework. */
import { PropertyForm } from '../site/groups/shell/samples';
import type { Example } from './main';

export const serverForm: Example = t => <><h1>{t('منتج', 'Product')}</h1><PropertyForm t={t} values={{}} /></>;
export const serverFormLocked: Example = t => <><h1>{t('منتج', 'Product')}</h1><PropertyForm t={t} values={{ locked: true }} /></>;
