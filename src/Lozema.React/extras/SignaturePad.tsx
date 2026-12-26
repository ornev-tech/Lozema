/** @jsxImportSource react */
import { useRef, useState, type PointerEvent } from 'react';
import { IconButton, SegmentedControl, TextInput, useFieldLink } from '../index';
import { lineThrough, type Signature } from './signature';
import { useWords } from './words';

export interface SignaturePadProps {
  value: Signature | null;
  /** After each line, and with null when nothing is left. */
  onChange: (value: Signature | null) => void;
  /** The height of the area in pixels. */
  height?: number | undefined;
  disabled?: boolean | undefined;
  /** Shows the signature without a way to change it. */
  readOnly?: boolean | undefined;
}

/** Takes a signature that is drawn, or typed by those who cannot draw. It does not prove who signed. Put it in a `Field` with `group`. */
export function SignaturePad({ value, onChange, height = 160, disabled = false, readOnly = false }: SignaturePadProps) {
  const words = useWords();
  const { aria, field } = useFieldLink();
  const [way, setWay] = useState<Signature['kind']>(value?.kind ?? 'drawn');
  const [points, setPoints] = useState<readonly (readonly [number, number])[]>([]);
  const pen = useRef<number | null>(null);
  const isFixed = disabled || readOnly;
  const kind = isFixed && value ? value.kind : way;
  const drawn = value?.kind === 'drawn' ? value : null;

  const pointOf = (event: PointerEvent<SVGSVGElement>): readonly [number, number] => {
    const box = event.currentTarget.getBoundingClientRect();
    /* After the box changed its size the lines are drawn larger or smaller, in the middle, and so is the pen. */
    if (!drawn) return [event.clientX - box.left, event.clientY - box.top];
    const scale = Math.min(box.width / drawn.width, box.height / drawn.height);
    return [(event.clientX - box.left - (box.width - drawn.width * scale) / 2) / scale, (event.clientY - box.top - (box.height - drawn.height * scale) / 2) / scale];
  };
  const down = (event: PointerEvent<SVGSVGElement>) => {
    if (isFixed || pen.current !== null || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pen.current = event.pointerId;
    setPoints([pointOf(event)]);
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (pen.current === event.pointerId) setPoints([...points, pointOf(event)]);
  };
  const up = (event: PointerEvent<SVGSVGElement>) => {
    if (pen.current !== event.pointerId) return;
    pen.current = null;
    const { width, height: tall } = drawn ?? event.currentTarget.getBoundingClientRect();
    if (points.length) onChange({ kind: 'drawn', lines: [...(drawn?.lines ?? []), lineThrough(points)], width, height: tall });
    setPoints([]);
  };
  const stop = () => {
    pen.current = null;
    setPoints([]);
  };
  const keep = (lines: readonly string[]) => onChange(drawn && lines.length ? { ...drawn, lines } : null);

  const isEmpty = !drawn && !points.length;
  return (
    <div className="lz-sign">
      {isFixed ? null : (
        <SegmentedControl label={words.way} value={way} onChange={next => {
          setWay(next);
          if (value && value.kind !== next) onChange(null);
        }} items={[{ value: 'drawn', text: words.draw }, { value: 'typed', text: words.type }]} />
      )}
      {kind === 'typed' ? (
        <TextInput {...aria} aria-label={words.typed} autoComplete="name" className="lz-sign-name" value={value?.kind === 'typed' ? value.name : ''} disabled={disabled} readOnly={readOnly} onChange={name => onChange(name.trim() ? { kind: 'typed', name } : null)} />
      ) : (
        <div className={isFixed ? 'lz-sign-pad lz-sign-fixed' : 'lz-sign-pad'} style={{ '--lz-height': `${height}px` }}>
          <svg role="img" aria-label={`${words.pad}: ${drawn ? words.signed : words.empty}`} aria-describedby={field?.describedBy} viewBox={drawn ? `0 0 ${drawn.width} ${drawn.height}` : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop}>
            {drawn?.lines.map((line, at) => <path key={at} d={line} />)}
            {points.length ? <path d={lineThrough(points)} /> : null}
          </svg>
          {isEmpty ? <span className="lz-muted" aria-hidden="true">{isFixed ? words.empty : words.drawHint}</span> : null}
          {drawn && !isFixed ? (
            <span className="lz-sign-tools">
              <IconButton icon="history" label={words.undo} onClick={() => keep(drawn.lines.slice(0, -1))} />
              <IconButton icon="x" label={words.clear} onClick={() => keep([])} />
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
