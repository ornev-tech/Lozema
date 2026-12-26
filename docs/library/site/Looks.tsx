/** @jsxImportSource react */
/* The variants and states of a component beside each other. Which ones there are says looks.ts. */
import type { Language } from '@lozema/core';
import { useLayoutEffect, useRef, useState } from 'react';
import { wordsFor } from './content';
import { force } from './forced';
import type { Look, PartData } from './page-data';
import { changesOf, errorText, valuesOf } from './shown';
import type { Example } from './samples';
import { Try } from './tried';

const stateNames = { hover: ['المؤشر فوقه', 'Pointer over it'], focus: ['لوحة المفاتيح عنده', 'Keyboard focus'], pressed: ['أثناء الضغط', 'While pressed'], disabled: ['معطّل', 'Disabled'], busy: ['مشغول', 'Busy'], readOnly: ['للقراءة فقط', 'Read only'], error: ['فيه خطأ', 'With an error'] } as const;

function Shown({ look, data, example: Drawn, language }: { look: Look; data: PartData; example: Example; language: Language }) {
  const place = useRef<HTMLDivElement>(null);
  const [isPossible, setPossible] = useState(true);
  useLayoutEffect(() => {
    const { state } = look;
    if (place.current && (state === 'hover' || state === 'focus' || state === 'pressed')) setPossible(force(place.current, state));
  }, [look]);
  if (!isPossible) return null;
  return (
    <figure data-shows={look.state}>
      <figcaption>{look.state ? stateNames[look.state][language === 'ar' ? 0 : 1] : <code className="lz-ltr">{look.written}</code>}</figcaption>
      <div ref={place} className="site-look" inert>
        <Try changes={changesOf(data, { given: look.given ?? {}, state: look.state ?? 'normal', content: 'usual' }, errorText(language))}>
          <Drawn t={wordsFor(language, 'usual')} values={valuesOf(data, look.given ?? {})} />
        </Try>
      </div>
    </figure>
  );
}

export function Looks({ data, ...shown }: { data: PartData; example: Example; language: Language }) {
  return <div className="site-looks">{data.looks.map(look => <Shown key={look.id} look={look} data={data} {...shown} />)}</div>;
}
