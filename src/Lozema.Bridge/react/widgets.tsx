/** @jsxImportSource react */
import { useFieldLink } from '@lozema/react';
import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { Fluent, FrameworkEditor, FrameworkWidget, WidgetClass } from './framework.ts';

/* Widgets are changed from outside; React does not own them. */
function setState<Value>(widget: FrameworkEditor<Value>, state: Partial<Pick<FrameworkEditor<Value>, 'value' | 'readOnly'>>): void {
  Object.assign(widget, state);
}

/* The widget lives in an element that React creates and never looks into. */
function useWidget<Widget extends FrameworkWidget, Options>(fluent: Fluent, type: WidgetClass<Widget, Options>, options: Options | undefined, id?: string) {
  const place = useRef<HTMLDivElement>(null);
  const [widget, setWidget] = useState<Widget | null>(null);
  const create = useEffectEvent((from: typeof type, host: HTMLElement) => new from({ ...(options as Options), ...(id === undefined ? {} : { id }), element: node => host.append(node) }));
  useLayoutEffect(() => {
    const host = place.current!;
    setWidget(create(type, host));
    return () => {
      fluent.empty(host);
      setWidget(null);
    };
  }, [fluent, type]);
  return { place, widget };
}

export interface WidgetViewProps<Widget extends FrameworkWidget, Options> {
  /** The class of the widget, such as a grid of the application. */
  type: WidgetClass<Widget, Options>;
  /** Read once, when the widget is created. Give the component another `key` to start again with other options. */
  options?: Options;
  /** Gets the widget when it is there, and `null` when it goes. A state setter fits. */
  onReady?: (widget: Widget | null) => void;
  className?: string;
}

export interface EditorViewProps<Value, Options> extends Omit<WidgetViewProps<FrameworkEditor<Value>, Options>, 'className'> {
  value: Value;
  /** Text fields tell every letter; numbers, lists and dates tell a finished value. */
  onChange: (value: Value) => void;
  readOnly?: boolean;
}

/** The components for one copy of the framework. */
export function widgetViews(fluent: Fluent) {
  function useReady<Widget extends FrameworkWidget>(widget: Widget | null, onReady: ((widget: Widget | null) => void) | undefined) {
    const ready = useEffectEvent((current: Widget | null) => onReady?.(current));
    useLayoutEffect(() => {
      if (!widget) return;
      ready(widget);
      return () => ready(null);
    }, [widget]);
  }

  function WidgetView<Widget extends FrameworkWidget, Options>({ type, options, onReady, className }: WidgetViewProps<Widget, Options>) {
    const { place, widget } = useWidget(fluent, type, options);
    useReady(widget, onReady);
    return <div ref={place} className={className} />;
  }

  /** An editor of the framework as a React field. Inside `Field` it takes its name, hint and error. */
  function EditorView<Value, Options>({ type, options, value, onChange, readOnly = false, onReady }: EditorViewProps<Value, Options>) {
    const { aria } = useFieldLink();
    const { place, widget } = useWidget(fluent, type, options, aria.id);
    const known = useRef(value);
    const tell = useEffectEvent(() => {
      if (!widget || Object.is(widget.value, known.current)) return;
      known.current = widget.value;
      onChange(widget.value);
    });

    useLayoutEffect(() => {
      if (!widget) return;
      widget.domNode.classList.add('editor');
      const host = place.current!;
      const heard = () => tell();
      host.addEventListener('input', heard);
      host.addEventListener('change', heard);
      return () => {
        host.removeEventListener('input', heard);
        host.removeEventListener('change', heard);
      };
    }, [widget, place]);
    useLayoutEffect(() => {
      if (!widget) return;
      /* First, because some editors tell a change also when the page sets the value. */
      known.current = value;
      if (!Object.is(widget.value, value)) setState(widget, { value });
    }, [widget, value]);
    useLayoutEffect(() => {
      if (widget) setState(widget, { readOnly });
    }, [widget, readOnly]);

    const { 'aria-describedby': describedBy, 'aria-invalid': invalid, 'aria-required': required } = aria;
    useLayoutEffect(() => {
      if (!widget) return;
      for (const [name, state] of Object.entries({ 'aria-describedby': describedBy, 'aria-invalid': invalid, 'aria-required': required }))
        if (state) widget.domNode.setAttribute(name, String(state));
        else widget.domNode.removeAttribute(name);
      for (const part of [widget.domNode, document.getElementById(`s2id_${widget.domNode.id}`)]) part?.classList.toggle('error', Boolean(invalid));
    }, [widget, describedBy, invalid, required]);
    useReady(widget, onReady);
    return <div ref={place} className="lz-framework-editor" />;
  }

  return { WidgetView, EditorView };
}
