import { withoutDirectionMarks } from '@lozema/core';

/** The address of a link from what a person typed. Only websites, email and phone; `null` for anything else, such as `javascript:`. */
export const readLink = (typed: string): string | null => {
  const text = withoutDirectionMarks(typed).trim();
  if (!text || /\s/.test(text)) return null;
  if (/^[^@:/]+@[^@/]+\.[^@/]+$/.test(text)) return `mailto:${text}`;
  /* A name with a port, such as "example.com:8080", is not a protocol. */
  const full = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(full)) return null;
  const { protocol, hostname } = new URL(full);
  if (protocol === 'mailto:' || protocol === 'tel:') return full;
  return (protocol === 'https:' || protocol === 'http:') && (hostname.includes('.') || hostname === 'localhost') ? full : null;
};
