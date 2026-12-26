import type { Block, Paragraph, ReadDocument, Slide, TableCell } from './model';
import { attribute, child, children, isOn, pictureMaker, relationsOf, safeLink, type Relation } from './xml';
import { UnreadableDocument, type Parts } from './zip';

const DECK = 'ppt/presentation.xml';
const MAX_DEPTH = 12;

/** Reads the words, tables and pictures of each slide. Where they stand on it is not kept. */
export const readPowerPoint = async (parts: Parts): Promise<ReadDocument> => {
  const deck = await parts.xml(DECK);
  if (!deck) throw new UnreadableDocument();
  const relations = await relationsOf(parts, DECK);
  const pictures = pictureMaker(parts);

  const paragraphsOf = (body: Element | undefined, links: Map<string, Relation>, isList: boolean): Paragraph[] => children(body, 'p').flatMap(element => {
    const properties = child(element, 'pPr');
    const pieces = children(element).flatMap((part): Paragraph['pieces'] => {
      if (part.localName === 'br') return [{ kind: 'break' }];
      if (part.localName !== 'r' && part.localName !== 'fld') return [];
      const look = child(part, 'rPr');
      return [{ kind: 'text', text: child(part, 't')?.textContent ?? '', isBold: attribute(look, 'b') === '1', isItalic: attribute(look, 'i') === '1', link: safeLink(links.get(attribute(child(look, 'hlinkClick'), 'id') ?? '')?.target) }];
    });
    if (!pieces.some(piece => piece.kind === 'text' && piece.text.trim())) return [];
    const align = attribute(properties, 'algn');
    return [{
      kind: 'paragraph', pieces, isRtl: attribute(properties, 'rtl') === '1' || undefined, align: align === 'ctr' ? 'center' : align === 'r' ? 'end' : undefined,
      /* The body of a slide is a list, unless a paragraph says that it has no mark. */
      list: isList && !child(properties, 'buNone') ? { depth: Math.min(8, Number(attribute(properties, 'lvl') ?? 0) || 0), number: null } : undefined,
    } satisfies Paragraph];
  });
  const readSlide = async (name: string): Promise<Slide | null> => {
    const slide = await parts.xml(name);
    if (!slide || attribute(slide, 'show') === '0') return null;
    const links = await relationsOf(parts, name);
    let title: string | null = null;
    const blocks: Block[] = [];
    const walk = async (tree: Element | undefined, depth = 0) => {
      if (depth > MAX_DEPTH) return;
      for (const shape of children(tree)) {
        if (shape.localName === 'grpSp') {
          // oxlint-disable-next-line no-await-in-loop -- the order of the slide
          await walk(shape, depth + 1);
        } else if (shape.localName === 'sp') {
          const place = child(shape, 'nvSpPr', 'nvPr', 'ph');
          const kind = place ? attribute(place, 'type') ?? 'body' : '';
          /* The date, the number and the foot stand on every slide. */
          if (['dt', 'sldNum', 'ftr'].includes(kind)) continue;
          const found = paragraphsOf(child(shape, 'txBody'), links, kind === 'body');
          if (title === null && (kind === 'title' || kind === 'ctrTitle')) title = found.map(one => one.pieces.map(piece => (piece.kind === 'text' ? piece.text : ' ')).join('')).join(' ') || null;
          else blocks.push(...found);
        } else if (shape.localName === 'pic') {
          // oxlint-disable-next-line no-await-in-loop -- the order of the slide
          const src = await pictures.of(links.get(attribute(child(shape, 'blipFill', 'blip'), 'embed') ?? '')?.target);
          if (src !== undefined) blocks.push({ kind: 'paragraph', pieces: [{ kind: 'picture', src, text: attribute(child(shape, 'nvPicPr', 'cNvPr'), 'descr') ?? '' }] });
        } else if (shape.localName === 'graphicFrame') {
          const table = child(shape, 'graphic', 'graphicData', 'tbl');
          if (!table) continue;
          blocks.push({
            kind: 'table', isRtl: isOn(child(table, 'tblPr')) && attribute(child(table, 'tblPr'), 'rtl') === '1' ? true : undefined,
            rows: children(table, 'tr').map(row => children(row, 'tc').filter(cell => attribute(cell, 'hMerge') !== '1' && attribute(cell, 'vMerge') !== '1').map((cell): TableCell => ({
              blocks: paragraphsOf(child(cell, 'txBody'), links, false), columns: Math.min(100, Number(attribute(cell, 'gridSpan') ?? 1) || 1), rows: Math.min(1000, Number(attribute(cell, 'rowSpan') ?? 1) || 1),
            }))),
          });
        }
      }
    };
    await walk(child(slide, 'cSld', 'spTree'));
    return { title, blocks };
  };
  const slides: Slide[] = [];
  // oxlint-disable-next-line no-await-in-loop -- what is unpacked is counted over all of them
  for (const one of children(child(deck, 'sldIdLst'), 'sldId')) slides.push(...[await readSlide(relations.get(relationId(one))?.target ?? '')].filter(slide => slide !== null));
  return { content: { kind: 'slides', slides }, urls: pictures.urls.values() };
};
/* The slide has an `id` of its own beside the `r:id` that names its part. */
const relationId = (of: Element) => [...of.attributes].find(one => one.localName === 'id' && one.namespaceURI?.includes('relationships'))?.value ?? '';
