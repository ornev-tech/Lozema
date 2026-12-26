/** @jsxImportSource react */
/* Lets the playground change the properties of one component inside an example, without a second version of the example.
   The build gives the examples the functions below in place of those of React (see make.mjs), so that every `<Button>` can be asked for. */
import { Field } from '@lozema/react';
import { createContext, use, useEffect, useMemo, type ElementType, type ReactNode } from 'react';
import { Fragment, jsx as make, jsxs as makeAll } from 'react/jsx-runtime';

/** Called with the name of an event and what came with it. */
export type Tell = (name: string, all: readonly unknown[]) => void;
interface Trying {
  changes: Record<string, Readonly<Record<string, unknown>>>;
  /** The component whose events are told, and the events that the example leaves alone but that are told too. */
  events?: { of: string; heard: readonly string[]; tell: Tell; given: (props: Readonly<Record<string, unknown>>) => void } | undefined;
}
const Changes = createContext<Trying>({ changes: {} });
const watched = new Map<unknown, string>([[Field, 'Field']]);

/** From now on `<Try>` can change the properties of this component. */
export const watch = (name: string, component: unknown) => {
  watched.set(component, name);
};

const isEvent = (name: string) => /^on[A-Z]/.test(name);

/* The entries of a menu bring their own handlers: `items[1].onSelect`. */
const listening = (value: unknown, path: string, tell: Tell): unknown => {
  if (!Array.isArray(value) || !value.some(one => typeof one === 'object' && one !== null && Object.entries(one).some(([key, inner]) => isEvent(key) && typeof inner === 'function'))) return value;
  return value.map((one: unknown, at) => (typeof one === 'object' && one !== null ? Object.fromEntries(Object.entries(one).map(([key, inner]) => [key, isEvent(key) && typeof inner === 'function' ? (...sent: unknown[]) => { tell(`${path}[${at}].${key}`, sent); return (inner as (...sent: unknown[]) => unknown)(...sent); } : inner])) : one));
};

/** For an example that is no React component and tells its events itself. */
export const useTell = (): Tell => use(Changes).events?.tell ?? (() => {});

/* The properties stay where they are, because a component around this one may read them and add its own, as `Tooltip` does. */
function Changed({ triedPart: Part, triedName: name, ...given }: { triedPart: ElementType; triedName: string; [property: string]: unknown }) {
  const { changes, events } = use(Changes);
  const props: Record<string, unknown> = { ...given, ...changes[name] };
  const isWatched = events?.of === name;
  useEffect(() => {
    if (isWatched) events.given(given);
  });
  if (isWatched) {
    for (const [key, value] of Object.entries(props)) props[key] = listening(value, key, events.tell);
    for (const event of new Set([...Object.keys(props).filter(isEvent), ...events.heard])) {
      const own = props[event];
      if (own !== undefined && typeof own !== 'function') continue;
      /* The example goes on as before, and what it answers goes back to the component. */
      props[event] = (...sent: unknown[]) => {
        events.tell(event, sent);
        return (own as ((...sent: unknown[]) => unknown) | undefined)?.(...sent);
      };
    }
  }
  return <Part {...props} />;
}

/** Everything inside is drawn with these properties: `{ Button: { variant: 'danger' } }`. */
export function Try({ changes, events, children }: Trying & { children: ReactNode }) {
  const trying = useMemo(() => ({ changes, events }), [changes, events]);
  return <Changes value={trying}>{children}</Changes>;
}

type Make = typeof make;
const through = (create: Make): Make => (type, props, key) => {
  const name = watched.get(type);
  return name ? make(Changed, { ...(props as object), triedPart: type as ElementType, triedName: name }, key) : create(type, props, key);
};
export const jsx = through(make);
export const jsxs = through(makeAll);
export { Fragment };
