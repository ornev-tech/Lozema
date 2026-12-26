/** What a document is made of: named parts in one packed file. */
export interface Parts {
  has: (name: string) => boolean;
  read: (name: string) => Promise<Uint8Array<ArrayBuffer>>;
  /** Null for a part that is not there. */
  xml: (name: string) => Promise<Element | null>;
}
/** The file is broken, protected by a password, or larger inside than a viewer should open. */
export class UnreadableDocument extends Error {}

const MAX_PARTS = 5000;
/* A small file can unpack to one that fills the memory, so what comes out is counted, and never what the file says about itself. */
const MAX_BYTES = 80 * 1024 * 1024;

export const openZip = (file: ArrayBuffer): Parts => {
  const view = new DataView(file);
  const bytes = new Uint8Array(file);
  const broken = (): never => {
    throw new UnreadableDocument();
  };
  /* The list of the parts stands at the end, before a comment of at most 64 KB. */
  let end = file.byteLength - 22;
  const last = Math.max(0, end - 0xffff);
  while (end >= last && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < last || end < 0) broken();
  const count = view.getUint16(end + 10, true);
  if (count > MAX_PARTS) broken();
  const places = new Map<string, { method: number; packed: number; at: number }>();
  let at = view.getUint32(end + 16, true);
  for (let number = 0; number < count; number++) {
    if (at + 46 > file.byteLength || view.getUint32(at, true) !== 0x02014b50) broken();
    const [name, extra, comment] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true)];
    /* The first bit says that a password is needed. */
    if (view.getUint16(at + 8, true) & 1) broken();
    places.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name)), { method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), at: view.getUint32(at + 42, true) });
    at += 46 + name + extra + comment;
  }

  let total = 0;
  const read = async (name: string) => {
    const place = places.get(name);
    if (!place || place.at + 30 > file.byteLength || view.getUint32(place.at, true) !== 0x04034b50) return broken();
    const start = place.at + 30 + view.getUint16(place.at + 26, true) + view.getUint16(place.at + 28, true);
    const packed = bytes.slice(start, start + place.packed);
    if (place.method === 0) return packed;
    if (place.method !== 8) return broken();
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    try {
      for (;;) {
        // oxlint-disable-next-line no-await-in-loop -- one piece comes after the other
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        total += value.length;
        if (total > MAX_BYTES) {
          void reader.cancel();
          return broken();
        }
        chunks.push(value);
      }
    } catch {
      return broken();
    }
    const whole = new Uint8Array(size);
    let to = 0;
    for (const chunk of chunks) {
      whole.set(chunk, to);
      to += chunk.length;
    }
    return whole;
  };
  return {
    has: name => places.has(name),
    read,
    xml: async name => {
      if (!places.has(name)) return null;
      const text = new TextDecoder().decode(await read(name));
      /* Office never writes one, and with it a few lines can grow to gigabytes. */
      if (text.includes('<!DOCTYPE')) return broken();
      const { documentElement } = new DOMParser().parseFromString(text, 'application/xml');
      return documentElement.getElementsByTagName('parsererror').length || documentElement.localName === 'parsererror' ? broken() : documentElement;
    },
  };
};
