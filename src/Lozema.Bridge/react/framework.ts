/* The part of the framework that the React bridge uses. Only public members. */
export interface Fluent {
  on(element: EventTarget, type: string, handler: () => void): void;
  off(element: EventTarget, type: string, handler: () => void): void;
  /** Empties an element and takes down every widget inside. */
  empty(element: Element): void;
}

export interface FrameworkWidget {
  domNode: HTMLElement;
}
export interface FrameworkEditor<Value> extends FrameworkWidget {
  value: Value;
  readOnly: boolean;
}
export type WidgetClass<Widget extends FrameworkWidget, Options> = new (props: Options & { element: (node: HTMLElement) => void; id?: string }) => Widget;
