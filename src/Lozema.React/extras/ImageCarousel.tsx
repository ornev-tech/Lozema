/** @jsxImportSource react */
import { arrowStep, formatNumber, isRtl } from '@lozema/core';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Icon, IconButton, useReader } from '../index';
import { useWords } from './words';

export interface CarouselImage {
  id: string;
  src: string;
  /** What can be seen in it, for people who do not see it. */
  text: string;
  /** A line under the image. */
  caption?: string | undefined;
}
export interface ImageCarouselProps {
  /** What the images belong to: "Office chair". */
  label: string;
  images: readonly CarouselImage[];
  /** Another image is in view now. */
  onChange?: ((id: string) => void) | undefined;
  /** A press on the image, such as to open it in `ImageViewer`. */
  onOpen?: ((id: string) => void) | undefined;
  /** Small copies of all images under the large one. */
  thumbnails?: boolean | undefined;
}

function Picture({ image, isFirst }: { image: CarouselImage; isFirst: boolean }) {
  const words = useWords();
  const [isBroken, setBroken] = useState(false);
  return isBroken ? <span className="lz-carousel-broken lz-muted"><Icon name="image" />{words.broken}: {image.text}</span> : <img src={image.src} alt={image.text} loading={isFirst ? undefined : 'lazy'} draggable={false} onError={() => setBroken(true)} />;
}

/** Images one after another. They move only when the person moves them. */
export function ImageCarousel({ label, images, onChange, onOpen, thumbnails = false }: ImageCarouselProps) {
  const words = useWords();
  const reader = useReader();
  const track = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState(0);
  const at = Math.min(seen, images.length - 1);
  if (!images.length) return <p className="lz-muted">{words.noImages}</p>;

  const see = (place: number) => {
    const image = images[place];
    if (!image || place === at) return;
    setSeen(place);
    onChange?.(image.id);
  };
  /* Measured on the screen, so it is right in both directions. */
  const distance = (place: number) => {
    const [slide, box] = [track.current?.children[place], track.current];
    return slide && box ? slide.getBoundingClientRect().left - box.getBoundingClientRect().left : 0;
  };
  const go = (place: number) => {
    if (!images[place]) return;
    /* Not scrollBy, which may stop at an image on the way. */
    track.current?.scrollTo({ left: track.current.scrollLeft + distance(place), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    see(place);
  };
  const settle = () => see(images.reduce((best, _, place) => (Math.abs(distance(place)) < Math.abs(distance(best)) ? place : best), 0));
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!step || event.key === 'ArrowUp' || event.key === 'ArrowDown') return;
    event.preventDefault();
    go(at + step);
  };
  const place = words.place.replace('#', formatNumber(at + 1, reader)).replace('%', formatNumber(images.length, reader));
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrow keys do what the buttons inside do
    <section className="lz-carousel" aria-label={label} onKeyDown={onKeyDown}>
      <div className="lz-carousel-view">
        <ul ref={track} className="lz-carousel-track" onScrollEnd={settle}>
          {images.map((image, index) => (
            <li key={image.id} inert={index !== at}>
              <figure>
                {onOpen ? <button type="button" onClick={() => onOpen(image.id)}><span className="lz-sr">{words.open}: </span><Picture image={image} isFirst={index === 0} /></button> : <Picture image={image} isFirst={index === 0} />}
                {image.caption ? <figcaption><bdi>{image.caption}</bdi></figcaption> : null}
              </figure>
            </li>
          ))}
        </ul>
      </div>
      <div className="lz-carousel-bar">
        <IconButton icon="back" label={words.previous} disabled={at === 0} onClick={() => go(at - 1)} />
        <output><bdi className="lz-num">{place}</bdi></output>
        <IconButton icon="next" label={words.next} disabled={at === images.length - 1} onClick={() => go(at + 1)} />
      </div>
      {thumbnails ? (
        <ul className="lz-carousel-thumbs">
          {images.map((image, index) => <li key={image.id}><button type="button" aria-label={image.text} aria-current={index === at || undefined} onClick={() => go(index)}><img src={image.src} alt="" loading="lazy" /></button></li>)}
        </ul>
      ) : null}
    </section>
  );
}
