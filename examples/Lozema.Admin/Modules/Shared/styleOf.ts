const asked = new Map<string, Promise<void>>();

/** Loads a style sheet that a page needs only later. The page names it in a `<template>` with this id, so that the server writes its address with the version. */
export const styleOf = (id: string): Promise<void> => {
  const known = asked.get(id);
  if (known) return known;
  const loaded = new Promise<void>(resolve => {
    const link = document.querySelector<HTMLTemplateElement>(`#${id}`)?.content.querySelector('link')?.cloneNode();
    if (!(link instanceof HTMLLinkElement)) { resolve(); return; }
    /* Without its style a table can still be read. */
    link.addEventListener('load', () => resolve());
    link.addEventListener('error', () => resolve());
    document.head.append(link);
  });
  asked.set(id, loaded);
  return loaded;
};
