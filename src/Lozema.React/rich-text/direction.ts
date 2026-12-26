import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin, type EditorState, type Transaction } from '@tiptap/pm/state';

export type TextSide = 'rtl' | 'ltr' | 'auto';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    direction: {
      /** For the paragraphs and titles of the selection. `auto` follows the first letter. */
      setDirection: (side: TextSide) => ReturnType;
    };
  }
}

const TEXTS = ['paragraph', 'heading'];
const AROUND = ['bulletList', 'orderedList', 'table'];
const FIRST_LETTER = /\p{L}/u;
const ARABIC = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u;

/** The side of the first text in a list or a table that has one. */
const sideOf = (node: Node): 'rtl' | 'ltr' | null => {
  let side: 'rtl' | 'ltr' | null = null;
  node.descendants(inner => {
    if (side) return false;
    if (!TEXTS.includes(inner.type.name)) return true;
    const chosen = inner.attrs['dir'] as TextSide;
    const letter = FIRST_LETTER.exec(inner.textContent)?.[0];
    if (chosen !== 'auto') side = chosen;
    else if (letter) side = ARABIC.test(letter) ? 'rtl' : 'ltr';
    return false;
  });
  return side;
};

/* `dir="auto"` does not work on a list or a table: the browser passes over the paragraphs inside, which have a direction of
   their own, and finds no letter. The marks of an Arabic list would stand at the left. So the side is written on it. */
const settle = (state: EditorState): Transaction | null => {
  const { tr } = state;
  state.doc.descendants((node, position) => {
    if (TEXTS.includes(node.type.name)) return false;
    if (AROUND.includes(node.type.name) && node.attrs['dir'] !== sideOf(node)) tr.setNodeAttribute(position, 'dir', sideOf(node));
    return true;
  });
  return tr.docChanged ? tr.setMeta('addToHistory', false) : null;
};

export const Direction = Extension.create({
  name: 'direction',
  addGlobalAttributes: () => [
    { types: TEXTS, attributes: { dir: { default: 'auto', parseHTML: element => (['rtl', 'ltr'].includes(element.dir) ? element.dir : 'auto') } } },
    { types: AROUND, attributes: { dir: { default: null, parseHTML: element => (['rtl', 'ltr'].includes(element.dir) ? element.dir : null) } } },
  ],
  addCommands: () => ({
    setDirection: side => ({ commands }) => TEXTS.map(type => commands.updateAttributes(type, { dir: side })).some(Boolean),
  }),
  addProseMirrorPlugins: () => [new Plugin({ appendTransaction: (all, _, state) => (all.some(one => one.docChanged) ? settle(state) : null) })],
  onCreate() {
    const first = settle(this.editor.state);
    /* Nobody has changed anything yet, so the page is not told. */
    if (first) this.editor.view.dispatch(first.setMeta('preventUpdate', true));
  },
});
