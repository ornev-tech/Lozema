/** @jsxImportSource react */
import { formatDateTime, formatNumber, fromMoment, isLanguage, type Reader } from '@lozema/core';
import { LozemaProvider } from '@lozema/react';
import { localText, serviceCall, stringFormat, type ServiceError, type ServiceResponse } from '@serenity-is/corelib';
import { Fragment, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';

export const say = (key: string): string => localText(key);

const { lang, dataset } = document.documentElement;
export const reader: Reader = { language: isLanguage(lang) ? lang : 'ar', digits: dataset['digits'] === 'arab' ? 'arab' : 'latn' };
/* The framework writes the numbers of its pager itself. */
if (reader.digits === 'arab') void import('@lozema/bridge/pager-digits').then(({ pagersInArabic }) => pagersInArabic());
/** The zone of the device. Every time and every day of the page is in it. */
export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A stored moment as the reader's day and time. */
export const momentText = (moment: string): string => { const { date, time } = fromMoment(moment, zone); return formatDateTime(`${date}T${time}`, reader); };

export const inPage = (content: ReactNode) => <LozemaProvider {...reader} dates={{ timeZone: zone }}>{content}</LozemaProvider>;

/* Nobody has taken a step yet while the page is still loading. */
void import('./focus.ts').then(({ keepFocus }) => keepFocus());

/* host.css shows a list together with the tools above it, or without them after this time. */
setTimeout(() => document.querySelector('.host-screen')?.classList.add('host-shown'), 3000);

/* One place for all cells: a new root for each would listen to every event of the page again, which took most of the time of a list. */
const place = document.createElement('div');
let root: Root | undefined;
let turn = 0;

/** Draws components once, for a cell of the framework's grid. Nothing of React stays behind, so the grid may drop the cell. */
export function drawn(content: ReactNode): DocumentFragment {
  root ??= createRoot(place);
  /* With a new key nothing of the last cell is used again. */
  flushSync(() => root!.render(<Fragment key={++turn}>{inPage(content)}</Fragment>));
  return document.createRange().createContextualFragment(place.innerHTML);
}

/** What stands above the rows of a group: the column, the value and how many of its rows are on this page. */
export const groupTitle = (column: string, value: string, count: number): DocumentFragment =>
  drawn(<><span className="host-group-of">{column}:</span> <strong><bdi>{value}</bdi></strong> <span className="host-group-of">{stringFormat(say('Site.Host.OnThisPage'), formatNumber(count, reader))}</span></>);

/** The server refused, in its own words and in the language of the reader. `field` is the name of the field that is wrong. */
export class Refusal extends Error {
  readonly code: string | undefined;
  readonly field: string | undefined;
  constructor(message: string, code?: string, field?: string, cause?: unknown) {
    super(message, { cause });
    this.code = code;
    this.field = field;
  }
}

/** Calls a service of the server. When it refuses, the error is a `Refusal`. */
export async function ask<Response extends ServiceResponse>(service: string, request: object): Promise<Response> {
  let refusal: ServiceError | undefined;
  try {
    return await serviceCall<Response>({ service, request, errorMode: 'none', onError: response => { refusal = response?.Error; return true; } });
  } catch (error) {
    throw refusal?.Message ? new Refusal(refusal.Message, refusal.Code, refusal.Arguments, error) : error;
  }
}

/** What the server wrote into the page for its script. */
export const pageData = <Data,>(): Data => JSON.parse(document.getElementById('page-data')!.textContent!) as Data;
