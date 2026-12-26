/** @jsxImportSource react */
import { formatCount, formatDate, formatNumber, formatPercent } from '@lozema/core';
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { ImageViewer } from '../advanced-data/records/ImageViewer';
import { announce, Button, Callout, ConfirmDialog, Dialog, EmptyState, Icon, IconButton, isAccepted, Skeleton, useReader, useTexts } from '../index';
import { classes } from '../shared/styles';
import type { Attachment, AttachmentRights, AttachmentStorage } from './storage';
import { useAttachments, type Upload } from './useAttachments';
import { fileCount, useWords } from './words';

export interface AttachmentManagerProps {
  /** Whose files they are: "Files of the order". */
  label: string;
  /** Where the files are kept: `serverStorage`, or four functions of your own. Another `key` for another record. */
  storage: AttachmentStorage;
  /** What this person may do. What is not named is allowed. */
  rights?: Partial<AttachmentRights> | undefined;
  /** As in the `accept` of a file input: `.pdf,image/*`. The server checks the content again. */
  accept?: string | undefined;
  /** In bytes. */
  maxSize?: number | undefined;
  /** Of all files together, the kept ones too. */
  maxFiles?: number | undefined;
  /** After each change: the kept files, and whether others are still on their way. */
  onChange?: ((attachments: readonly Attachment[], isUploading: boolean) => void) | undefined;
}
const MB = 1_048_576;
const isImage = (type: string) => type.startsWith('image/');
const isPdf = (type: string) => type === 'application/pdf';

/** The files of one record: add, look at, download and delete. Every change is saved at once, not with the form. */
export function AttachmentManager({ label, storage, rights, accept, maxSize, maxFiles, onChange }: AttachmentManagerProps) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const root = useRef<HTMLElement>(null);
  const { kept, loadError, uploads, reload, add, drop, again, remove } = useAttachments(storage, { failedText: texts.uploadFailed, uploadedText: texts.uploaded, onChange });
  const [isOver, setOver] = useState(false);
  const [shown, setShown] = useState<{ attachment: Attachment; address: string } | null>(null);
  const [asked, setAsked] = useState<Attachment | null>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);

  const canAdd = rights?.add !== false && kept !== null;
  const may = (attachment: Attachment, right: 'download' | 'remove') => attachment.can?.[right] ?? rights?.[right] !== false;
  const count = (number: number) => formatCount(number, fileCount, reader);
  const sizeOf = (bytes: number) => (bytes < MB / 2 ? `${formatNumber(Math.ceil(bytes / 1024), reader)} ${words.kilobytes}` : `${formatNumber(bytes / MB, reader, { maximumFractionDigits: 1 })} ${texts.megabytes}`);
  const taken = (kept?.length ?? 0) + uploads.filter(one => one.state !== 'refused').length;
  const isFull = maxFiles !== undefined && taken >= maxFiles;

  /* A row that goes takes the focus along. It moves to the row in its place, or to the way of adding a file. */
  const wanted = useRef<number | null>(null);
  useEffect(() => {
    if (wanted.current === null || asked) return;
    const rows = [...(root.current?.querySelectorAll<HTMLElement>('.lz-files > li') ?? [])];
    const row = rows[Math.min(wanted.current, rows.length - 1)];
    wanted.current = null;
    (row?.querySelector<HTMLElement>('button') ?? root.current?.querySelector<HTMLElement>('input[type="file"]:not(:disabled)') ?? root.current)?.focus();
  });

  const choose = (files: readonly File[]) => {
    let room = maxFiles === undefined ? Number.POSITIVE_INFINITY : maxFiles - taken;
    add(files.map(file => {
      const error = !isAccepted(file, accept) ? texts.wrongType : !file.size ? words.isEmpty : maxSize !== undefined && file.size > maxSize ? texts.tooBig.replace('#', sizeOf(maxSize)) : room <= 0 ? words.tooMany.replace('#', count(maxFiles ?? 0)) : null;
      if (!error) room -= 1;
      return { file, error };
    }));
  };
  const open = async (attachment: Attachment, purpose: 'view' | 'download') => {
    setProblem(null);
    try {
      const address = await storage.address(attachment, purpose);
      if (purpose === 'view') {
        setShown({ attachment, address });
        return;
      }
      const link = document.createElement('a');
      link.href = address;
      link.download = attachment.name;
      link.click();
    } catch (error) {
      const text = error instanceof Error && error.message ? error.message : words.failed;
      setProblem({ id: attachment.id, text });
      announce(`${attachment.name}: ${text}`);
    }
  };

  const dropArea = () => {
    const isFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');
    const limits = [accept?.split(',').map(kind => (kind.trim() === 'image/*' ? words.images : kind.trim().replace(/^\w+\/|^\./, '').toUpperCase())).join(', '), maxSize === undefined ? '' : words.upTo.replace('#', sizeOf(maxSize)), maxFiles === undefined ? '' : `${formatNumber(taken, reader)} / ${formatNumber(maxFiles, reader)}`];
    return (
      <div className={classes('lz-drop lz-attach-drop', isOver && 'lz-drop-over')}
        onDragOver={event => {
          if (!isFiles(event)) return;
          event.preventDefault();
          setOver(!isFull);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={event => {
          if (!isFiles(event)) return;
          event.preventDefault();
          setOver(false);
          if (!isFull) choose([...event.dataTransfer.files]);
        }}
      >
        <Icon name="file" />
        <p>{isFull ? words.most.replace('#', count(maxFiles)) : words.drop}</p>
        <label className="lz-btn lz-btn-file">
          <Icon name="upload" />
          <span>{words.choose}</span>
          <input type="file" className="lz-sr" accept={accept} multiple disabled={isFull} onChange={event => {
            choose([...(event.target.files ?? [])]);
            /* so that the same file can be chosen again */
            event.target.value = '';
          }} />
        </label>
        <span className="lz-muted">{limits.map((one, at) => (one ? <bdi key={at} className={at === 1 ? undefined : 'lz-num lz-ltr'}>{one}</bdi> : null))}</span>
      </div>
    );
  };
  const mark = (picture: string | null | undefined, type: string): ReactNode => <span className="lz-attach-mark">{picture ? <img src={picture} alt="" loading="lazy" decoding="async" /> : <Icon name={isImage(type) ? 'image' : 'file'} />}</span>;
  const keptRow = (attachment: Attachment, at: number) => {
    const { id, name, size, type, thumbnail, addedBy, addedAt } = attachment;
    const facts = [<bdi key="size" className="lz-num">{sizeOf(size)}</bdi>, addedBy ? <bdi key="by">{addedBy}</bdi> : null, addedAt ? <bdi key="at" className="lz-num">{formatDate(addedAt, reader)}</bdi> : null].filter(Boolean);
    return (
      <li key={id}>
        {mark(thumbnail, type)}
        {isImage(type) || isPdf(type) ? <Button variant="quiet" size="sm" className="lz-attach-name" aria-label={words.view.replace('#', name)} onClick={() => open(attachment, 'view')}><bdi className="lz-clip">{name}</bdi></Button> : <bdi className="lz-clip">{name}</bdi>}
        <span className="lz-file-tools">
          {may(attachment, 'download') ? <IconButton icon="download" label={words.download.replace('#', name)} onClick={() => open(attachment, 'download')} /> : null}
          {storage.remove && may(attachment, 'remove') ? <IconButton icon="trash" label={words.remove.replace('#', name)} onClick={() => {
            wanted.current = null;
            setAsked({ ...attachment });
            place.current = at;
          }} /> : null}
        </span>
        {problem?.id === id ? <span className="lz-field-error"><Icon name="stop" /><span>{problem.text}</span></span> : <span className="lz-field-hint lz-attach-facts">{facts}</span>}
      </li>
    );
  };
  /* Where the row stood that is about to go. */
  const place = useRef(0);
  const uploadRow = ({ id, file, state, progress, preview, error }: Upload, at: number) => (
    <li key={`upload-${id}`}>
      {mark(preview, file.type)}
      <bdi className="lz-clip">{file.name}</bdi>
      <span className="lz-file-tools">
        {state === 'failed' ? <IconButton icon="refresh" label={texts.uploadAgain.replace('#', file.name)} onClick={() => again(id)} /> : null}
        <IconButton icon="x" label={(error ? texts.removeItem : texts.stopUpload).replace('#', file.name)} onClick={() => {
          wanted.current = (kept?.length ?? 0) + at;
          drop(id);
        }} />
      </span>
      {error ? <span className="lz-field-error"><Icon name="stop" /><span>{error}</span></span> : (
        <>
          <div className="lz-bar" aria-hidden="true" style={{ '--lz-value': `${progress * 100}%` }} />
          <progress className="lz-sr" aria-label={file.name} max={100} value={Math.round(progress * 100)} aria-valuetext={state === 'waiting' ? words.waiting : formatPercent(progress, reader)} />
        </>
      )}
    </li>
  );
  const list = () => {
    if (loadError !== null) return <Callout tone="danger" title={words.notLoaded} announce actions={<Button size="sm" icon="refresh" onClick={reload}>{texts.tryAgain}</Button>}>{loadError === texts.uploadFailed ? words.notLoadedText : loadError}</Callout>;
    if (!kept) return <><output className="lz-sr">{words.loading}</output><Skeleton count={3} /></>;
    if (kept.length || uploads.length) return <ul className="lz-files" aria-label={label}>{kept.map(keptRow)}{uploads.map(uploadRow)}</ul>;
    return <EmptyState kind="noData" level={3} title={words.none} text={words.noneText} />;
  };
  const viewed = shown?.attachment;
  return (
    <section ref={root} className="lz-attach" aria-label={label} aria-busy={(!kept && loadError === null) || undefined} tabIndex={-1}>
      {canAdd ? dropArea() : null}
      {list()}
      <ImageViewer title={viewed?.name ?? ''} open={viewed && isImage(viewed.type) ? viewed.id : null} onOpen={() => setShown(null)} images={shown ? [{ id: shown.attachment.id, src: shown.address, text: shown.attachment.name }] : []} />
      <Dialog open={viewed !== undefined && isPdf(viewed.type)} size="lg" title={viewed?.name ?? ''} onClose={() => setShown(null)}>
        <object className="lz-attach-pdf" type="application/pdf" data={shown?.address} aria-label={viewed?.name}>
          <p>{words.noPdf}</p>
          <a className="lz-btn" href={shown?.address} target="_blank" rel="noreferrer"><Icon name="out" />{words.openPdf}</a>
        </object>
      </Dialog>
      <ConfirmDialog open={asked !== null} danger title={words.removeOne} confirmText={words.removeIt} onCancel={() => setAsked(null)}
        onConfirm={async () => {
          if (!asked) return;
          await remove(asked);
          wanted.current = place.current;
          setAsked(null);
          announce(words.removed.replace('#', asked.name));
        }}
      >{words.removeText.replace('#', asked?.name ?? '')}</ConfirmDialog>
    </section>
  );
}
