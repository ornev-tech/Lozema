/** @jsxImportSource react */
/* States that need an example of their own. What only has to be drawn stands in the page and can be used.
   What takes a press or a key opens in a frame when the reader asks for it: a menu or a dialog would take the focus and cover the page. */
import { Button } from '@lozema/react';
import type { Language } from '@lozema/core';
import { useState } from 'react';
import { Code } from './Code';
import { sampleOf } from './example-of';
import type { PartData, Scene } from './page-data';
import type { Example } from './samples';
import { valuesOf } from './shown';

type Words = (ar: string, en: string) => string;
interface Shown {
  scene: Scene;
  data: PartData;
  language: Language;
  t: Words;
}

function InFrame({ scene, data, language, t }: Shown) {
  const [round, setRound] = useState(0);
  return (
    <>
      <Button size="sm" icon={round ? 'refresh' : 'eye'} onClick={() => setRound(round + 1)}>{round ? t('مرة أخرى', 'Once more') : t('عرض الحالة', 'Show this state')}</Button>
      {round ? (
        <div className="site-scene-room">
          {/* oxlint-disable-next-line react/iframe-missing-sandbox -- the frame shows a page of this site */}
          <iframe key={round} className="site-scene-frame" width={scene.isWide ? 1280 : undefined} src={`stage/${data.name}.html#language=${language}&scene=${scene.id}`} title={`${data.title}: ${scene.title}`} />
        </div>
      ) : null}
    </>
  );
}

function OnPage({ example: Drawn, data, t }: { example: Example } & Pick<Shown, 'data' | 't'>) {
  return <Drawn t={t} values={valuesOf(data, {})} />;
}

export function SceneList({ data, language, t }: Omit<Shown, 'scene'>) {
  /* Two states can stand in one example. */
  const all = data.scenes.filter((one, at) => one.act || !data.scenes.slice(0, at).some(other => !other.act && other.draw === one.draw));
  return (
    <div className="site-scenes">
      {all.map(scene => {
        const together = scene.act ? [scene] : data.scenes.filter(one => !one.act && one.draw === scene.draw);
        const title = together.map(one => one.title).join(t('، ', ', '));
        return (
          <figure key={scene.id} data-scene={together.map(one => one.id).join(' ')}>
            <figcaption>{title}</figcaption>
            {scene.act || data.frame || data.framework ? <InFrame scene={scene} data={data} language={language} t={t} /> : <OnPage example={sampleOf(scene.draw)} data={data} t={t} />}
            {scene.code ? (
              <details className="site-more">
                <summary>{t('شيفرة هذه الحالة', 'Code of this state')}</summary>
                <Code code={scene.code} label={`${t('شيفرة', 'Code')}: ${title}`} copy={`${t('نسخ شيفرة', 'Copy the code')}: ${title}`} />
              </details>
            ) : null}
          </figure>
        );
      })}
    </div>
  );
}
