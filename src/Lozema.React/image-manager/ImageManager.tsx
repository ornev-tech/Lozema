/** @jsxImportSource react */
import { arrowStep, formatCount, formatNumber, formatPercent, isRtl } from '@lozema/core';
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from 'react';
import { ImageViewer } from '../advanced-data/records/ImageViewer';
import { announce, Badge, Button, Callout, ConfirmDialog, EmptyState, Icon, IconButton, isAccepted, MenuButton, useReader, useTexts } from '../index';
import { inOrder, moved, orderSaver } from './order';
import { useImageUploads, type AddImage, type Upload } from './useImageUploads';
import { imageCount, useWords } from './words';

export interface ManagedImage {
  id: string;
  url: string;
  /** The name of the file. */
  name: string;
  /** In bytes. */
  size: number;
  width?: number | undefined;
  height?: number | undefined;
  /** What can be seen in it, for people who cannot see it. Without it the name is read out. */
  text?: string | undefined;
}
export interface ImageManagerProps {
  /** Whose images they are: "Images of the product". */
  label: string;
  /** In their order. The first one is the main image. */
  images: readonly ManagedImage[];
  /** Sends one file, as `upload` of `FileUpload` does. Give the new `images` before the promise is done. */
  onAdd?: AddImage | undefined;
  /** Saves the order: all ids. When it fails, the old order comes back. Give the new `images` before the promise is done. */
  onMove?: ((ids: string[]) => Promise<unknown>) | undefined;
  /** Deletes images for good. It was confirmed. When it fails, the question stays and shows the message of the error. */
  onRemove?: ((ids: string[]) => Promise<unknown>) | undefined;
  readOnly?: boolean | undefined;
  /** As in the `accept` of a file input. The server checks type and size again, and by the content. */
  accept?: string | undefined;
  /** In bytes. */
  maxSize?: number | undefined;
  maxImages?: number | undefined;
  /** Width through height of the places in the list, such as `4 / 3`. Images are shown whole in it and never cut. */
  aspect?: number | undefined;
}
const MB = 1_048_576;
type Part = 'view' | 'earlier' | 'later' | 'more';

/** The images of one record: add, look at, put in order and delete. Every change is saved at once, not with the form. */
export function ImageManager({ label, images, onAdd, onMove, onRemove, readOnly = false, accept = 'image/png,image/jpeg,image/webp', maxSize, maxImages, aspect }: ImageManagerProps) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [asked, setAsked] = useState<readonly string[]>([]);
  const [order, setOrder] = useState<readonly string[] | null>(null);
  const [isMoveFailed, setMoveFailed] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [broken, setBroken] = useState<readonly string[]>([]);
  const { uploads, add, remove, again } = useImageUploads(onAdd, texts.uploadFailed);

  const list = inOrder(images, order);
  const chosen = picked.filter(id => list.some(image => image.id === id));
  const canAdd = !readOnly && onAdd !== undefined;
  const canMove = !readOnly && onMove !== undefined;
  const canRemove = !readOnly && onRemove !== undefined;
  const count = (number: number) => formatCount(number, imageCount, reader);
  const sizeOf = (bytes: number) => (bytes < MB / 2 ? `${formatNumber(Math.ceil(bytes / 1024), reader)} ${words.kilobytes}` : `${formatNumber(bytes / MB, reader, { maximumFractionDigits: 1 })} ${texts.megabytes}`);
  const taken = list.length + uploads.filter(one => one.state !== 'refused').length;
  const isFull = maxImages !== undefined && taken >= maxImages;

  /* A button that moves in the page loses the focus, and one that was deleted takes it along. */
  const wanted = useRef<{ id: string; part: Part } | 'any' | null>(null);
  useEffect(() => {
    const want = wanted.current;
    if (!want || asked.length) return;
    wanted.current = null;
    const tile = want === 'any' ? null : [...(root.current?.querySelectorAll<HTMLElement>('[data-image]') ?? [])].find(one => one.dataset['image'] === want.id);
    (tile?.querySelector<HTMLElement>(`[data-part="${want === 'any' ? '' : want.part}"]`) ?? root.current?.querySelector<HTMLElement>('[data-part="view"]') ?? root.current?.querySelector<HTMLElement>('input[type="file"]:not(:disabled)') ?? root.current)?.focus();
  });

  const latest = useRef(onMove);
  useEffect(() => {
    latest.current = onMove;
  });
  const saver = useRef<ReturnType<typeof orderSaver>>(null);
  const move = (id: string, to: number, part: Part) => {
    const now = list.map(image => image.id);
    if (!canMove || to < 0 || to >= now.length || now[to] === id) return;
    const next = moved(now, id, to);
    setMoveFailed(false);
    setOrder(next);
    wanted.current = { id, part };
    announce([to + 1, now.length].reduce((text, number) => text.replace('#', formatNumber(number, reader)), words.moved));
    saver.current ??= orderSaver(async ids => latest.current?.(ids), isSaved => {
      setOrder(null);
      setMoveFailed(!isSaved);
    });
    void saver.current(next);
  };
  const choose = (files: readonly File[]) => {
    let room = maxImages === undefined ? Number.POSITIVE_INFINITY : maxImages - taken;
    add(files.map(file => {
      const error = !isAccepted(file, accept) ? texts.wrongType : maxSize !== undefined && file.size > maxSize ? texts.tooBig.replace('#', sizeOf(maxSize)) : room <= 0 ? words.tooMany.replace('#', count(maxImages ?? 0)) : null;
      if (!error) room -= 1;
      return { file, error };
    }));
  };
  const isFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');
  const keys = (event: KeyboardEvent<HTMLElement>, id: string, at: number) => {
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!event.altKey || !step || !canMove) return;
    event.preventDefault();
    move(id, at + step, (event.target as HTMLElement).dataset['part'] as Part | undefined ?? 'view');
  };

  const tile = (image: ManagedImage, at: number) => {
    const { id, url, name, size, width, height, text } = image;
    const isBroken = broken.includes(id);
    return (
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- dragging is extra to the buttons and the keys
      <li key={id} data-image={id} draggable={canMove} className={['lz-image', dragged === id && 'lz-image-moving', over === id && dragged !== id && 'lz-image-over'].filter(Boolean).join(' ')}
        onKeyDown={event => keys(event, id, at)}
        onDragStart={event => {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', name);
          setDragged(id);
        }}
        onDragEnd={() => {
          setDragged(null);
          setOver(null);
        }}
        onDragOver={event => {
          if (!dragged) return;
          event.preventDefault();
          setOver(id);
        }}
        onDrop={event => {
          if (!dragged) return;
          event.preventDefault();
          move(dragged, at, 'view');
          setDragged(null);
          setOver(null);
        }}
      >
        <button type="button" data-part="view" className="lz-image-picture" aria-label={`${words.view.replace('#', formatNumber(at + 1, reader))}: ${text ?? name}${isBroken ? `. ${words.broken}` : ''}`} aria-keyshortcuts={canMove ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined} onClick={() => setOpen(id)}>
          {isBroken ? <span className="lz-muted">{words.broken}</span> : <img src={url} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(now => [...now, id])} />}
        </button>
        {at ? null : <span className="lz-image-main"><Badge tone="info" icon="star">{words.main}</Badge></span>}
        {canRemove ? <input type="checkbox" className="lz-check-box lz-image-pick" aria-label={words.pick.replace('#', name)} checked={chosen.includes(id)} onChange={event => setPicked(event.target.checked ? [...chosen, id] : chosen.filter(other => other !== id))} /> : null}
        <div className="lz-image-text">
          <bdi className="lz-clip">{name}</bdi>
          <span className="lz-muted"><bdi className="lz-num lz-ltr">{width && height ? `${formatNumber(width, reader, { useGrouping: false })} × ${formatNumber(height, reader, { useGrouping: false })}` : null}</bdi>{width && height ? ' · ' : null}<bdi className="lz-num">{sizeOf(size)}</bdi></span>
        </div>
        {canMove || canRemove ? (
          <div className="lz-image-tools">
            {canMove ? (
              <>
                <IconButton icon="back" label={words.earlier.replace('#', name)} data-part="earlier" aria-disabled={at === 0 || undefined} onClick={() => move(id, at - 1, 'earlier')} />
                <IconButton icon="next" label={words.later.replace('#', name)} data-part="later" aria-disabled={at === list.length - 1 || undefined} onClick={() => move(id, at + 1, 'later')} />
              </>
            ) : null}
            <span className="lz-image-more">
              <MenuButton iconOnly icon="more" variant="quiet" label={words.options.replace('#', name)} items={[
                { text: words.viewIt, icon: 'eye', onSelect: () => setOpen(id) },
                ...(canMove && at ? [{ text: words.makeMain, icon: 'star' as const, onSelect: () => move(id, 0, 'view') }] : []),
                ...(canRemove ? ['separator' as const, { text: words.remove, icon: 'trash' as const, danger: true, onSelect: () => setAsked([id]) }] : []),
              ]} />
            </span>
          </div>
        ) : null}
      </li>
    );
  };
  const waiting = ({ id, file, state, progress, preview, error }: Upload) => (
    <li key={`upload-${id}`} className="lz-image">
      <div className="lz-image-picture">{preview && !broken.includes(`upload-${id}`) ? <img src={preview} alt="" onError={() => setBroken(now => [...now, `upload-${id}`])} /> : <Icon name="file" />}</div>
      <div className="lz-image-text">
        <bdi className="lz-clip">{file.name}</bdi>
        {error ? <span className="lz-field-error"><Icon name="stop" /><span>{error}</span></span> : (
          <>
            <div className="lz-bar" aria-hidden="true" style={{ '--lz-value': `${progress * 100}%` }} />
            <progress className="lz-sr" aria-label={file.name} max={100} value={Math.round(progress * 100)} aria-valuetext={state === 'waiting' ? words.waiting : formatPercent(progress, reader)} />
            <span className="lz-muted">{state === 'waiting' ? words.waiting : <bdi className="lz-num">{formatPercent(Math.round(progress * 100) / 100, reader)}</bdi>}</span>
          </>
        )}
      </div>
      <div className="lz-image-tools">
        {state === 'failed' ? <IconButton icon="refresh" label={texts.uploadAgain.replace('#', file.name)} onClick={() => again(id)} /> : null}
        <span className="lz-image-more"><IconButton icon="x" label={(error ? texts.removeItem : texts.stopUpload).replace('#', file.name)} onClick={() => {
          wanted.current = 'any';
          remove(id);
        }} /></span>
      </div>
    </li>
  );
  const kinds = accept.split(',').map(kind => kind.trim().replace(/^(image\/|\.)/, '').replace(/^jpeg$/, 'jpg').toUpperCase()).filter(kind => kind !== '*').join(', ');
  return (
    <section ref={root} className="lz-images" style={aspect ? ({ '--lz-aspect': aspect } as CSSProperties) : undefined} aria-label={label} tabIndex={-1}>
      {canAdd ? (
        <div className={over === 'files' ? 'lz-drop lz-images-drop lz-drop-over' : 'lz-drop lz-images-drop'}
          onDragOver={event => {
            if (!isFiles(event)) return;
            event.preventDefault();
            if (!isFull) setOver('files');
          }}
          onDragLeave={() => setOver(null)}
          onDrop={event => {
            if (!isFiles(event)) return;
            event.preventDefault();
            setOver(null);
            if (!isFull) choose([...event.dataTransfer.files]);
          }}
        >
          <Icon name="image" />
          <p>{isFull ? words.most.replace('#', count(maxImages)) : words.drop}</p>
          <label className="lz-btn lz-btn-file">
            <Icon name="upload" />
            <span>{words.choose}</span>
            <input type="file" className="lz-sr" accept={accept} multiple disabled={isFull} onChange={event => {
              choose([...(event.target.files ?? [])]);
              /* so that the same file can be chosen again */
              event.target.value = '';
            }} />
          </label>
          <span className="lz-muted">{[kinds, maxSize === undefined ? '' : words.upTo.replace('#', sizeOf(maxSize)), maxImages === undefined ? '' : `${formatNumber(list.length, reader)} / ${formatNumber(maxImages, reader)}`].filter(Boolean).map((one, index) => <span key={one}>{index ? ' · ' : null}<bdi className={index === 1 && maxSize !== undefined ? undefined : 'lz-num lz-ltr'}>{one}</bdi></span>)}</span>
        </div>
      ) : null}
      {isMoveFailed ? <Callout tone="danger" title={words.notMoved} announce /> : null}
      {chosen.length ? (
        <section className="lz-images-picked" aria-label={words.picked}>
          <strong>{words.picked} <bdi className="lz-num">{formatNumber(chosen.length, reader)}</bdi></strong>
          <Button variant="danger" size="sm" icon="trash" onClick={() => setAsked(chosen)}>{words.removePicked}</Button>
          <Button variant="quiet" size="sm" onClick={() => {
            setPicked([]);
            wanted.current = 'any';
          }}>{words.unpick}</Button>
        </section>
      ) : null}
      {list.length || uploads.length ? <ul className="lz-images-grid" aria-label={label}>{list.map(tile)}{uploads.map(waiting)}</ul> : canAdd ? null : <EmptyState kind="noData" level={3} title={words.none} text={words.noneText} />}
      {canMove && list.length > 1 ? <p className="lz-field-hint lz-images-keys">{words.keys}</p> : null}
      <ImageViewer title={label} open={open} onOpen={setOpen} images={list.map(({ id, url, name, text }) => ({ id, src: url, text: text ?? name }))} />
      <ConfirmDialog open={asked.length > 0} danger title={asked.length > 1 ? words.removeMany.replace('#', count(asked.length)) : words.removeOne} confirmText={words.remove} onCancel={() => setAsked([])}
        onConfirm={async () => {
          await onRemove?.([...asked]);
          setPicked(chosen.filter(id => !asked.includes(id)));
          wanted.current = 'any';
          setAsked([]);
          announce(words.removed);
        }}
      >{words.removeText}</ConfirmDialog>
    </section>
  );
}
