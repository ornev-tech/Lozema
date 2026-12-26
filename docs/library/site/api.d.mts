import type { Play, Property } from './page-data';

export interface ReadProperty extends Omit<Property, 'words'> {
  /** The comment beside the property in the code. */
  doc: string;
}
export const openTypes: (root: string) => {
  componentsOf: (file: string) => Record<string, { props: ReadProperty[]; html: boolean }>;
  tagOf: (code: string, name: string) => Play['tag'] | null;
  close: () => void;
};
