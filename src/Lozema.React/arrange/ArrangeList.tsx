/** @jsxImportSource react */
import { arrowStep, formatNumber, isRtl, type Language } from '@lozema/core';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { announce, EmptyState, Icon, MenuButton, useReader } from '../index';
import { classes } from '../shared/styles';
import { dragItems } from './drag';
import { arranged, freePlace } from './slots';

/* `#` stands for the item, `$` for its place and `%` for how many there are. */
const words = {
  ar: { move: 'نقل: #', first: 'إلى البداية', earlier: 'إلى الأمام خطوة', later: 'إلى الخلف خطوة', last: 'إلى النهاية', moved: '«#» الآن في الموضع $ من %', stays: 'لا مكان بعد ذلك لـ «#»', undone: 'عاد «#» إلى مكانه', empty: 'لا شيء لترتيبه', fixed: 'ثابت في مكانه' },
  en: { move: 'Move: #', first: 'To the start', earlier: 'One step earlier', later: 'One step later', last: 'To the end', moved: '“#” is now at place $ of %', stays: 'No further place for “#”', undone: '“#” is back at its place', empty: 'Nothing to put in order', fixed: 'Stays in its place' },
} satisfies Record<Language, Record<string, string>>;

export interface ArrangedItem {
  id: string;
  /** Said with every move, and the name of the button that moves it. */
  label: string;
  /** What shows. Without it, the label. */
  content?: ReactNode;
  /** It cannot be moved, and the others pass over it. */
  fixed?: boolean | undefined;
}
export interface ArrangeProps {
  /** What is put in order, such as "Widgets of the dashboard". */
  label: string;
  items: readonly ArrangedItem[];
  /** All ids in their new order. Give the items back in that order. */
  onChange: (ids: string[]) => void;
  /** `grid` places as many beside each other as fit. */
  layout?: 'list' | 'grid' | undefined;
  /** The order can be seen and not changed. */
  disabled?: boolean | undefined;
  /** Said when there are no items. */
  empty?: string | undefined;
}

/** Things that people put in order: by mouse, by a finger that rests, from a menu, or with Alt and the arrow keys. */
export function Arrange({ label, items, onChange, layout = 'list', disabled = false, empty }: ArrangeProps) {
  const reader = useReader();
  const own = words[reader.language];
  const list = useRef<HTMLUListElement>(null);
  const focus = useRef<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; at: number } | null>(null);
  const order = drag ? arranged(items, drag.id, drag.at) : items.map(item => item.id);
  const shown = order.map(id => items.find(item => item.id === id)!);
  const say = (text: string, item: ArrangedItem) => announce(text.replace('#', item.label));

  const finish = (ids: string[], id: string) => {
    onChange(ids);
    const item = items.find(one => one.id === id)!;
    say(own.moved.replace('$', formatNumber(ids.indexOf(id) + 1, reader)).replace('%', formatNumber(ids.length, reader)), item);
  };
  const move = (item: ArrangedItem, to: number) => {
    const from = items.indexOf(item);
    const free = freePlace(items.map(one => Boolean(one.fixed)), from, to);
    if (free === null) {
      say(own.stays, item);
      return;
    }
    focus.current = item.id;
    finish(arranged(items, item.id, free), item.id);
  };
  /* An item that moves in the page loses the focus. */
  useEffect(() => {
    const id = focus.current;
    if (!id) return;
    focus.current = null;
    list.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"] [data-grip]`)?.focus();
  });

  /* The listeners are set once and always ask for the present state. */
  const now = useRef({ items, drag, finish, say, own });
  useEffect(() => {
    now.current = { items, drag, finish, say, own };
  });
  const isEmpty = items.length === 0;
  useEffect(() => {
    if (disabled || isEmpty || !list.current) return undefined;
    return dragItems(list.current, {
      mayDrag: id => !now.current.items.find(item => item.id === id)?.fixed,
      onStart: id => setDrag({ id, at: now.current.items.findIndex(item => item.id === id) }),
      onOver: at => setDrag(one => one && (now.current.items[at]?.fixed ? one : { ...one, at })),
      onEnd: isDropped => {
        const { items: all, drag: was, finish: end, say: tell, own: texts } = now.current;
        setDrag(null);
        if (!was) return;
        const ids = arranged(all, was.id, was.at);
        if (!isDropped) tell(texts.undone, all.find(item => item.id === was.id)!);
        else if (ids.some((id, at) => id !== all[at]!.id)) end(ids, was.id);
      },
    });
  }, [disabled, isEmpty]);

  if (isEmpty) return <EmptyState kind="noData" title={empty ?? own.empty} />;
  const onKeyDown = (event: KeyboardEvent<HTMLElement>, item: ArrangedItem, at: number) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || item.fixed || disabled) return;
    const across = event.key === 'ArrowUp' || event.key === 'ArrowDown';
    /* In a grid up and down go to the item above and below. */
    const row = () => {
      const tops = [...list.current!.children].map(one => (one as HTMLElement).offsetTop);
      return Math.max(1, tops.filter(top => top === tops[0]).length);
    };
    const step = across ? (event.key === 'ArrowUp' ? -1 : 1) * (layout === 'grid' ? row() : 1) : arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    move(item, at + step);
  };
  return (
    <ul ref={list} className={classes('lz-arrange', layout === 'grid' && 'lz-arrange-grid', drag !== null && 'lz-arrange-busy')} aria-label={label}>
      {shown.map((item, at) => (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys work wherever the focus is inside the item; the menu does the same
        <li key={item.id} data-item={item.id} className={classes(drag?.id === item.id && 'lz-arrange-held', !disabled && !item.fixed && 'lz-arrange-free')} onKeyDown={event => onKeyDown(event, item, at)}>
          {disabled ? null : item.fixed ? <span className="lz-arrange-pin" title={own.fixed}><Icon name="pin" /><span className="lz-sr">{own.fixed}</span></span> : (
            <MenuButton icon="menu" iconOnly variant="quiet" data-grip="" label={own.move.replace('#', item.label)} items={[
              { text: own.first, icon: 'first', disabled: freePlace(items.map(one => Boolean(one.fixed)), at, at - 1) === null, onSelect: () => move(item, items.findIndex(one => !one.fixed)) },
              { text: own.earlier, icon: 'up', disabled: freePlace(items.map(one => Boolean(one.fixed)), at, at - 1) === null, onSelect: () => move(item, at - 1) },
              { text: own.later, icon: 'down', disabled: freePlace(items.map(one => Boolean(one.fixed)), at, at + 1) === null, onSelect: () => move(item, at + 1) },
              { text: own.last, icon: 'last', disabled: freePlace(items.map(one => Boolean(one.fixed)), at, at + 1) === null, onSelect: () => move(item, items.findLastIndex(one => !one.fixed)) },
            ]} />
          )}
          <div>{item.content ?? <bdi>{item.label}</bdi>}</div>
        </li>
      ))}
    </ul>
  );
}
