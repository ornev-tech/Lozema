import type { ReactNode } from 'react';
import type { Fluent } from './framework.ts';
import { mountReact } from './mount.tsx';
import { widgetViews } from './widgets.tsx';

/** Connects React with the framework. Call it once for the application, outside any component. */
export const connectReact = ({ Fluent: fluent }: { Fluent: Fluent }) => ({
  ...widgetViews(fluent),
  mountReact: (place: HTMLElement, content: ReactNode) => mountReact(fluent, place, content),
});

export type { FrameworkEditor, FrameworkWidget, WidgetClass } from './framework.ts';
export type { EditorViewProps, WidgetViewProps } from './widgets.tsx';
