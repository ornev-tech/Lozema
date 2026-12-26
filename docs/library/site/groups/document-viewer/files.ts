/* Small files for the examples, written here part by part, so that nobody has to guess what is in them. The first two open in Word and Excel too; the slides have no master, which PowerPoint asks for. */
type Words = (ar: string, en: string) => string;

const CRC = Uint32Array.from({ length: 256 }, (_, at) => {
  let value = at;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});
const checksum = (bytes: Uint8Array) => {
  let sum = 0xffffffff;
  for (const byte of bytes) sum = CRC[(sum ^ byte) & 255]! ^ (sum >>> 8);
  return (sum ^ 0xffffffff) >>> 0;
};
const pack = (type: string, parts: Record<string, string>): Blob => {
  const [files, list]: [Uint8Array<ArrayBuffer>[], Uint8Array<ArrayBuffer>[]] = [[], []];
  let at = 0;
  for (const [path, text] of Object.entries(parts)) {
    const [name, bytes] = [new TextEncoder().encode(path), new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${text}`)];
    /* The same facts stand before each part and in the list at the end. */
    const facts = (head: number, size: number, from: number) => {
      const whole = new Uint8Array(size + name.length);
      const view = new DataView(whole.buffer);
      view.setUint32(0, head, true);
      view.setUint16(from, 20, true);
      view.setUint16(from + 8, 33, true);
      view.setUint32(from + 10, checksum(bytes), true);
      view.setUint32(from + 14, bytes.length, true);
      view.setUint32(from + 18, bytes.length, true);
      view.setUint16(from + 22, name.length, true);
      whole.set(name, size);
      return [whole, view] as const;
    };
    const [local] = facts(0x04034b50, 30, 4);
    const [entry, view] = facts(0x02014b50, 46, 6);
    view.setUint16(4, 20, true);
    view.setUint32(42, at, true);
    files.push(local, bytes);
    list.push(entry);
    at += local.length + bytes.length;
  }
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, list.length, true);
  view.setUint16(10, list.length, true);
  view.setUint32(12, list.reduce((sum, one) => sum + one.length, 0), true);
  view.setUint32(16, at, true);
  return new Blob([...files, ...list, end], { type });
};

const OFFICE = 'application/vnd.openxmlformats-officedocument';
const LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relations = (...targets: readonly [kind: string, target: string][]) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${targets.map(([kind, target], at) => `<Relationship Id="r${at + 1}" Type="${LINKS}/${kind}" Target="${target}"/>`).join('')}</Relationships>`;
const types = (...parts: readonly [path: string, type: string][]) => `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parts.map(([path, type]) => `<Override PartName="/${path}" ContentType="${OFFICE}.${type}+xml"/>`).join('')}</Types>`;

export const contract = (t: Words): Blob => {
  const bidi = t('<w:bidi/>', '');
  const paragraph = (text: string, inside = '') => `<w:p><w:pPr>${inside}${bidi}</w:pPr>${text}</w:p>`;
  const run = (text: string, look = '') => `<w:r><w:rPr>${look}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
  const heading = (level: number, text: string) => paragraph(run(text), `<w:pStyle w:val="H${level}"/>`);
  const item = (list: number, text: string) => paragraph(run(text), `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${list}"/></w:numPr>`);
  const row = (...cells: readonly string[]) => `<w:tr>${cells.map(cell => `<w:tc><w:tcPr><w:tcW w:w="2800" w:type="dxa"/></w:tcPr>${paragraph(run(cell))}</w:tc>`).join('')}</w:tr>`;
  const level = (id: number, format: string, text: string) => `<w:abstractNum w:abstractNumId="${id}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  return pack(`${OFFICE}.wordprocessingml.document`, {
    '[Content_Types].xml': types(['word/document.xml', 'wordprocessingml.document.main'], ['word/styles.xml', 'wordprocessingml.styles'], ['word/numbering.xml', 'wordprocessingml.numbering']),
    '_rels/.rels': relations(['officeDocument', 'word/document.xml']),
    'word/_rels/document.xml.rels': relations(['styles', 'styles.xml'], ['numbering', 'numbering.xml']),
    'word/styles.xml': `<w:styles ${W}>${[1, 2].map(one => `<w:style w:type="paragraph" w:styleId="H${one}"><w:name w:val="heading ${one}"/><w:pPr><w:outlineLvl w:val="${one - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${40 - one * 6}"/></w:rPr></w:style>`).join('')}</w:styles>`,
    'word/numbering.xml': `<w:numbering ${W}>${level(0, 'decimal', '%1.')}${level(1, 'bullet', '•')}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`,
    'word/document.xml': `<w:document ${W}><w:body>${[
      heading(1, t('عقد توريد أثاث', 'Furniture supply contract')),
      paragraph(`${run(t('اتفق الطرفان في ', 'The parties agreed on '))}${run(t('20 ديسمبر 2026', '20 December 2026'), '<w:b/>')}${run(t(' على توريد أثاث المكتب الجديد بالشروط التالية.', ' that the furniture of the new office is supplied under these terms.'))}`),
      heading(2, t('التسليم', 'Delivery')),
      item(1, t('يُسلَّم الأثاث خلال 30 يومًا من التوقيع.', 'The furniture arrives within 30 days of signing.')), item(1, t('يفحص المشتري القطع عند الاستلام.', 'The buyer checks the pieces on arrival.')), item(1, t('تُستبدل القطعة التالفة خلال أسبوع.', 'A damaged piece is replaced within a week.')),
      heading(2, t('الكميات', 'Quantities')),
      `<w:tbl><w:tblPr>${t('<w:bidiVisual/>', '')}<w:tblW w:w="8400" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(side => `<w:${side} w:val="single" w:sz="4"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="2800"/><w:gridCol w:w="2800"/><w:gridCol w:w="2800"/></w:tblGrid>${row(t('القطعة', 'Piece'), t('العدد', 'Quantity'), t('السعر', 'Price'))}${row(t('كرسي مكتب', 'Office chair'), '24', '450')}${row(t('مكتب خشبي', 'Wooden desk'), '12', '1,200')}</w:tbl>`,
      heading(2, t('الدفع', 'Payment')),
      item(2, t('نصف المبلغ عند التوقيع.', 'Half of the amount on signing.')), item(2, t('الباقي بعد التسليم.', 'The rest after delivery.')),
    ].join('')}</w:body></w:document>`,
  });
};

export const prices = (t: Words): Blob => {
  const X = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const text = (place: string, value: string, look = 0) => `<c r="${place}" t="inlineStr" s="${look}"><is><t>${value}</t></is></c>`;
  const number = (place: string, value: number, look: number) => `<c r="${place}" s="${look}"><v>${value}</v></c>`;
  const sheet = (rows: string) => `<worksheet ${X}><sheetViews><sheetView workbookViewId="0"${t(' rightToLeft="1"', '')}/></sheetViews><sheetData>${rows}</sheetData></worksheet>`;
  const goods: [string, number, number, number][] = [[t('كرسي مكتب', 'Office chair'), 450, 0.1, 46374], [t('مكتب خشبي', 'Wooden desk'), 1200, 0.05, 46376], [t('مصباح', 'Lamp'), 89.5, 0, 46380], [t('خزانة ملفات', 'Filing cabinet'), 640, 0.15, 46381]];
  return pack(`${OFFICE}.spreadsheetml.sheet`, {
    '[Content_Types].xml': types(['xl/workbook.xml', 'spreadsheetml.sheet.main'], ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet'], ['xl/worksheets/sheet2.xml', 'spreadsheetml.worksheet'], ['xl/styles.xml', 'spreadsheetml.styles']),
    '_rels/.rels': relations(['officeDocument', 'xl/workbook.xml']),
    'xl/_rels/workbook.xml.rels': relations(['worksheet', 'worksheets/sheet1.xml'], ['worksheet', 'worksheets/sheet2.xml'], ['styles', 'styles.xml']),
    'xl/workbook.xml': `<workbook ${X} xmlns:r="${LINKS}"><sheets><sheet name="${t('الأثاث', 'Furniture')}" sheetId="1" r:id="r1"/><sheet name="${t('الشحن', 'Shipping')}" sheetId="2" r:id="r2"/></sheets></workbook>`,
    'xl/styles.xml': `<styleSheet ${X}><fonts count="2"><font/><font><b/></font></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="9" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': sheet(`<row r="1">${text('A1', t('المنتج', 'Product'), 1)}${text('B1', t('السعر', 'Price'), 1)}${text('C1', t('الخصم', 'Discount'), 1)}${text('D1', t('يسري من', 'Valid from'), 1)}</row>${goods.map(([name, price, share, day], at) => `<row r="${at + 2}">${text(`A${at + 2}`, name)}${number(`B${at + 2}`, price, 2)}${number(`C${at + 2}`, share, 3)}${number(`D${at + 2}`, day, 4)}</row>`).join('')}`),
    'xl/worksheets/sheet2.xml': sheet(`<row r="1">${text('A1', t('المدينة', 'City'), 1)}${text('B1', t('التكلفة', 'Cost'), 1)}</row><row r="2">${text('A2', t('الرياض', 'Riyadh'))}${number('B2', 35, 2)}</row><row r="3">${text('A3', t('جدة', 'Jeddah'))}${number('B3', 60, 2)}</row>`),
  });
};

export const launch = (t: Words): Blob => {
  const P = `xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${LINKS}"`;
  const line = (text: string) => `<a:p><a:pPr${t(' algn="r" rtl="1"', '')}/><a:r><a:t>${text}</a:t></a:r></a:p>`;
  const shape = (id: number, kind: string, lines: readonly string[]) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${kind}"/><p:cNvSpPr/><p:nvPr><p:ph type="${kind}"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="600000" y="${kind === 'title' ? 400000 : 1800000}"/><a:ext cx="8000000" cy="${kind === 'title' ? 1000000 : 3600000}"/></a:xfrm><a:prstGeom prst="rect"/></p:spPr><p:txBody><a:bodyPr/>${lines.map(line).join('')}</p:txBody></p:sp>`;
  const slide = (title: string, ...lines: readonly string[]) => `<p:sld ${P}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shape(2, 'title', [title])}${shape(3, 'body', lines)}</p:spTree></p:cSld></p:sld>`;
  return pack(`${OFFICE}.presentationml.presentation`, {
    '[Content_Types].xml': types(['ppt/presentation.xml', 'presentationml.presentation.main'], ['ppt/slides/slide1.xml', 'presentationml.slide'], ['ppt/slides/slide2.xml', 'presentationml.slide']),
    '_rels/.rels': relations(['officeDocument', 'ppt/presentation.xml']),
    'ppt/_rels/presentation.xml.rels': relations(['slide', 'slides/slide1.xml'], ['slide', 'slides/slide2.xml']),
    'ppt/presentation.xml': `<p:presentation ${P}><p:sldIdLst><p:sldId id="256" r:id="r1"/><p:sldId id="257" r:id="r2"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    'ppt/slides/slide1.xml': slide(t('افتتاح معرض الرياض', 'Opening of the Riyadh showroom'), t('الافتتاح في 15 يناير', 'It opens on 15 January'), t('120 قطعة من المجموعة الجديدة', '120 pieces of the new collection')),
    'ppt/slides/slide2.xml': slide(t('ما بقي قبل الافتتاح', 'What is left before the opening'), t('تركيب الإضاءة', 'Fit the lights'), t('تدريب فريق المبيعات', 'Train the sales team')),
  });
};
