/** @jsxImportSource react */
import { Button, Field, IconButton, Select, TextInput } from '@lozema/react';
import { memo, useState, type ReactNode } from 'react';
import { sizeValue, type Size, type Variant } from './sizes';
import { colorOf } from './theme';

export type Words = (ar: string, en: string) => string;
export type Change = (key: string, value: string | null) => void;

/** Where a value comes from and who takes it, so that nobody is surprised by what else changes. */
function Relations({ t, follows, followers, isChanged }: { t: Words; follows: string | undefined; followers: readonly string[]; isChanged: boolean }) {
  const list = (names: readonly string[]) => names.map((name, i) => <span key={name}>{i ? t('، ', ', ') : ''}<code className="lz-ltr">{name}</code></span>);
  if (!follows && !followers.length) return null;
  return (
    <p className="te-relations lz-small lz-muted">
      {follows ? <span>{isChanged ? t('كان يتبع: ', 'Followed: ') : t('موروث من: ', 'Inherited from: ')}{list([follows])} </span> : null}
      {followers.length ? <span>{t('يتبعه: ', 'Followed by: ')}{list(followers)}</span> : null}
    </p>
  );
}

interface RowProps {
  t: Words;
  /** The token, with its language or density: `body-line@ar`. */
  name: string;
  isChanged: boolean;
  follows: string | undefined;
  /** Names with a comma between them, so that a row is drawn again only when they change. */
  followers: string;
  onChange: Change;
}
const listOf = (names: string) => (names ? names.split(',') : []);

interface ColorRowProps extends RowProps {
  /** What the browser shows, as #rrggbb. */
  shown: string;
  /** As written: a see-through color keeps its last part. */
  written: string;
  /** Names of the colors that are hard to read beside this one, with a comma between them. */
  weak: string;
  onSuggest: (name: string) => void;
}
export const ColorRow = memo(function ColorRow({ t, name, shown, written, isChanged, weak, follows, followers, onChange, onSuggest }: ColorRowProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const isWrong = typed !== null && colorOf(typed) === null;
  const hard = listOf(weak);
  return (
    <div className="te-token" data-token={name}>
      <input type="color" value={shown} aria-label={t(`اختر لون ${name}`, `Choose the color of ${name}`)} onChange={event => { setTyped(null); onChange(name, event.target.value); }} />
      <Field label={<code className="lz-ltr">{name}</code>} error={isWrong ? t('اكتب لونًا مثل ‎#138296 أو ‎rgb(19 130 150).', 'Write a color such as #138296 or rgb(19 130 150).') : undefined} hint={hard.length ? t(`صعب القراءة مع: ${hard.join('، ')}`, `Hard to read with: ${hard.join(', ')}`) : undefined}>
        <TextInput
          dir="ltr"
          value={typed ?? written}
          onChange={text => {
            setTyped(text);
            const color = colorOf(text);
            if (color) onChange(name, color);
          }}
          onBlur={() => { if (!isWrong) setTyped(null); }}
        />
      </Field>
      {isChanged ? <IconButton icon="refresh" label={t(`أعد لون ${name}`, `Undo the color of ${name}`)} onClick={() => { setTyped(null); onChange(name, null); }} /> : null}
      <div className="te-under">
        {hard.length ? <Button size="sm" onClick={() => { setTyped(null); onSuggest(name); }}>{t(`اقترح لونًا أسهل في القراءة بدل ${name}`, `Suggest an easier color for ${name}`)}</Button> : null}
        <Relations t={t} follows={follows} followers={listOf(followers)} isChanged={isChanged} />
      </div>
    </div>
  );
});

const variantWords: Record<Variant, [string, string]> = { ar: ['بالعربية', 'in Arabic'], en: ['بالإنجليزية', 'in English'], regular: ['في الكثافة العادية', 'regular density'], compact: ['في الكثافة المضغوطة', 'compact density'], touch: ['على شاشة اللمس', 'on a touch screen'] };
const lineWords: Record<string, [string, string]> = { solid: ['متصل', 'Solid'], dashed: ['شرطات', 'Dashed'], dotted: ['نقاط', 'Dotted'], double: ['مزدوج', 'Double'] };
const answers: Record<Size['kind'], [string, string]> = {
  length: ['اكتب طولًا مثل 14px أو 0.875rem', 'Write a length such as 14px or 0.875rem'],
  ratio: ['اكتب رقمًا مثل 1.5', 'Write a number such as 1.5'],
  weight: ['اختر وزنًا من 100 إلى 900', 'Choose a weight from 100 to 900'],
  font: ['اكتب اسم خط أو أكثر بفاصلة بينها', 'Write the name of one or more fonts, with commas between them'],
  spacing: ['اكتب normal أو قيمة مثل 0.02em', 'Write normal or a value such as 0.02em'],
  shadow: ['اكتب none أو ظلًا مثل 0 1px 2px rgb(16 24 40/.06)', 'Write none or a shadow such as 0 1px 2px rgb(16 24 40/.06)'],
  line: ['اختر شكلًا', 'Choose a style'],
  time: ['اكتب مدة مثل 200ms', 'Write a time such as 200ms'],
  curve: ['اكتب ease-out أو cubic-bezier(.2,0,0,1)', 'Write ease-out or cubic-bezier(.2,0,0,1)'],
};

interface SizeRowProps extends RowProps {
  size: Size;
  variant: Variant | undefined;
  value: string;
}
/** A text that is taken over as soon as it is a value of its kind. */
function Typed({ t, size, value, label, hint, onChange }: { t: Words; size: Size; value: string; label: ReactNode; hint?: ReactNode; onChange: (value: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const isWrong = typed !== null && sizeValue(size, typed) === null;
  const unit = size.kind === 'time' ? 'ms' : size.kind === 'length' ? 'px' : '';
  const limits = size.least === undefined ? '' : t(`، من ${size.least} إلى ${size.most}${unit}`, `, from ${size.least} to ${size.most}${unit}`);
  return (
    <Field label={label} hint={hint} error={isWrong ? `${t(...answers[size.kind])}${limits}.` : undefined}>
      <TextInput dir="ltr" value={typed ?? value} onChange={text => { setTyped(text); const good = sizeValue(size, text); if (good !== null) onChange(good); }} onBlur={() => { if (!isWrong) setTyped(null); }} />
    </Field>
  );
}

/** The text face as three choices: Latin letters take the first family, Arabic ones the second, and what is missing in both comes from the others. */
function Families({ t, size, value, onChange }: { t: Words; size: Size; value: string; onChange: (value: string) => void }) {
  const [latin = '', arabic = '', ...rest] = value.split(',');
  const part = (label: string, now: string, put: (text: string) => string[], hint?: string) => <Typed t={t} size={size} value={now} label={label} hint={hint} onChange={text => onChange(put(text).join(','))} />;
  return (
    <>
      {part(t('خط الإنجليزية', 'English font'), latin, text => [text, arabic, ...rest])}
      {part(t('خط العربية', 'Arabic font'), arabic, text => [latin, text, ...rest], t('الملف لا يحمل خطوطًا: خط غير Poppins وIBM Plex Sans Arabic يجب أن تضيفه إلى صفحاتك.', 'The file brings no fonts: add any other font than Poppins and IBM Plex Sans Arabic to your pages yourself.'))}
      {part(t('الخطوط البديلة', 'Fallback fonts'), rest.join(','), text => [latin, arabic, text])}
    </>
  );
}

export const SizeRow = memo(function SizeRow({ t, name, size, variant, value, isChanged, follows, followers, onChange }: SizeRowProps) {
  const words = `${t(...size.words)}${variant ? `${t('، ', ', ')}${t(...variantWords[variant])}` : ''}`;
  const change = (text: string) => onChange(name, text);
  const choice = size.kind === 'weight' ? [100, 200, 300, 400, 500, 600, 700, 800, 900].map(one => ({ value: String(one), text: String(one) })) : size.kind === 'line' ? Object.entries(lineWords).map(([one, both]) => ({ value: one, text: t(...both) })) : null;
  return (
    <div className="te-token te-size" data-token={name}>
      <div>
        {size.name === 'font' ? <Families t={t} size={size} value={value} onChange={change} />
          : choice ? <Field label={words} hint={<code className="lz-ltr">{name}</code>}><Select items={choice} value={value} onChange={next => { if (next) change(next); }} /></Field>
            : <Typed t={t} size={size} value={value} label={words} hint={<code className="lz-ltr">{name}</code>} onChange={change} />}
      </div>
      {isChanged ? <IconButton icon="refresh" label={t(`أعد ${words}`, `Undo ${words}`)} onClick={() => onChange(name, null)} /> : null}
      <div className="te-under"><Relations t={t} follows={follows} followers={listOf(followers)} isChanged={isChanged} /></div>
    </div>
  );
});
