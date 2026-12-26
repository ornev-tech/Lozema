/** @jsxImportSource react */
import { arrowStep, formatNumber, isRtl } from '@lozema/core';
import { useState, type KeyboardEvent } from 'react';
import { Button, Dialog, EmptyState, IconButton, useReader } from '../../index';
import { useWords } from './words';

export interface ViewedImage {
  id: string;
  src: string;
  /** What can be seen in it. It is shown under the image and read out. */
  text: string;
  /** The address of the original file. Without it, the image itself is downloaded. */
  file?: string | undefined;
}
export interface ImageViewerProps {
  /** What the images belong to: "Office chair". */
  title: string;
  images: readonly ViewedImage[];
  /** The id of the image that is open, or null. */
  open: string | null;
  /** The person goes to another image, or closes the viewer with null. */
  onOpen: (id: string | null) => void;
}
const ZOOMS = [100, 150, 200, 300, 400];

/** Images large, one at a time. */
export function ImageViewer({ title, images, open, onOpen }: ImageViewerProps) {
  const at = images.findIndex(image => image.id === open);
  const image = images[at];
  return (
    <Dialog open={image !== undefined} size="lg" title={title} onClose={() => onOpen(null)}>
      {image ? <Shown image={image} at={at} images={images} onOpen={onOpen} /> : null}
    </Dialog>
  );
}

function Shown({ image, at, images, onOpen }: { image: ViewedImage; at: number; images: readonly ViewedImage[]; onOpen: (id: string) => void }) {
  const words = useWords();
  const reader = useReader();
  const [zoom, setZoom] = useState(0);
  const [isBroken, setBroken] = useState(false);
  const [seen, setSeen] = useState(image.id);
  /* Not a new part for each image: the focus would be lost, and the keys with it. */
  if (seen !== image.id) {
    setSeen(image.id);
    setZoom(0);
    setBroken(false);
  }
  const go = (by: number) => {
    const next = images[at + by];
    if (next) onOpen(next.id);
  };
  const larger = (by: 1 | -1) => setZoom(Math.max(0, Math.min(ZOOMS.length - 1, zoom + by)));
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    /* In a larger image the arrow keys move over it. */
    if (step && !zoom) go(step);
    else if (event.key === '+' || event.key === '=') larger(1);
    else if (event.key === '-') larger(-1);
    else return;
    event.preventDefault();
  };
  const place = [at + 1, images.length].reduce((text, number) => text.replace('#', formatNumber(number, reader)), words.place);
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys are extra to the buttons below
    <div className="lz-viewer" onKeyDown={keys}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a large image is moved with the arrow keys */}
      <section className="lz-viewer-place" tabIndex={0} data-first="" aria-label={place}>
        {isBroken ? <EmptyState kind="noData" level={3} title={words.noImage} text={image.text} /> : <img key={image.id} src={image.src} alt={image.text} className={zoom ? 'lz-viewer-large' : undefined} style={{ '--lz-width': `${ZOOMS[zoom]}%` }} onError={() => setBroken(true)} />}
      </section>
      <p dir="auto">{image.text}</p>
      <div className="lz-viewer-tools">
        <IconButton icon="back" label={words.previous} aria-disabled={at === 0 || undefined} onClick={() => go(-1)} />
        <output><bdi className="lz-num">{place}</bdi></output>
        <IconButton icon="next" label={words.next} aria-disabled={at === images.length - 1 || undefined} onClick={() => go(1)} />
        <Button variant="quiet" className="lz-btn-icon" aria-label={words.larger} aria-disabled={zoom === ZOOMS.length - 1 || isBroken || undefined} onClick={() => larger(1)}>+</Button>
        <Button variant="quiet" className="lz-btn-icon" aria-label={words.smaller} aria-disabled={zoom === 0 || undefined} onClick={() => larger(-1)}>−</Button>
        <bdi className="lz-num" aria-live="polite">{`${formatNumber(ZOOMS[zoom] ?? 100, reader)}%`}</bdi>
        <a className="lz-btn" href={image.file ?? image.src} download="">{words.download}</a>
      </div>
    </div>
  );
}
