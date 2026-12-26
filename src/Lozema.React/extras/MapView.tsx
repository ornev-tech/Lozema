/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Button, IconButton, useReader } from '../index';
import { fit, project, stepsOf, tilesOf, unproject, type LngLat, type View } from './geography';
import { useWords } from './words';

/** Where the background comes from: any service or folder of square map tiles. */
export interface MapProvider {
  /** The address of a tile, for the level `z` and its place `x`, `y`. */
  url: (z: number, x: number, y: number) => string;
  /** Who made the map. Most licenses ask for it, so it is always shown. */
  attribution: ReactNode;
  minZoom?: number | undefined;
  maxZoom?: number | undefined;
}
export interface MapRegion {
  id: string;
  name: string;
  /** Decides the depth of the color. `null` is a missing value; it is not zero. */
  value: number | null;
  /** The outlines, each a list of `[longitude, latitude]`. A country with islands has several. */
  outline: readonly (readonly LngLat[])[];
}
export interface MapPlace {
  id: string;
  name: string;
  /** `[longitude, latitude]` in degrees. */
  at: LngLat;
  value?: number | null | undefined;
}
export interface MapViewProps {
  title: string;
  /** What a person would say about the map in one sentence. It is read out. */
  summary: string;
  regions?: readonly MapRegion[] | undefined;
  places?: readonly MapPlace[] | undefined;
  /** Without one, only the regions and places are drawn and nothing is loaded from anywhere. */
  provider?: MapProvider | undefined;
  /** The id of the chosen region or place. */
  selected?: string | null | undefined;
  onSelect?: ((id: string) => void) | undefined;
  format?: ((value: number) => string) | undefined;
  height?: number | undefined;
}
const CLOSEST = 18;
const none: readonly never[] = [];

/** Regions colored by their value, and places, on any background. The same data stands in a table below. */
export function MapView({ title, summary, regions = none, places = none, provider, selected, onSelect, format, height = 360 }: MapViewProps) {
  const reader = useReader();
  const words = useWords();
  const box = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(600);
  /* Null shows everything, whatever the width is. */
  const [moved, setMoved] = useState<View | null>(null);
  const [isBroken, setBroken] = useState(false);
  const [inside, setInside] = useState<string | null>(null);
  const grip = useRef<{ id: number; x: number; y: number; view: View } | null>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const measure = () => setWidth(Math.max(200, element.clientWidth));
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  const [least, most] = [provider?.minZoom ?? 0, provider?.maxZoom ?? CLOSEST];
  const all = useMemo(() => [...regions.flatMap(region => region.outline.flat()), ...places.map(place => place.at)], [regions, places]);
  if (!all.length) return <p className="lz-muted">{words.noMap}</p>;
  /* One place alone would be shown from so near that nothing is around it. */
  const whole = fit(all, width, height, Math.min(most, regions.length || places.length > 1 ? most : 11));
  const view = moved ?? whole;
  const middle = project(view.center, view.zoom);
  const onScreen = (place: LngLat) => {
    const [x, y] = project(place, view.zoom);
    return [x - middle[0] + width / 2, y - middle[1] + height / 2] as const;
  };
  const shift = (from: View, x: number, y: number) => {
    const [left, top] = project(from.center, from.zoom);
    setMoved({ ...from, center: unproject([left + x, top + y], from.zoom) });
  };
  const zoom = (by: 1 | -1) => setMoved({ ...view, zoom: Math.max(least, Math.min(most, view.zoom + by)) });
  const down = (event: PointerEvent<HTMLElement>) => {
    if (event.button === 0 && event.isPrimary) grip.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view };
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const held = grip.current;
    if (held?.id !== event.pointerId) return;
    const [x, y] = [held.x - event.clientX, held.y - event.clientY];
    /* A hand is never still: a few pixels are a press, not a move. */
    if (!event.currentTarget.hasPointerCapture(event.pointerId) && Math.hypot(x, y) < 4) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    shift(held.view, x, y);
  };
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const way = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[event.key];
    if (way) shift(view, way[0]!, way[1]!);
    else if (event.key === '+' || event.key === '=') zoom(1);
    else if (event.key === '-') zoom(-1);
    else if (event.key === 'Home') setMoved(null);
    else return;
    event.preventDefault();
  };

  const known = regions.flatMap(region => region.value ?? []);
  const { steps, stepOf, first } = stepsOf(known);
  const said = (value: number | null | undefined) => (value === null || value === undefined ? words.missing : format ? format(value) : formatNumber(value, reader));
  const short = (value: number) => formatNumber(value, reader, { notation: 'compact', maximumFractionDigits: 1 });
  const rows = [...regions, ...places];
  const hasValues = rows.some(row => row.value !== undefined);
  const shown = rows.find(row => row.id === (inside ?? selected));
  /* The table brings what is chosen there into view, so nobody has to drag. */
  const chooseInTable = (row: MapRegion | MapPlace) => {
    const { center } = fit('at' in row ? [row.at] : row.outline.flat(), width, height, most);
    if (moved) setMoved({ ...view, center });
    onSelect?.(row.id);
  };
  const { size, tiles } = provider ? tilesOf(view, width, height, [least, most]) : { size: 0, tiles: [] };
  const hover = (id: string) => ({ onPointerEnter: () => setInside(id), onPointerLeave: () => setInside(null), onClick: () => onSelect?.(id) });
  return (
    <figure className="lz-map">
      <div className="lz-map-box" style={{ '--lz-height': `${height}px` }}>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- the arrow keys move the map */}
        <section ref={box} className={moved ? 'lz-map-plot lz-map-moved' : 'lz-map-plot'} tabIndex={0} aria-label={`${title}. ${words.keys}`} dir="ltr" onKeyDown={keys} onPointerDown={down} onPointerMove={move} onPointerUp={() => { grip.current = null; }} onPointerCancel={() => { grip.current = null; }}>
          {tiles.map(tile => <img key={tile.key} src={provider!.url(tile.z, tile.x, tile.y)} alt="" draggable={false} width={size} height={size} style={{ '--lz-x': `${tile.left}px`, '--lz-y': `${tile.top}px` }} onError={() => setBroken(true)} />)}
          <svg width={width} height={height} role="img" aria-label={`${title}. ${summary}`} className={onSelect ? 'lz-map-opens' : undefined}>
            {regions.map(({ id, value, outline }) => (
              <path key={id} {...hover(id)} data-step={value === null ? undefined : first + stepOf(value)} className={id === selected ? 'lz-map-region lz-map-chosen' : 'lz-map-region'} d={outline.map(ring => `M${ring.map(place => onScreen(place).map(at => at.toFixed(1)).join(' ')).join('L')}Z`).join('')} />
            ))}
            {places.map(({ id, at }) => {
              const [x, y] = onScreen(at);
              return (
                <g key={id} {...hover(id)} transform={`translate(${x} ${y})`} className={id === selected ? 'lz-map-place lz-map-chosen' : 'lz-map-place'}>
                  <circle r="12" className="lz-map-touch" />
                  <path d="M0 0C-9-10-9-13-9-15a9 9 0 0 1 18 0C9-13 9-10 0 0Z" />
                  <circle cy="-15" r="3" />
                </g>
              );
            })}
          </svg>
        </section>
        <div className="lz-map-tools">
          <Button variant="quiet" aria-label={words.zoomIn} title={words.zoomIn} disabled={view.zoom >= most} onClick={() => zoom(1)}>+</Button>
          <Button variant="quiet" aria-label={words.zoomOut} title={words.zoomOut} disabled={view.zoom <= least} onClick={() => zoom(-1)}>−</Button>
          <IconButton icon="refresh" label={words.whole} disabled={!moved} onClick={() => setMoved(null)} />
        </div>
        {provider ? <small className="lz-map-source">{isBroken ? <>{words.noTiles}. </> : null}{provider.attribution}</small> : null}
      </div>
      <div className="lz-map-foot">
        <output>{shown ? <><strong><bdi>{shown.name}</bdi></strong>{shown.value === undefined ? null : <> <bdi className="lz-num">{said(shown.value)}</bdi></>}</> : null}</output>
        {known.length ? (
          <ul>
            {steps.map(([from, to], at) => <li key={from}><span data-step={first + at} /><bdi className="lz-num">{from === to ? said(from) : words.from.replace('#', short(from)).replace('%', short(to))}</bdi></li>)}
            {known.length < regions.length ? <li><span className="lz-map-unknown" />{words.missing}</li> : null}
          </ul>
        ) : null}
      </div>
      <details>
        <summary>{words.table}</summary>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
        <section tabIndex={0} aria-label={title} className="lz-map-table">
          <table>
            <thead><tr><th scope="col">{words.name}</th>{hasValues ? <th scope="col">{words.value}</th> : null}</tr></thead>
            <tbody>{rows.map(row => <tr key={row.id}><th scope="row">{onSelect ? <button type="button" aria-pressed={row.id === selected} onClick={() => chooseInTable(row)}><bdi>{row.name}</bdi></button> : <bdi>{row.name}</bdi>}</th>{hasValues ? <td><bdi className="lz-num">{said(row.value)}</bdi></td> : null}</tr>)}</tbody>
          </table>
        </section>
      </details>
    </figure>
  );
}
