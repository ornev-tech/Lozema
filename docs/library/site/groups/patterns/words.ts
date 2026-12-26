/* What every pattern needs. */
import { formatNumber } from '@lozema/core';
import { useReader } from '@lozema/react';

export type Words = (ar: string, en: string) => string;
export type Both = readonly [ar: string, en: string];

/** Stands for your request to the server. */
export const wait = (ms = 700) => new Promise<void>(done => setTimeout(done, ms));

/** Writes a number with the digits of the reader. */
export const useNumber = () => {
  const reader = useReader();
  return (value: number) => formatNumber(value, reader);
};
