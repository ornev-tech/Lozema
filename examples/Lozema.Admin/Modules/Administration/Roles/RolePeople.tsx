/** @jsxImportSource react */
import { Button, Callout, EmptyState, Field, Icon, IconButton, showToast, SidePanel, Skeleton, TextInput } from '@lozema/react';
import { Avatar, ItemList } from '@lozema/react/content';
import { RecordPicker } from '@lozema/react/record-picker';
import { formatNumber } from '@lozema/core';
import { stringFormat, type ListResponse } from '@serenity-is/corelib';
import { useEffect, useRef, useState } from 'react';
import { ask, reader, say } from '../../Shared/page.tsx';
import { usePasswordAgain } from '../../Shared/passwordAgain.tsx';
import type { Person, Role } from '../people.ts';

const PAGE = 20;
const TYPING_MS = 300;
const text = (key: string) => say(`Site.People.${key}`);
const name = (field: string) => say(`Db.Administration.User.${field}`);
const COLUMNS = ['UserId', 'Username', 'DisplayName', 'Email', 'RoleNames'];
const peopleOf = (request: object) => ask<ListResponse<Person>>('Administration/User/List', { Sort: ['DisplayName', 'UserId'], ColumnSelection: 'KeyOnly', IncludeColumns: COLUMNS, ...request });

const displayName = (person: Person) => <bdi>{person.DisplayName}</bdi>;
const username = (person: Person) => <bdi className="lz-ltr">{person.Username}</bdi>;

/** Who has a role. Adding and removing happen at once, without a Save button, and removing can be undone. */
export function RolePeople({ role, ownId, onClose, onChanged }: { role: Role; ownId: number; onClose: () => void; onChanged: () => void }) {
  const [words, setWords] = useState('');
  const [asked, setAsked] = useState({ words: '', take: PAGE, turn: 0 });
  const [answer, setAnswer] = useState<ListResponse<Person> | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isChoosing, setChoosing] = useState(false);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { withPassword, dialog } = usePasswordAgain();
  useEffect(() => () => clearTimeout(typing.current), []);
  useEffect(() => {
    let isHere = true;
    peopleOf({ RoleId: role.RoleId, ContainsText: asked.words.trim(), Take: asked.take }).then(
      found => { if (isHere) setAnswer(found); }, (error: Error) => { if (isHere) setProblem(error.message); });
    return () => { isHere = false; };
  }, [role.RoleId, asked]);

  const change = async (part: { Add?: number[]; Remove?: number[] }, done: string, undo?: () => void) => {
    setProblem(null);
    try {
      await withPassword(() => ask('Administration/UserRole/ChangePeople', { RoleId: role.RoleId, ...part }));
      setAsked(now => ({ ...now, turn: now.turn + 1 }));
      onChanged();
      showToast(done, undo ? { action: { text: text('Undo'), run: undo } } : undefined);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const give = (people: readonly Person[]) => change({ Add: people.map(person => person.UserId) }, stringFormat(text('RoleGiven'), formatNumber(people.length, reader)));
  const people = answer?.Entities ?? [];
  const total = answer?.TotalCount ?? 0;
  return (
    <SidePanel open width="34rem" title={stringFormat(text('RolePeople'), role.RoleName)} onClose={onClose}
      footer={<Button variant="main" icon="plus" onClick={() => setChoosing(true)}>{text('AddPeople')}</Button>}>
      <div className="host-fields">
        {problem ? <Callout tone="danger" title={problem} announce /> : null}
        <Field label={text('Search')}><TextInput type="search" start={<Icon name="search" />} placeholder={text('PeopleHint')} value={words}
          onChange={next => { setWords(next); clearTimeout(typing.current); typing.current = setTimeout(() => setAsked(now => ({ ...now, words: next, take: PAGE })), TYPING_MS); }} /></Field>
        {answer === null ? (problem ? null : <Skeleton />) : total === 0 ? <EmptyState kind={asked.words ? 'noResults' : 'noData'} level={3} title={text(asked.words ? 'NobodyFound' : 'NobodyYet')} /> : (
          <ItemList label={stringFormat(text('RolePeople'), role.RoleName)} items={people.map(person => ({
            id: String(person.UserId),
            media: <Avatar name={person.DisplayName} />,
            title: person.DisplayName,
            text: person.UserId === ownId ? text('You') : <bdi className="lz-ltr">{person.Email || person.Username}</bdi>,
            actions: person.UserId === ownId ? null : <IconButton icon="x" label={stringFormat(text('TakeRole'), person.DisplayName)}
              onClick={() => void change({ Remove: [person.UserId] }, stringFormat(text('RoleTaken'), person.DisplayName), () => void give([person]))} />,
          }))} />
        )}
        {total > people.length ? <Button onClick={() => setAsked(now => ({ ...now, take: now.take + PAGE }))}>{text('ShowMore')} <bdi className="lz-num">({formatNumber(total - people.length, reader)})</bdi></Button> : null}
      </div>
      <RecordPicker<Person>
        open={isChoosing}
        title={stringFormat(text('ChoosePeople'), role.RoleName)}
        placeholder={text('PeopleHint')}
        columns={[
          { id: 'name', title: name('DisplayName'), show: displayName },
          { id: 'username', title: name('Username'), show: username },
          { id: 'roles', title: text('Role'), show: person => person.RoleNames?.split('\n').join(reader.language === 'ar' ? '، ' : ', ') },
        ]}
        onLoad={async ({ search, skip, take }) => {
          const { Entities = [], TotalCount = 0 } = await peopleOf({ WithoutRoleId: role.RoleId, ContainsText: search, Skip: skip, Take: take });
          return { records: Entities, total: TotalCount };
        }}
        keyOf={person => String(person.UserId)}
        nameOf={person => person.DisplayName}
        blocked={person => (person.UserId === ownId ? text('You') : undefined)}
        onChoose={chosen => { setChoosing(false); void give(chosen); }}
        onClose={() => setChoosing(false)}
      />
      {dialog}
    </SidePanel>
  );
}
