/** @jsxImportSource react */
import { formatDate, formatDateTime, formatNumber, formatTime, type Reader } from '@lozema/core';
import { Fragment, type ReactNode } from 'react';
import { useReader } from '../index';
import type { Block, CellValue, Paragraph, Piece, Sheet, Slide } from './office/model';
import { useWords, type Words } from './words';

/* A document does not change while it is shown, so the place in it is a good key. */
/* oxlint-disable react/no-array-index-key */

const OnePiece = ({ piece }: { piece: Piece }): ReactNode => {
  const words = useWords();
  if (piece.kind === 'break') return <br />;
  if (piece.kind === 'picture') return <img src={piece.src} alt={piece.text || words.picture} />;
  let text: ReactNode = piece.text;
  if (piece.isBold) text = <strong>{text}</strong>;
  if (piece.isItalic) text = <em>{text}</em>;
  if (piece.isStruck) text = <s>{text}</s>;
  if (piece.place === 'sup') text = <sup>{text}</sup>;
  if (piece.place === 'sub') text = <sub>{text}</sub>;
  return piece.link === undefined ? text : <a href={piece.link} target="_blank" rel="noreferrer noopener">{text}</a>;
};
const directionOf = (isRtl: boolean | undefined) => (isRtl ? 'rtl' : 'auto');
const Pieces = ({ pieces }: { pieces: readonly Piece[] }) => pieces.map((piece, at) => <OnePiece key={at} piece={piece} />);

function Text({ paragraph }: { paragraph: Paragraph }) {
  const { level, isRtl, align, pieces } = paragraph;
  /* The page around the viewer has the first two levels. */
  const Tag = level === undefined ? 'p' : (`h${Math.min(6, level + 2)}` as 'h3');
  return <Tag dir={directionOf(isRtl)} data-level={level} data-align={align}><Pieces pieces={pieces} /></Tag>;
}

/** The items from `from` on that stand at least so deep, with the lists inside them. */
const listFrom = (items: readonly Paragraph[], from: number, depth: number): [ReactNode, number] => {
  const isOrdered = items[from]!.list!.number !== null;
  const rows: ReactNode[] = [];
  let at = from;
  while (at < items.length && items[at]!.list!.depth >= depth && (items[at]!.list!.depth > depth || (items[at]!.list!.number !== null) === isOrdered)) {
    const item = items[at]!;
    let inside: ReactNode = null;
    /* A list may start deeper than its first level. */
    const isDeeper = item.list!.depth > depth;
    let next = isDeeper ? at : at + 1;
    if (next < items.length && items[next]!.list!.depth > depth) [inside, next] = listFrom(items, next, depth + 1);
    rows.push(<li key={at} dir={directionOf(item.isRtl)} value={!isDeeper && isOrdered ? item.list!.number! : undefined}>{isDeeper ? null : <Pieces pieces={item.pieces} />}{inside}</li>);
    at = next;
  }
  const Tag = isOrdered ? 'ol' : 'ul';
  return [<Tag key={from} dir={directionOf(items[from]!.isRtl)}>{rows}</Tag>, at];
};

export function Blocks({ blocks }: { blocks: readonly Block[] }) {
  const shown: ReactNode[] = [];
  for (let at = 0; at < blocks.length; at++) {
    const block = blocks[at]!;
    if (block.kind === 'page') shown.push(<hr key={at} />);
    else if (block.kind === 'table') {
      shown.push(
        <div key={at} className="lz-doc-table">
          <table dir={block.isRtl ? 'rtl' : undefined}>
            <tbody>{block.rows.map((row, y) => <tr key={y}>{row.map((cell, x) => <td key={x} colSpan={cell.columns} rowSpan={cell.rows}><Blocks blocks={cell.blocks} /></td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
    } else if (block.list) {
      const items: Paragraph[] = [];
      const start = at;
      for (let next = blocks[at]; next?.kind === 'paragraph' && next.list; next = blocks[++at]) items.push(next);
      at--;
      for (let from = 0; from < items.length;) {
        const [list, next] = listFrom(items, from, 0);
        shown.push(<Fragment key={`${start} ${from}`}>{list}</Fragment>);
        from = next;
      }
    } else shown.push(<Text key={at} paragraph={block} />);
  }
  return shown;
}

export function Slides({ slides }: { slides: readonly Slide[] }) {
  const words = useWords();
  const reader = useReader();
  return slides.map((slide, at) => {
    const name = words.slide.replace('#', formatNumber(at + 1, reader));
    return (
      <section key={at} className="lz-doc-page" aria-label={slide.title ? `${name}: ${slide.title}` : name}>
        <p className="lz-muted" aria-hidden="true">{name}</p>
        {slide.title === null ? null : <h3 dir="auto" data-level={2}>{slide.title}</h3>}
        <Blocks blocks={slide.blocks} />
      </section>
    );
  });
}

const cellText = (value: CellValue | null, reader: Reader, words: Words): string => {
  if (value === null) return '';
  if ('text' in value) return value.text === 'TRUE' ? words.yes : value.text === 'FALSE' ? words.no : value.text;
  if ('date' in value) return (value.has === 'date' ? formatDate : value.has === 'time' ? formatTime : formatDateTime)(value.date, reader);
  const { number, decimals, isGrouped = false, isPercent } = value;
  if (isPercent) return formatNumber(number, reader, { style: 'percent', minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return formatNumber(number, reader, decimals === undefined ? { useGrouping: false, maximumFractionDigits: 10 } : { useGrouping: isGrouped, minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};
/** 0 is A, 26 is AA. */
const letters = (column: number): string => (column < 26 ? '' : letters(Math.floor(column / 26) - 1)) + String.fromCodePoint(65 + (column % 26));

/** The cells of one sheet, with the letters and numbers by which people speak of them. */
export function SheetTable({ sheet }: { sheet: Sheet }) {
  const words = useWords();
  const reader = useReader();
  const width = Math.max(0, ...sheet.rows.map(row => row.reduce((sum, cell) => sum + cell.columns, 0)));
  return (
    <table className="lz-doc-sheet" dir={sheet.isRtl ? 'rtl' : 'ltr'}>
      <caption className="lz-sr">{sheet.name}</caption>
      <thead><tr><td aria-hidden="true" />{Array.from({ length: width }, (_, at) => <th key={at} scope="col">{letters(at)}</th>)}</tr></thead>
      <tbody>
        {sheet.rows.map((row, y) => (
          <tr key={y}>
            <th scope="row">{y + 1}</th>
            {row.map((cell, x) => <td key={x} colSpan={cell.columns} rowSpan={cell.rows} data-bold={cell.isBold || undefined} data-number={cell.value !== null && !('text' in cell.value) ? '' : undefined}><bdi>{cellText(cell.value, reader, words)}</bdi></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
