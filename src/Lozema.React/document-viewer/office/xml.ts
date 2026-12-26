import type { Parts } from './zip';

/* The prefixes of a document are its own choice, so only the names behind them count. */
export const children = (of: Element | null | undefined, name?: string): Element[] => (of ? [...of.children].filter(one => name === undefined || one.localName === name) : []);
export const child = (of: Element | null | undefined, ...names: readonly string[]): Element | undefined => names.reduce<Element | undefined>((from, name) => children(from, name)[0], of ?? undefined);
export const all = (of: Element | null | undefined, name: string): Element[] => (of ? [...of.getElementsByTagNameNS('*', name)] : []);
export const attribute = (of: Element | null | undefined, name: string): string | undefined => (of ? [...of.attributes].find(one => one.localName === name)?.value : undefined);
/** `<w:b/>` is on, `<w:b w:val="0"/>` is off. */
export const isOn = (of: Element | undefined): boolean => of !== undefined && !['0', 'false', 'off', 'none'].includes(attribute(of, 'val') ?? '1');

export interface Relation {
  target: string;
  isOutside: boolean;
}
/** What a part names by a short id: its pictures, links and pages. */
export const relationsOf = async (parts: Parts, part: string): Promise<Map<string, Relation>> => {
  const [folder, name] = [part.slice(0, part.lastIndexOf('/') + 1), part.slice(part.lastIndexOf('/') + 1)];
  const found = children(await parts.xml(`${folder}_rels/${name}.rels`), 'Relationship');
  return new Map(found.map(one => {
    const target = one.getAttribute('Target') ?? '';
    const isOutside = one.getAttribute('TargetMode') === 'External';
    /* The address helps to walk up the folders: `../media/a.png`. */
    return [one.getAttribute('Id') ?? '', { target: isOutside ? target : decodeURIComponent(new URL(target, `http://x/${part}`).pathname.slice(1)), isOutside }];
  }));
};
/** An address that may be a link. Anything else, such as `javascript:`, is only text. */
export const safeLink = (address: string | undefined): string | undefined => (address !== undefined && /^(?:https?:\/\/|mailto:)/iu.test(address) ? address : undefined);

const PICTURES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
/** Gives pictures of the document an address in this page. Drawings such as EMF have none in a browser. */
export const pictureMaker = (parts: Parts) => {
  const urls = new Map<string, string>();
  return {
    urls,
    of: async (part: string | undefined): Promise<string | undefined> => {
      const type = PICTURES[part?.split('.').at(-1)?.toLowerCase() ?? ''];
      if (part === undefined || type === undefined || !parts.has(part)) return undefined;
      if (!urls.has(part)) urls.set(part, URL.createObjectURL(new Blob([await parts.read(part)], { type })));
      return urls.get(part);
    },
  };
};
