/* The code as a path, as a file and on paper. */

/** Modules of empty edge on every side. Without it a camera does not find the code. */
export const QUIET = 4;

export interface QrPicture {
  grid: readonly (readonly boolean[])[];
  label: string;
  foreground: string;
  background: string;
}

/** Neighbours in a row are one shape, so that no fine lines appear between them. */
export const drawing = (grid: QrPicture['grid']): string => grid.map((row, y) => {
  let path = '';
  for (let x = 0; x < row.length; x++) {
    if (!row[x]) continue;
    const from = x;
    while (row[x + 1]) x++;
    path += `M${from + QUIET} ${y + QUIET}h${x - from + 1}v1H${from + QUIET}z`;
  }
  return path;
}).join('');

const escaped = (text: string) => text.replace(/[&<>"]/g, sign => `&#${sign.charCodeAt(0)};`);

/** A file of its own that needs no style sheet. */
export const toSvg = ({ grid, label, foreground, background }: QrPicture): string => {
  const side = grid.length + QUIET * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges" role="img"><title>${escaped(label)}</title><rect width="${side}" height="${side}" fill="${escaped(background)}"/><path fill="${escaped(foreground)}" d="${drawing(grid)}"/></svg>`;
};

const LEAST_PIXELS = 1024;
/** Every module is a whole number of pixels, so that the edges stay sharp. */
export const toPng = ({ grid, foreground, background }: QrPicture): Promise<Blob> => {
  const side = grid.length + QUIET * 2;
  const scale = Math.ceil(LEAST_PIXELS / side);
  const canvas = document.createElement('canvas');
  canvas.width = side * scale;
  canvas.height = side * scale;
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = foreground;
  context.scale(scale, scale);
  const code = new Path2D(drawing(grid));
  // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- it paints, it is no list
  context.fill(code);
  return new Promise((done, fail) => {
    canvas.toBlob(blob => (blob ? done(blob) : fail(new Error('The browser made no picture'))), 'image/png');
  });
};

export const save = (file: Blob, name: string): void => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  /* Safari reads the address after the press. */
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};

/** Prints the code alone, from a page that nobody sees. */
export const printOne = (svg: string, label: string): void => {
  const frame = document.createElement('iframe');
  frame.className = 'lz-sr';
  frame.title = label;
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.addEventListener('load', () => {
    const page = frame.contentWindow!;
    page.addEventListener('afterprint', () => frame.remove());
    page.focus();
    page.print();
  }, { once: true });
  frame.srcdoc = `<!doctype html><title>${escaped(label)}</title>${svg.replace('<svg ', '<svg width="256" height="256" ')}<p dir="auto">${escaped(label)}</p>`;
  document.body.append(frame);
};
