import { formatNumber, type Reader } from '@lozema/core';

/** Writes numbers in the places marked # of a sentence, in their order. */
export const withNumbers = (reader: Reader, text: string, ...numbers: number[]): string => numbers.reduce((all, one) => all.replace('#', formatNumber(one, reader)), text);
