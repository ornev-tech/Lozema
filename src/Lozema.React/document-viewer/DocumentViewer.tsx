/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Callout, EmptyState, Icon, Select, Skeleton, useReader, useTexts } from '../index';
import type { Content } from './office/model';
import { MAX_COLUMNS, MAX_ROWS } from './office/excel';
import { DocumentProblem, kindOf, openDocument, type DocumentKind, type Opened, type Problem } from './open';
import { Blocks, SheetTable, Slides } from './Pages';
import { useWords } from './words';

export interface DocumentViewerProps {
  /** With its ending: "Contract.docx". It says how the file is opened. */
  name: string;
  /** The address on the server, or the file itself. An address has to be on this site, or on one that allows this. */
  src: string | Blob;
  /** Only for a name without an ending: `application/pdf`. */
  type?: string | undefined;
  /** Another address to save the file from. Null when it must not be saved. */
  download?: string | null | undefined;
  /** The address of the same file as PDF, from a server that turns Office files into PDF. It then shows the exact pages. */
  pdf?: string | undefined;
  /** In pixels. */
  height?: number | undefined;
  /** In bytes, for an Office file. A larger one is only offered to be saved. */
  maxSize?: number | undefined;
}
const ZOOMS = [50, 75, 100, 125, 150, 200, 300, 400];
const MB = 1024 * 1024;
const isBlank = (content: Content) => (content.kind === 'word' ? !content.blocks.length : content.kind === 'slides' ? !content.slides.length : content.kind === 'sheets' ? content.sheets.every(sheet => !sheet.rows.length) : !content.text.trim());

/** Shows a file inside the page: PDF, pictures, text, and what is in Word, Excel and PowerPoint files. */
export function DocumentViewer(props: DocumentViewerProps) {
  const { name, src, pdf } = props;
  /* Each file starts anew, with its own zoom and sheet. */
  const [last, setLast] = useState({ src, count: 0 });
  if (last.src !== src) setLast({ src, count: last.count + 1 });
  return <Shown key={`${last.count} ${name} ${pdf ?? ''}`} {...props} />;
}

function Shown({ name, src, type, download, pdf, height, maxSize = 20 * MB }: DocumentViewerProps) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const kind = kindOf(name, type);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [round, setRound] = useState(0);
  const [zoom, setZoom] = useState(ZOOMS.indexOf(100));
  const [sheet, setSheet] = useState('0');
  const isConverted = pdf !== undefined && (kind === 'word' || kind === 'excel' || kind === 'powerpoint');
  const [source, how]: [string | Blob, DocumentKind | null] = isConverted ? [pdf, 'pdf'] : [src, kind];

  useEffect(() => {
    if (how === null) return undefined;
    const control = new AbortController();
    const urls: string[] = [];
    const giveBack = () => {
      for (const url of urls.splice(0)) URL.revokeObjectURL(url);
    };
    void (async () => {
      try {
        const next = await openDocument(source, how, name, maxSize, round > 0, control.signal, url => urls.push(url));
        if (control.signal.aborted) giveBack();
        else {
          setOpened(next);
          setProblem(null);
        }
      } catch (error) {
        if (!control.signal.aborted) setProblem(error instanceof DocumentProblem ? error.problem : 'refused');
      }
    })();
    return () => {
      control.abort();
      giveBack();
    };
  }, [source, how, name, maxSize, round]);

  const saveFrom = download === undefined && typeof src === 'string' ? src : download;
  const save = saveFrom ? <a className="lz-btn" href={saveFrom} download={name}><Icon name="download" />{words.download}</a> : null;
  const again = () => {
    setProblem(null);
    setRound(round + 1);
  };
  const content = opened?.view === 'content' ? opened.content : null;
  const shownSheet = content?.kind === 'sheets' ? content.sheets[Number(sheet)] : undefined;
  const isFull = content !== null && !isBlank(content);
  const canZoom = problem === null && (opened?.view === 'image' || isFull);

  const inside = (): ReactNode => {
    if (how === null) return <EmptyState kind="noData" level={3} title={words.noView} text={words.noViewText} />;
    if (problem === 'tooLarge') return <EmptyState kind="noData" level={3} title={words.tooLarge} text={words.tooLargeText} />;
    if (problem === 'denied') return <EmptyState kind="noAccess" level={3} title={words.notOpened} text={words.denied} />;
    if (problem !== null) return <Callout tone="danger" announce title={words.notOpened} actions={problem === 'broken' ? undefined : <Button size="sm" icon="refresh" onClick={again}>{texts.tryAgain}</Button>}>{words[problem]}</Callout>;
    if (opened === null) return <><output className="lz-sr">{words.loading.replace('#', name)}</output><Skeleton count={6} /></>;
    if (opened.view === 'image') return <img className="lz-doc-image" data-fits={ZOOMS[zoom] === 100 || undefined} src={opened.src} alt={name} style={{ '--lz-width': `${ZOOMS[zoom]}%` }} onError={() => setProblem('broken')} />;
    /* In a sandbox the browser would not start its own PDF viewer. The address is that of a PDF of the application. */
    // oxlint-disable-next-line react/iframe-missing-sandbox -- see above
    if (opened.view === 'pdf') return navigator.pdfViewerEnabled ? <iframe className="lz-doc-frame" src={opened.src} title={name} /> : <EmptyState kind="noData" level={3} title={words.noPdf} action={<a className="lz-btn" href={opened.src} target="_blank" rel="noreferrer noopener"><Icon name="out" />{words.openPdf}</a>} />;
    if (!isFull || content === null) return <EmptyState kind="noData" level={3} title={words.empty} text={words.emptyText} />;
    if (content.kind === 'word') return <article className="lz-doc-page"><Blocks blocks={content.blocks} /></article>;
    if (content.kind === 'slides') return <Slides slides={content.slides} />;
    if (content.kind === 'text') return <pre className="lz-doc-page" dir="auto">{content.text}</pre>;
    return shownSheet?.rows.length ? <SheetTable sheet={shownSheet} /> : <EmptyState kind="noData" level={3} title={words.empty} text={words.emptyText} />;
  };
  const note = content?.kind === 'text' && content.isCut ? words.cut : shownSheet?.isCut ? words.cutSheet.replace('#', formatNumber(MAX_ROWS, reader)).replace('*', formatNumber(MAX_COLUMNS, reader)) : isFull && (kind === 'word' || kind === 'powerpoint' || kind === 'excel') ? words.content : null;
  const step = (by: 1 | -1) => setZoom(Math.max(0, Math.min(ZOOMS.length - 1, zoom + by)));
  return (
    <section className="lz-doc" aria-label={name} aria-busy={(how !== null && opened === null && problem === null) || undefined} style={height === undefined ? undefined : { '--lz-height': `${height}px` }}>
      <div className="lz-doc-bar">
        <Icon name={kind === 'image' ? 'image' : 'file'} />
        <bdi className="lz-clip" title={name}>{name}</bdi>
        <span className="lz-doc-tools">
          {content?.kind === 'sheets' && content.sheets.length > 1 ? <Select aria-label={words.sheet} value={sheet} onChange={next => setSheet(next ?? '0')} items={content.sheets.map((one, at) => ({ value: String(at), text: one.name }))} /> : null}
          {canZoom ? (
            <span className="lz-doc-zoom">
              <Button variant="quiet" className="lz-btn-icon" aria-label={words.smaller} aria-disabled={zoom === 0 || undefined} onClick={() => step(-1)}>−</Button>
              <bdi className="lz-num" aria-live="polite">{`${formatNumber(ZOOMS[zoom]!, reader)}%`}</bdi>
              <Button variant="quiet" className="lz-btn-icon" aria-label={words.larger} aria-disabled={zoom === ZOOMS.length - 1 || undefined} onClick={() => step(1)}>+</Button>
            </span>
          ) : null}
          {save}
        </span>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- what is larger than its place is moved with the arrow keys */}
      <section className="lz-doc-place" data-view={problem === null ? opened?.view : undefined} aria-label={words.inside.replace('#', name)} tabIndex={canZoom ? 0 : undefined} style={{ '--lz-value': `${ZOOMS[zoom]}%` }}>{inside()}</section>
      {note === null ? null : <p className="lz-doc-note">{note}</p>}
    </section>
  );
}
