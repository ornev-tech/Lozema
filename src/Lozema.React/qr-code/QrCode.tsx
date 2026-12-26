/** @jsxImportSource react */
import { useMemo, useRef } from 'react';
import { Button, Callout, useReader } from '../index';
import { encode, type QrCorrection } from './encode';
import { drawing, QUIET, save, toPng, toSvg, printOne } from './output';

const words = {
  ar: { svg: 'تنزيل SVG', png: 'تنزيل PNG', print: 'طباعة الرمز', none: 'لا يوجد نص للرمز بعد', tooLong: 'النص أطول من أن يحمله رمز QR. اختصره، أو ضع رابطًا إليه.' },
  en: { svg: 'Download SVG', png: 'Download PNG', print: 'Print the code', none: 'There is no text for the code yet', tooLong: 'The text is too long for a QR code. Shorten it, or use a link to it.' },
};

export interface QrCodeProps {
  /** What a camera reads: an address, a number or any text, Arabic too. */
  value: string;
  /** What the code is for, such as "Opens order 10760". A screen reader reads this and not the value. */
  label: string;
  /** Width and height in pixels, the quiet edge included. It never gets wider than its place. */
  size?: number | undefined;
  /** How much of the code may be dirty or covered: about 7, 15, 25 or 30 percent. More makes the code denser. */
  correction?: QrCorrection | undefined;
  /** A dark color as in CSS, tokens included. Without it the code is black, in every theme. */
  foreground?: string | undefined;
  /** A light color as in CSS. Many cameras do not read a light code on a dark ground. */
  background?: string | undefined;
  /** Buttons under the code: save it as SVG or PNG, and print it alone. */
  tools?: boolean | undefined;
  /** The name of the saved file, without its ending. */
  fileName?: string | undefined;
}

/** A QR code, made in the browser: the text is sent nowhere. */
export function QrCode({ value, label, size = 192, correction = 'medium', foreground, background, tools = false, fileName = 'qr-code' }: QrCodeProps) {
  const text = words[useReader().language];
  const picture = useRef<SVGSVGElement>(null);
  const grid = useMemo(() => encode(value, correction), [value, correction]);
  if (!value) return <span className="lz-qr-none lz-muted" style={{ '--lz-width': `${size}px` }}>{text.none}</span>;
  if (!grid) return <Callout tone="danger" title={label}>{text.tooLong}</Callout>;
  const side = grid.length + QUIET * 2;
  /* A color can be a token, so the file takes what the page really shows. */
  const shown = () => {
    const [ground, code] = [...picture.current!.children].map(shape => getComputedStyle(shape).fill);
    return { grid, label, background: ground!, foreground: code! };
  };
  return (
    <span className="lz-qr">
      <svg ref={picture} role="img" aria-label={label} viewBox={`0 0 ${side} ${side}`} width={size} height={size} shapeRendering="crispEdges">
        <rect width={side} height={side} fill={background} />
        <path d={drawing(grid)} fill={foreground} />
      </svg>
      {tools ? (
        <span className="lz-qr-tools">
          <Button size="sm" icon="download" onClick={() => save(new Blob([toSvg(shown())], { type: 'image/svg+xml' }), `${fileName}.svg`)}>{text.svg}</Button>
          <Button size="sm" icon="download" onClick={async () => save(await toPng(shown()), `${fileName}.png`)}>{text.png}</Button>
          <Button size="sm" icon="file" onClick={() => printOne(toSvg(shown()), label)}>{text.print}</Button>
        </span>
      ) : null}
    </span>
  );
}
