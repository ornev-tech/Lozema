import type { Block, Paragraph, Piece, ReadDocument, TableCell } from './model';
import { all, attribute, child, children, isOn, pictureMaker, relationsOf, safeLink } from './xml';
import { UnreadableDocument, type Parts } from './zip';

const DOCUMENT = 'word/document.xml';
/* A table inside a table inside a table. Deeper ones are made to stop a reader. */
const MAX_DEPTH = 12;

/** Reads the words, headings, lists, tables, pictures and links of a Word file, in their order. */
export const readWord = async (parts: Parts): Promise<ReadDocument> => {
  const [document, styles, numbering, relations] = [await parts.xml(DOCUMENT), await parts.xml('word/styles.xml'), await parts.xml('word/numbering.xml'), await relationsOf(parts, DOCUMENT)];
  const body = child(document, 'body');
  if (!body) throw new UnreadableDocument();
  const pictures = pictureMaker(parts);

  /* ---------- styles: which are headings, and what else a paragraph takes from them ---------- */
  const styleOf = new Map(children(styles, 'style').map(style => [attribute(style, 'styleId') ?? '', style]));
  /** The first answer along the styles that stand on each other. */
  const inherited = <T>(id: string | undefined, ask: (style: Element) => T | undefined): T | undefined => {
    const seen = new Set<string>();
    for (let next = id; next !== undefined && !seen.has(next); next = attribute(child(styleOf.get(next), 'basedOn'), 'val')) {
      seen.add(next);
      const style = styleOf.get(next);
      const answer = style && ask(style);
      if (answer !== undefined) return answer;
    }
    return undefined;
  };
  const levelOf = (id: string | undefined) => inherited(id, style => {
    const name = attribute(child(style, 'name'), 'val')?.toLowerCase() ?? '';
    if (name === 'title') return 1;
    const outline = Number(/^heading (\d)$/u.exec(name)?.[1] ?? Number(attribute(child(style, 'pPr', 'outlineLvl'), 'val') ?? 9) + 1);
    return outline <= 6 ? outline : undefined;
  });

  /* ---------- lists ---------- */
  const abstracts = new Map(children(numbering, 'abstractNum').map(one => [attribute(one, 'abstractNumId'), one]));
  const lists = new Map(children(numbering, 'num').map(one => [attribute(one, 'numId'), abstracts.get(attribute(child(one, 'abstractNumId'), 'val'))]));
  const counts = new Map<string, number[]>();
  const listOf = (properties: Element | undefined, style: string | undefined): Paragraph['list'] => {
    const of = child(properties, 'numPr') ?? inherited(style, one => child(one, 'pPr', 'numPr'));
    const id = attribute(child(of, 'numId'), 'val');
    if (id === undefined || id === '0') return undefined;
    const depth = Math.min(8, Number(attribute(child(of, 'ilvl'), 'val') ?? 0) || 0);
    const level = children(lists.get(id), 'lvl').find(one => Number(attribute(one, 'ilvl')) === depth);
    const format = attribute(child(level, 'numFmt'), 'val') ?? 'bullet';
    if (format === 'none') return undefined;
    if (format === 'bullet') return { depth, number: null };
    const count = counts.get(id) ?? [];
    count.length = Math.min(count.length, depth + 1);
    count[depth] = (count[depth] ?? Number(attribute(child(level, 'start'), 'val') ?? 1) - 1) + 1;
    counts.set(id, count);
    return { depth, number: count[depth] };
  };

  /* ---------- text ---------- */
  const readRun = async (run: Element, link: string | undefined, to: Block[], current: () => Piece[]) => {
    const look = child(run, 'rPr');
    if (isOn(child(look, 'vanish'))) return;
    const place = attribute(child(look, 'vertAlign'), 'val');
    const text = (words: string): Piece => ({
      kind: 'text', text: words, isBold: isOn(child(look, 'b')) || isOn(child(look, 'bCs')), isItalic: isOn(child(look, 'i')) || isOn(child(look, 'iCs')), isStruck: isOn(child(look, 'strike')),
      place: place === 'superscript' ? 'sup' : place === 'subscript' ? 'sub' : undefined, link,
    });
    for (const part of children(run)) {
      if (part.localName === 't') current().push(text(part.textContent));
      else if (part.localName === 'tab') current().push(text('\t'));
      else if (part.localName === 'noBreakHyphen') current().push(text('\u2011'));
      else if (part.localName === 'cr') current().push({ kind: 'break' });
      else if (part.localName === 'br') {
        if (attribute(part, 'type') === 'page') to.push({ kind: 'page' });
        else current().push({ kind: 'break' });
      } else if (part.localName === 'drawing' || part.localName === 'AlternateContent') {
        for (const blip of all(part.localName === 'drawing' ? part : child(part, 'Choice'), 'blip')) {
          // oxlint-disable-next-line no-await-in-loop -- the order of the pictures is that of the text
          const src = await pictures.of(relations.get(attribute(blip, 'embed') ?? '')?.target);
          if (src !== undefined) current().push({ kind: 'picture', src, text: attribute(all(part, 'docPr')[0], 'descr') ?? '' });
        }
      }
    }
  };
  const readParagraph = async (element: Element): Promise<Block[]> => {
    const properties = child(element, 'pPr');
    const style = attribute(child(properties, 'pStyle'), 'val');
    const outline = attribute(child(properties, 'outlineLvl'), 'val');
    const level = outline !== undefined && Number(outline) < 6 ? Number(outline) + 1 : levelOf(style);
    const isRtl = isOn(child(properties, 'bidi') ?? inherited(style, one => child(one, 'pPr', 'bidi')));
    const align = attribute(child(properties, 'jc') ?? inherited(style, one => child(one, 'pPr', 'jc')), 'val');
    const paragraph: Paragraph = { kind: 'paragraph', level, isRtl: isRtl || undefined, align: align === 'center' ? 'center' : align === 'end' || align === 'right' ? 'end' : undefined, pieces: [] };
    const breaks: Block[] = [];
    const walk = async (of: Element, link: string | undefined, depth = 0) => {
      if (depth > MAX_DEPTH) return;
      for (const part of children(of)) {
        // oxlint-disable no-await-in-loop -- the order of the text
        if (part.localName === 'r') await readRun(part, link, breaks, () => paragraph.pieces);
        else if (part.localName === 'hyperlink') await walk(part, safeLink(relations.get(attribute(part, 'id') ?? '')?.target), depth + 1);
        /* What was added in a review is part of the text. What was deleted is not, and is left out. */
        else if (['ins', 'moveTo', 'smartTag', 'fldSimple', 'customXml'].includes(part.localName)) await walk(part, link, depth + 1);
        else if (part.localName === 'sdt') await walk(child(part, 'sdtContent') ?? part, link, depth + 1);
        // oxlint-enable no-await-in-loop
      }
    };
    await walk(element, undefined);
    if (isOn(child(properties, 'pageBreakBefore'))) breaks.unshift({ kind: 'page' });
    if (!paragraph.pieces.length) return breaks;
    paragraph.list = level === undefined ? listOf(properties, style) : undefined;
    return [...breaks, paragraph];
  };
  const readTable = async (table: Element, depth: number): Promise<Block> => {
    const rows: TableCell[][] = [];
    /* The cell of the rows above that still goes on, by the column it starts in. */
    const above = new Map<number, TableCell>();
    for (const row of children(table, 'tr')) {
      const cells: TableCell[] = [];
      let column = Number(attribute(child(row, 'trPr', 'gridBefore'), 'val') ?? 0) || 0;
      for (const cell of children(row, 'tc')) {
        const properties = child(cell, 'tcPr');
        const columns = Math.min(100, Math.max(1, Number(attribute(child(properties, 'gridSpan'), 'val') ?? 1) || 1));
        const merge = child(properties, 'vMerge');
        const goesOn = merge && (attribute(merge, 'val') ?? 'continue') === 'continue' ? above.get(column) : undefined;
        if (goesOn) goesOn.rows++;
        else {
          // oxlint-disable-next-line no-await-in-loop -- the order of the cells
          const made: TableCell = { blocks: await readBlocks(cell, depth + 1), columns, rows: 1 };
          cells.push(made);
          if (merge) above.set(column, made);
          else above.delete(column);
        }
        column += columns;
      }
      rows.push(cells);
    }
    return { kind: 'table', isRtl: isOn(child(table, 'tblPr', 'bidiVisual')) || undefined, rows };
  };
  const readBlocks = async (of: Element, depth = 0): Promise<Block[]> => {
    const blocks: Block[] = [];
    if (depth > MAX_DEPTH) return blocks;
    for (const element of children(of)) {
      // oxlint-disable no-await-in-loop -- the order of the document
      if (element.localName === 'p') blocks.push(...await readParagraph(element));
      else if (element.localName === 'tbl') blocks.push(await readTable(element, depth));
      else if (element.localName === 'sdt') blocks.push(...await readBlocks(child(element, 'sdtContent') ?? element, depth + 1));
      else if (element.localName === 'ins' || element.localName === 'customXml') blocks.push(...await readBlocks(element, depth + 1));
      // oxlint-enable no-await-in-loop
    }
    return blocks;
  };
  return { content: { kind: 'word', blocks: await readBlocks(body) }, urls: pictures.urls.values() };
};
