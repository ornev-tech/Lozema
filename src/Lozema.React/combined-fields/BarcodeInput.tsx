/** @jsxImportSource react */
import { formatCount } from '@lozema/core';
import { useEffect, useRef, useState } from 'react';
import { announce, Callout, Dialog, IconButton, Spinner, TextInput, useOwnError, useReader } from '../index';
import { checkBarcode, lengths, readPicture, type BarcodeKind, type BarcodeProblem } from './barcode';
import { digitCount, useWords } from './words';

export interface BarcodeInputProps {
  value: string | null;
  /** Do not save while there is a `problem`. Whether the code belongs to a product is not checked. */
  onChange: (value: string | null, problem: BarcodeProblem | null) => void;
  /** A whole code arrived from a scanner or the camera, or by Enter. For looking the product up at once. */
  onScan?: ((value: string) => void) | undefined;
  /** What is accepted. Without it: the numbers on goods, which end with a check digit. */
  kinds?: readonly BarcodeKind[] | undefined;
  /** `false` takes the camera button away. It is also missing where the browser gives no camera, such as on a page without https. */
  camera?: boolean | undefined;
  /** Another source of the pictures than the camera at the back of the device. */
  source?: (() => Promise<MediaStream>) | undefined;
  disabled?: boolean | undefined;
}

const goods: readonly BarcodeKind[] = ['ean-13', 'ean-8', 'upc-a', 'itf-14'];
const backCamera = () => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });

/* Some browsers read more kinds by themselves. Not all of them do, so the numbers on goods are read here everywhere. */
interface NativeReader {
  detect: (picture: HTMLCanvasElement) => Promise<{ rawValue: string }[]>;
}
const nativeReader = (): NativeReader | null => {
  const Reader = (globalThis as { BarcodeDetector?: new () => NativeReader }).BarcodeDetector;
  try {
    return Reader ? new Reader() : null;
  } catch {
    return null;
  }
};

function Scanner({ source, kinds, onRead }: { source: () => Promise<MediaStream>; kinds: readonly BarcodeKind[]; onRead: (code: string) => void }) {
  const words = useWords();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'asking' | 'reading' | 'denied' | 'none'>('asking');
  /* The camera starts once, whatever the page draws again meanwhile. */
  const [start] = useState(() => source);
  const latest = useRef({ kinds, onRead });
  useEffect(() => {
    latest.current = { kinds, onRead };
  });
  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isOver = false;
    let before: string | null = null;
    const canvas = document.createElement('canvas');
    const native = nativeReader();
    const look = async () => {
      const element = video.current;
      if (isOver || !element) return;
      let found: string | null = null;
      if (element.videoWidth) {
        const scale = Math.min(1, 960 / element.videoWidth);
        canvas.width = Math.round(element.videoWidth * scale);
        canvas.height = Math.round(element.videoHeight * scale);
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(element, 0, 0, canvas.width, canvas.height);
        found = readPicture(context.getImageData(0, 0, canvas.width, canvas.height));
        /* Twelve digits are thirteen with a zero before them. */
        if (found?.length === 13 && found.startsWith('0') && latest.current.kinds.includes('upc-a')) found = found.slice(1);
        found ??= (await native?.detect(canvas).catch(() => []))?.[0]?.rawValue ?? null;
        const checked = found ? checkBarcode(found, latest.current.kinds) : null;
        found = checked?.problem === null ? checked.value : null;
      }
      if (isOver) return;
      /* One picture can be misread, two in a row hardly. */
      if (found && found === before) latest.current.onRead(found);
      else {
        before = found;
        timer = setTimeout(() => void look(), 120);
      }
    };
    void (async () => {
      try {
        stream = await start();
        if (isOver || !video.current) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        setState('reading');
        void look();
      } catch (error) {
        if (!isOver) setState((error as Error).name === 'NotAllowedError' ? 'denied' : 'none');
      }
    })();
    return () => {
      isOver = true;
      clearTimeout(timer);
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
  }, [start]);
  if (state === 'denied' || state === 'none') return <Callout tone="warning" title={state === 'denied' ? words.denied : words.noCamera}>{state === 'denied' ? words.deniedHelp : words.noCameraHelp}</Callout>;
  return (
    <div className="lz-scanner" data-state={state}>
      <output>{state === 'asking' ? <Spinner label={words.asking} /> : words.aim}</output>
      <video ref={video} muted playsInline aria-label={words.video} />
    </div>
  );
}

/** The number of a barcode: typed, from a scanner that types, or read by the camera. Its last digit is checked. */
export function BarcodeInput({ value, onChange, onScan, kinds = goods, camera = true, source, disabled }: BarcodeInputProps) {
  const reader = useReader();
  const words = useWords();
  const [draft, setDraft] = useState<{ text: string; value: string | null } | null>(null);
  const [hasLeft, setLeft] = useState(false);
  const [isScanning, setScanning] = useState(false);
  const text = draft && draft.value === value ? draft.text : value ?? '';
  const { problem } = checkBarcode(text, kinds);
  const numbers = kinds.flatMap(kind => (kind === 'any' ? [] : [lengths[kind]])).toSorted((a, b) => a - b);
  const needed = numbers.map((count, index) => (index === numbers.length - 1 ? formatCount(count, digitCount, reader) : String(count))).join(words.or);
  const error = hasLeft && problem ? words[problem].replace('#', needed) : null;
  useOwnError(error);
  const type = (next: string) => {
    const found = checkBarcode(next, kinds);
    setDraft({ text: next, value: found.value });
    if (!found.problem) setLeft(false);
    onChange(found.value, found.problem);
    return found;
  };
  const isOffered = camera && (source !== undefined || Boolean(globalThis.navigator?.mediaDevices));
  return (
    <>
      <TextInput
        dir="ltr"
        className="lz-num"
        autoComplete="off"
        spellCheck={false}
        inputMode={kinds.includes('any') ? 'text' : 'numeric'}
        disabled={disabled}
        aria-invalid={error !== null || undefined}
        value={text}
        onChange={type}
        onBlur={() => {
          setLeft(true);
          if (!problem) setDraft(null);
        }}
        onKeyDown={event => {
          /* Scanners end with Enter, which must not send the form. */
          if (event.key !== 'Enter' || !text) return;
          event.preventDefault();
          setLeft(true);
          if (problem || !value) return;
          onScan?.(value);
          /* The next scan replaces this one. */
          event.currentTarget.select();
        }}
        end={isOffered ? <IconButton icon="image" label={words.useCamera} disabled={disabled} onClick={() => setScanning(true)} /> : undefined}
      />
      <Dialog open={isScanning} size="md" title={words.cameraTitle} onClose={() => setScanning(false)}>
        <Scanner source={source ?? backCamera} kinds={kinds} onRead={code => {
          setScanning(false);
          type(code);
          announce(words.read.replace('#', code));
          onScan?.(code);
        }} />
      </Dialog>
    </>
  );
}
