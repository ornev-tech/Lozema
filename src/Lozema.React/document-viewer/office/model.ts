/* What the readers of Word, Excel and PowerPoint give, without anything of their formats. */
export type Piece =
  | { kind: 'text'; text: string; isBold?: boolean; isItalic?: boolean; isStruck?: boolean; place?: 'sub' | 'sup' | undefined; link?: string | undefined }
  | { kind: 'break' }
  | { kind: 'picture'; src: string; text: string };
export interface Paragraph {
  kind: 'paragraph';
  /** 1 to 6 for a heading. */
  level?: number | undefined;
  list?: { depth: number; number: number | null } | undefined;
  isRtl?: boolean | undefined;
  align?: 'center' | 'end' | undefined;
  pieces: Piece[];
}
export interface TableCell {
  blocks: Block[];
  columns: number;
  rows: number;
}
export type Block = Paragraph | { kind: 'table'; isRtl?: boolean | undefined; rows: TableCell[][] } | { kind: 'page' };

export type CellValue = { text: string } | { number: number; decimals?: number | undefined; isGrouped?: boolean; isPercent?: boolean } | { date: Date; has: 'date' | 'time' | 'both' };
export interface Sheet {
  name: string;
  isRtl: boolean;
  rows: { value: CellValue | null; columns: number; rows: number; isBold: boolean }[][];
  /** More rows or columns stand in the file. */
  isCut: boolean;
}
export interface Slide {
  title: string | null;
  blocks: Block[];
}
export type Content = { kind: 'word'; blocks: Block[] } | { kind: 'sheets'; sheets: Sheet[] } | { kind: 'slides'; slides: Slide[] } | { kind: 'text'; text: string; isCut: boolean };
/** The content, and the addresses that were made for its pictures. They are given back when the reader leaves. */
export interface ReadDocument {
  content: Content;
  urls: Iterable<string>;
}
