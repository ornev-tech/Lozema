import { normalize } from '@lozema/core';

/** `#138296`, `138296` or `#fff` as `#rrggbb`. */
export const readColor = (typed: string): string | null => {
  const [, digits] = /^#?([\da-f]{6}|[\da-f]{3})$/.exec(normalize(typed)) ?? [];
  if (!digits) return null;
  return `#${digits.length === 3 ? [...digits].map(digit => digit + digit).join('') : digits}`;
};

/** Which text can be read better on a color, and how well. */
export const textOn = (color: string): { white: boolean; contrast: number } => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(at => {
    const part = Number.parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const [onWhite, onBlack] = [1.05 / (light + 0.05), (light + 0.05) / 0.05];
  return { white: onWhite >= onBlack, contrast: Math.max(onWhite, onBlack) };
};
