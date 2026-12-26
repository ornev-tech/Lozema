/** @jsxImportSource react */
/* Code in a guide can be copied like that of an example. The build has drawn the boxes already, so nothing moves when they come to life. */
import { hydrateRoot } from 'react-dom/client';
import { GuideCode } from './GuideCode';
import { language } from './page';

for (const place of document.querySelectorAll<HTMLElement>('[data-code]')) {
  const at = Number(place.dataset['code']);
  hydrateRoot(place, <GuideCode at={at} language={language} code={place.querySelector('code')?.textContent ?? ''} />, { identifierPrefix: `code${at}` });
}
