import { withoutDirectionMarks } from '@lozema/core';

/** Arabic and Persian digits as 0-9, everything else as it was typed. `normalize` of the core is for searching: it also changes letters. */
export const withPlainDigits = (typed: string): string => withoutDirectionMarks(typed).replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).trim();
