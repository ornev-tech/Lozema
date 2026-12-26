import type { IconName } from '@lozema/core';

type Both = Record<'ar' | 'en', string>;
export interface CatalogPart extends Both {
  name: string;
  use: Both;
  /* The rest is for the pages in groups/<folder>, see groups/README.md. */
  ids?: string;
  words?: string;
  covers?: string[];
  /** Entries of the second inventory, study/v2/additions.mjs. Such a page covers none of the first. */
  adds?: string[];
  status?: 'preview' | 'stable' | 'deprecated';
  frame?: boolean;
  framework?: boolean;
  tall?: boolean;
  controls?: { name: string; kind: 'boolean' | 'choice' | 'string' | 'number'; values?: (string | number)[]; start: string | number | boolean; words: [ar: string, en: string]; /** Seen only after a press, so no still picture of it is drawn. */ still?: false }[];
  /** The table of properties of something that has no types to read: attributes, methods of C#, options of a widget. */
  api?: { name: string; type: string; initial?: string; required?: boolean; event?: boolean; words: [ar: string, en: string] }[];
  permissions?: [ar: string, en: string];
  /** States shown by markup that the build cannot read `data-shows` from. */
  shows?: string[];
  uses?: string[];
  /** Files in tests/browser, when they are others than those of the group. */
  tests?: string[];
}
export interface CatalogGroup extends Both {
  id: string;
  icon: IconName;
  /** The package that brings the components. */
  from: string;
  /** Files in tests/browser, without their ending. */
  tests: string[];
  /** The place in the menu. */
  order: number;
  /** The folder in groups/ that it comes from. */
  folder?: string;
  parts: CatalogPart[];
}
export const groups: CatalogGroup[];
export const parts: (CatalogPart & { group: CatalogGroup })[];
export const tall: ReadonlySet<string>;
