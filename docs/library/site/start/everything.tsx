/** @jsxImportSource react */
import { createRoot } from 'react-dom/client';
import { Everything } from '../../../theme-editor/Everything';
import { give, type Examples } from '../example-of';

/* An example that asks for the focus while all of them are drawn must not get it, see Everything. `inert` refuses it, but Safari still moves the keyboard
   into this frame, and what somebody types in the editor at that moment is lost. So the request ends here. */
const { focus } = HTMLElement.prototype;
HTMLElement.prototype.focus = function askForFocus(this: HTMLElement, options?: FocusOptions) {
  if (!this.closest('[inert]')) focus.call(this, options);
};

/** Draws every component once, for the frame of the theme editor. `later` brings the examples of the large ones. */
export const showEverything = (examples: Examples, later: () => Promise<Examples>) => {
  give(examples);
  const place = document.querySelector<HTMLElement>('[data-everything]')!;
  const fetchLater = async () => give(await later());
  createRoot(place).render(<Everything fetchLater={fetchLater} sheets={place.dataset['later']!.split(' ')} />);
};
