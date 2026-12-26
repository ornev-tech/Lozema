/* The open modal dialogs, the last one on top. The browser turns off everything outside the top one, so messages move into it. */
let open: readonly HTMLDialogElement[] = [];
const listeners = new Set<() => void>();
const change = (next: readonly HTMLDialogElement[]) => {
  open = next;
  for (const listener of listeners) listener();
};

/** Runs `listener` whenever a modal dialog opens or closes. Returns a function that ends it. */
export const onModalChange = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const topModal = (): HTMLDialogElement | null => open.at(-1) ?? null;
/** The browser may close a dialog by itself, and says so a moment later. Until then it stands in the list, but it is not open any more. */
export const isModalOpen = (): boolean => open.some(dialog => dialog.open);

/** Opens a modal dialog and locks the page behind it. Returns a function that closes it and gives the focus back to `cameFrom`. */
export const openModal = (dialog: HTMLDialogElement, cameFrom: Element | null): (() => void) => {
  const page = document.documentElement;
  /* The page loses its scrollbar while it is locked. Its room is kept, so nothing moves. */
  if (!open.length) page.classList.toggle('lz-bar-room', window.innerWidth > page.clientWidth);
  dialog.showModal();
  change([...open.filter(other => other.open), dialog]);
  return () => {
    /* A question on top of it goes too. While that is open, nothing on the page can take the focus. A dialog that has left the list has nothing on top. */
    if (open.includes(dialog)) for (const above of open.slice(open.indexOf(dialog) + 1)) above.close();
    dialog.close();
    change(open.filter(other => other !== dialog));
    if (!open.length) page.classList.remove('lz-bar-room');
    /* When a dialog closes together with the one it came from, that one has already given the focus back. */
    const home = cameFrom?.closest('dialog');
    if (cameFrom instanceof HTMLElement && cameFrom.isConnected && (!home || home.open)) cameFrom.focus();
  };
};
