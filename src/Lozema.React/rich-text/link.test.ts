import { expect, test } from 'vitest';
import { readLink } from './link';

test('an address is completed, and only websites, email and phone are links', () => {
  expect(readLink('example.com/a?b=1')).toBe('https://example.com/a?b=1');
  expect(readLink(' http://example.com ')).toBe('http://example.com');
  expect(readLink('example.com:8080')).toBe('https://example.com:8080');
  expect(readLink('sales@example.com')).toBe('mailto:sales@example.com');
  expect(readLink('tel:+966112345678')).toBe('tel:+966112345678');
  expect(readLink('\u200eموقع.السعودية')).toBe('https://موقع.السعودية');
  for (const bad of ['', 'word', 'two words.com', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', 'https://']) expect(readLink(bad), bad).toBeNull();
});
