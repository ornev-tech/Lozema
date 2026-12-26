/** @jsxImportSource react */
import { RecordMark } from '@lozema/react/record-marks';
import { drawn } from '../../Shared/page.tsx';
import type { Product } from './products.ts';

export const hasMark = ({ Marks = '' }: Product, kind: 'flag' | 'favorite'): boolean => Marks.split(',').includes(kind);

/** The flag and the star of the reader behind the name. */
export const rowMarks = (product: Product): DocumentFragment => drawn(<>{hasMark(product, 'favorite') ? <RecordMark quiet kind="favorite" /> : null}{hasMark(product, 'flag') ? <RecordMark quiet kind="flagged" /> : null}</>);
