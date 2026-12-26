/* Whether letters and digits stand in the order in which they are read, on the page that is open now. Text of both directions beside each other
   goes wrong without an error: a date turns around, a sign jumps to the other side, or a name mixes with the number after it. */

/** Numbers, dates, times and phone numbers whose parts changed places, and texts that lie inside each other. */
export const orderFaults = page => page.evaluate(() => {
  const found = [];
  const parts = [];
  const nameOf = element => `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}`;
  const range = document.createRange();
  const boxOf = (node, from, to) => {
    range.setStart(node, from);
    range.setEnd(node, to);
    return range.getClientRects()[0];
  };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode;
    const element = node.parentElement;
    if (!node.data.trim() || element.closest('script, style, textarea, .lz-sr, option') || !element.checkVisibility({ visibilityProperty: true })) continue;
    /* A plus or minus before the digits, and the marks between them. A time after a date in Arabic digits stands to its left, which is the next place for the reader. */
    for (const { 0: atom, index } of node.data.matchAll(/(?<![\p{L}\p{N}])[+\u2212-]?\p{Nd}+(?:(?:[.,:/\u066b\u066c-]|(?<!\/[\u0660-\u0669]{4}) )\p{Nd}+)*/gu)) {
      /* Initials of two words, not a number. */
      if (/[0-9]/.test(atom) && /[\u0660-\u0669]/.test(atom)) continue;
      const letters = [...atom].map((letter, at) => ({ letter, box: boxOf(node, index + at, index + at + 1) })).filter(one => one.box?.width && one.letter.trim());
      const lines = new Set(letters.map(one => Math.round(one.box.top)));
      if (lines.size > 1) continue;
      /* With Arabic digits the sign stands after the number, as the rules of the language say. */
      const checked = /[\u0660-\u0669]/.test(atom) ? letters.filter(one => /[\p{Nd}:/]/u.test(one.letter)) : letters;
      if (checked.some((one, at) => at && one.box.left < checked[at - 1].box.left - 1)) found.push(`turned around: ${nameOf(element)} ${atom}`);
    }
    /* What lies on one line, from the first to the last letter. */
    for (const box of (range.selectNodeContents(node), range.getClientRects())) if (box.width > 1) parts.push({ node, element, box });
  }
  /* The boxes of a text on one line: another text may stand beside them, not between them. */
  const lines = new Map();
  for (const { node, element, box } of parts) {
    const key = [...(lines.get(node) ?? [])].find(one => Math.abs(one.top - box.top) < 3);
    if (key) Object.assign(key, { left: Math.min(key.left, box.left), right: Math.max(key.right, box.right), boxes: [...key.boxes, box] });
    else lines.set(node, [...(lines.get(node) ?? []), { element, node, top: box.top, bottom: box.bottom, left: box.left, right: box.right, boxes: [box] }]);
  }
  const all = [...lines.values()].flat();
  for (const one of all) {
    if (one.boxes.length < 2) continue;
    const between = all.find(other => other.node !== one.node && Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 3 && other.left >= one.left && other.right <= one.right && one.element.closest('p, li, td, th, h1, h2, h3, h4, button, a, dt, dd, label, div') === other.element.closest('p, li, td, th, h1, h2, h3, h4, button, a, dt, dd, label, div'));
    if (between) found.push(`mixed: ${nameOf(one.element)} "${one.node.data.trim().slice(0, 40)}" goes around "${between.node.data.trim().slice(0, 40)}"`);
  }
  return [...new Set(found)];
});
