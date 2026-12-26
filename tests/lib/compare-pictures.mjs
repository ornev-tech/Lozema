/* Up to this many pixels may differ: the browser does not always draw rounded edges identically. */
const NOISE = 12;

/** Compares two maps from a name to a PNG file, and marks what changed. */
export async function comparePictures(browser, before, now) {
  const page = await browser.newPage();
  const result = { same: 0, changed: [], missing: [...before.keys()].filter(k => !now.has(k)), added: [...now.keys()].filter(k => !before.has(k)) };
  for (const [name, old] of before) {
    const fresh = now.get(name);
    if (!fresh) continue;
    if (old.equals(fresh)) { result.same++; continue; }
    const r = await page.evaluate(async ([a, b]) => {
      const load = async s => createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
      const [x, y] = [await load(a), await load(b)];
      const [w, h] = [Math.max(x.width, y.width), Math.max(x.height, y.height)];
      const pixels = i => { const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, w, h); };
      const [p, q] = [pixels(x), pixels(y)];
      let count = 0;
      const area = [w, h, 0, 0];
      for (let k = 0; k < p.data.length; k += 4) if (Math.abs(p.data[k] - q.data[k]) + Math.abs(p.data[k + 1] - q.data[k + 1]) + Math.abs(p.data[k + 2] - q.data[k + 2]) > 24) {
        const [left, top] = [k / 4 % w, Math.floor(k / 4 / w)];
        area.splice(0, 4, Math.min(area[0], left), Math.min(area[1], top), Math.max(area[2], left), Math.max(area[3], top));
        count++;
        q.data.set([255, 0, 160, 255], k);
      }
      const canvas = new OffscreenCanvas(w, h);
      canvas.getContext('2d').putImageData(q, 0, 0);
      const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      let marked = '';
      for (let k = 0; k < bytes.length; k += 8192) marked += String.fromCharCode(...bytes.subarray(k, k + 8192));
      return { count, area, sameSize: x.width === y.width && x.height === y.height, marked: btoa(marked) };
    }, [old.toString('base64'), fresh.toString('base64')]);
    if (r.count <= NOISE && r.sameSize) { result.same++; continue; }
    result.changed.push({ name, where: `${r.count} pixels between ${r.area[0]},${r.area[1]} and ${r.area[2]},${r.area[3]}${r.sameSize ? '' : ', another size'}`, before: old, now: fresh, marked: Buffer.from(r.marked, 'base64') });
  }
  await page.close();
  return result;
}
