/** As ProductPicture.cs. */
export interface Picture { PictureId: number; Name: string; Size: number; Width: number; Height: number }

export const KINDS = 'image/png,image/jpeg,image/webp';
export const MOST = 10;
/** Of the chosen file. What is sent is much smaller. */
export const LARGEST_FILE = 25 * 1_048_576;
/** In pixels: sharp over the whole width of a large screen, and about 200 KB. */
export const LONGEST_SIDE = 1600;

/** The size that a picture is sent in. It is never made larger. */
export function sizeToSend(width: number, height: number, longest = LONGEST_SIDE): { width: number; height: number } {
  const part = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * part)), height: Math.max(1, Math.round(height * part)) };
}

/**
 * Draws the picture again, smaller. That also leaves behind what a camera wrote into the file, such as the place. Null when the
 * browser cannot read it.
 */
export async function redraw(file: Blob): Promise<Blob | null> {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!picture) return null;
  const canvas = document.createElement('canvas');
  Object.assign(canvas, sizeToSend(picture.width, picture.height));
  const context = canvas.getContext('2d')!;
  const as = (kind: string) => new Promise<Blob | null>(done => { canvas.toBlob(done, kind, 0.85); });
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  let result = await as('image/webp');
  if (result && result.type !== 'image/webp') {
    /* Safari does not write WebP, and JPEG has no transparency: without this the empty parts would be black. */
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    result = await as('image/jpeg');
  }
  picture.close();
  return result;
}
