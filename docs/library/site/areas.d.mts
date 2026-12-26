import type { IconName } from '@lozema/core';
import type { CatalogGroup } from './catalog.mjs';

type Both = Record<'ar' | 'en', string>;
export interface Area extends Both {
  id: string;
  icon: IconName;
  use: Both;
  groups: string[];
  guides: string[];
  pages: string[];
}
export const areas: Area[];
export const areaOf: (group: CatalogGroup) => Area;
export const groupsIn: (id: string, groups: CatalogGroup[]) => CatalogGroup[];
export const areaFile: (id: string) => string;
