/** @jsxImportSource react */
import { iconNames, search, type AnyIcon, type IconDrawing, type IconName } from '@lozema/core';
import { useId, useRef, useState } from 'react';
import { IconButton, PopoverButton, Select, TextInput, useFieldLink, useReader } from '../index';
import { useRoving } from '../shared/useRoving';
import { iconName, iconWords } from './iconWords';
import { useWords } from './words';

type Words = readonly [ar: string, en: string];
/** A group of `iconGroups` of `@lozema/core/icon-library`, or the own icons of a module. */
export interface IconPickerGroup<Name extends string = string> { readonly id: string; readonly title: Words; readonly icons: readonly (IconDrawing<Name> & { readonly words: Words })[] }

export interface IconPickerProps<More extends string = never> {
  value: IconName | NoInfer<More> | null;
  onChange: (value: IconName | NoInfer<More>) => void;
  /** Icons beside the 57. With them people can also choose a group. */
  groups?: readonly IconPickerGroup<More>[] | undefined;
  disabled?: boolean | undefined;
}

const BASE = 'base';
interface Choice<Name> { value: Name; icon: AnyIcon; words: Words; group: string }
const choicesOf = <More extends string>(groups: readonly IconPickerGroup<More>[]): Choice<IconName | More>[] => [
  ...iconNames.map(name => ({ value: name, icon: name, words: iconWords[name], group: BASE })),
  ...groups.flatMap(({ id, icons }) => icons.map(icon => ({ value: icon.name, icon, words: icon.words, group: id }))),
];

function IconList<More extends string>({ value, groups, onChoose }: { value: string | null; groups: readonly IconPickerGroup<More>[]; onChoose: (value: IconName | More) => void }) {
  const words = useWords();
  const at = useReader().language === 'ar' ? 0 : 1;
  const id = useId();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const list = useRef<HTMLDivElement>(null);
  const roving = useRoving(list);
  const all = choicesOf(groups).filter(one => group === 'all' || one.group === group).map(one => ({ ...one, title: iconName(one.words, at), also: one.words.join(' '), other: one.words[1 - at]!, detail: one.value }));
  const found = query.trim() ? search(all, query) : all;
  return (
    <div className="lz-icon-picker">
      <TextInput id={id} type="search" aria-label={words.findIcon} placeholder={words.findIcon} value={query} onChange={setQuery} />
      {groups.length ? <Select aria-label={words.iconGroup} value={group} onChange={next => setGroup(next!)} items={[{ value: 'all', text: words.allIcons }, { value: BASE, text: words.baseIcons }, ...groups.map(one => ({ value: one.id, text: one.title[at] }))]} /> : null}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the arrow keys of the buttons inside */}
      <div ref={list} {...roving} className="lz-icon-grid">
        {found.map(one => <IconButton key={one.value} icon={one.icon} label={one.title} aria-pressed={one.value === value} onClick={() => onChoose(one.value)} />)}
      </div>
      <output>{found.length ? '' : words.noIcon}</output>
    </div>
  );
}

/** One icon of the Lozema set, found by its Arabic or English name. */
export function IconPicker<More extends string = never>({ value, onChange, groups = [], disabled }: IconPickerProps<More>) {
  const words = useWords();
  const at = useReader().language === 'ar' ? 0 : 1;
  const newId = useId();
  const { aria, field } = useFieldLink();
  const id = aria.id ?? newId;
  const chosen = value === null ? undefined : choicesOf(groups).find(one => one.value === value);
  return (
    <span>
      {/* The name of the field and the chosen icon are both read out. */}
      <PopoverButton id={id} aria-labelledby={field ? `${field.labelId} ${id}` : undefined} aria-describedby={aria['aria-describedby']} icon={chosen?.icon} label={chosen ? iconName(chosen.words, at) : words.chooseIcon} heading={words.chooseIcon} disabled={disabled}>
        {close => <IconList value={value} groups={groups} onChoose={name => {
          onChange(name);
          close();
        }} />}
      </PopoverButton>
    </span>
  );
}
