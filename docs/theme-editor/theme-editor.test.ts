import { describe, expect, test } from 'vitest';
import { contrastOf, hexOf, isOfBrand, lchOf, readable, rgbFromLch, rgbOf, turned } from './color';
import { act, currentOf, freeName, freshDraft, type Desk } from './drafts';
import { sizeOf, sizes, sizeValue, variantsOf } from './sizes';

const value = (name: string, text: string) => sizeValue(sizeOf.get(name)!, text);

describe('values', () => {
  test('a value is brought into one form', () => {
    expect([value('body-size', ' 14 '), value('body-size', '0.8750rem'), value('body-line', '1.50'), value('motion-base', '.2s'), value('letter-spacing', '0'), value('font', "Cairo , 'Noto Sans Arabic',sans-serif"), value('shadow', '0 1px 2px  rgb(16 24 40/.06),0 2px 8px -2px rgb(16 24 40/.06)'), value('motion-ease-out', 'cubic-bezier(.2, 0, 0, 1)')])
      .toEqual(['14px', '0.875rem', '1.5', '200ms', '0em', 'Cairo,"Noto Sans Arabic",sans-serif', '0 1px 2px rgb(16 24 40/.06), 0 2px 8px -2px rgb(16 24 40/.06)', 'cubic-bezier(0.2,0,0,1)']);
  });
  test('nothing passes that could end the rule, load an address or point at another token', () => {
    const bad = ['', '1px;color:red', '1px}body{display:none', 'url(https://example.com/a)', 'var(--lozema-space-1)', 'calc(1px + 1px)', 'expression(1)', '1px/*', 'inherit', '\\31 px', '1px\n}', '"a";}', 'a"b', '@import "x"', '</style><script>'];
    for (const size of sizes) for (const text of bad) expect([size.name, text, sizeValue(size, text)]).toEqual([size.name, text, null]);
  });
  test('the limits of a value hold in every unit', () => {
    expect([value('body-size', '9px'), value('body-size', '0.5rem'), value('body-size', '4rem'), value('border-width', '5px'), value('row-compact', '1rem'), value('body-line', '3'), value('motion-base', '6s'), value('page-title-weight', '650'), value('focus-width', '0')]).toEqual([null, null, null, null, null, null, null, null, null]);
  });
  test('each token stands in the list once, with words in both languages', () => {
    expect(new Set(sizes.map(size => size.name)).size).toBe(sizes.length);
    expect(sizes.filter(size => !size.words[0] || !size.words[1] || (size.kind === 'length' && (size.least === undefined || size.most === undefined)))).toEqual([]);
    expect(variantsOf(sizeOf.get('control-height')!)).toEqual(['regular', 'compact', 'touch']);
  });
});

describe('colors', () => {
  test('a color comes back from its lightness, strength and hue', () => {
    for (const hex of ['#138296', '#e52405', '#ffffff', '#000000', '#7a3db8', '#f2f7f8']) expect(hexOf(rgbFromLch(lchOf(rgbOf(hex))))).toBe(hex);
  });
  test('the easier color has the same hue and reaches every partner', () => {
    const partners = [{ color: rgbOf('#ffffff'), least: 4.5 }, { color: rgbOf('#e3f3f5'), least: 4.5 }];
    const found = readable(rgbOf('#5cc3d4'), partners)!;
    for (const { color, least } of partners) expect(contrastOf(found, color)).toBeGreaterThanOrEqual(least);
    expect(Math.abs(lchOf(found).h - lchOf(rgbOf('#5cc3d4')).h)).toBeLessThan(4);
    /* Nothing is easy to read on black and on white at once with 7. */
    expect(readable(rgbOf('#808080'), [{ color: [0, 0, 0], least: 7 }, { color: [255, 255, 255], least: 7 }])).toBeNull();
  });
  test('a shade keeps its lightness when the brand changes, and grays are left alone', () => {
    const [teal, purple, pale] = ['#138296', '#7a3db8', '#d8eef1'].map(rgbOf) as [ReturnType<typeof rgbOf>, ReturnType<typeof rgbOf>, ReturnType<typeof rgbOf>];
    expect(Math.abs(lchOf(turned(pale, teal, purple)).l - lchOf(pale).l)).toBeLessThan(0.01);
    expect([isOfBrand(pale, teal), isOfBrand(rgbOf('#b3311f'), teal), isOfBrand(rgbOf('#f5f5f5'), teal)]).toEqual([true, false, false]);
  });
});

describe('drafts', () => {
  const first = freshDraft('One', 'a');
  const start: Desk = { drafts: [first], current: 'a', steps: {}, last: null };
  const paint = (desk: Desk, color: string, at: number) => act(desk, { do: 'change', to: { ...currentOf(desk), changes: { accent: color } }, what: 'value accent', at });

  test('each step goes back and forward, and a color that is pulled through the palette is one step', () => {
    let desk = paint(paint(paint(start, '#111111', 1000), '#222222', 1100), '#333333', 1200);
    desk = paint(desk, '#444444', 5000);
    expect(currentOf(desk = act(desk, { do: 'back' })).changes).toEqual({ accent: '#333333' });
    expect(currentOf(desk = act(desk, { do: 'back' })).changes).toEqual({});
    expect(act(desk, { do: 'back' })).toBe(desk);
    desk = act(act(desk, { do: 'forward' }), { do: 'forward' });
    expect(currentOf(desk).changes).toEqual({ accent: '#444444' });
    /* A new change ends the way forward. */
    desk = paint(act(desk, { do: 'back' }), '#555555', 9000);
    expect(act(desk, { do: 'forward' })).toBe(desk);
  });
  test('a hundred steps are kept', () => {
    let desk = start;
    for (let i = 0; i < 150; i++) desk = paint(desk, `#${String(i).padStart(6, '0')}`, i * 1000);
    expect(desk.steps['a']!.back.length).toBe(100);
  });
  test('each draft has steps of its own, and the last one cannot be removed', () => {
    let desk = act(paint(start, '#111111', 1), { do: 'add', draft: freshDraft('Two', 'b') });
    expect([desk.current, desk.steps['b']]).toEqual(['b', undefined]);
    expect(act(desk, { do: 'back' })).toBe(desk);
    desk = act(desk, { do: 'remove', key: 'b' });
    expect([desk.current, currentOf(act(desk, { do: 'back' })).changes]).toEqual(['a', {}]);
    expect(act(desk, { do: 'remove', key: 'a' })).toBe(desk);
  });
  test('a second draft of the same name gets a number', () => {
    expect([freeName('mine', []), freeName('mine', ['mine']), freeName('mine-2', ['mine', 'mine-2']), freeName('مظهري', ['مظهري'])]).toEqual(['mine', 'mine-2', 'mine-3', 'مظهري 2']);
  });
});
