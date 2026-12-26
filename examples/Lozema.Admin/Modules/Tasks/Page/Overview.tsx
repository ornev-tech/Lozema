/** @jsxImportSource react */
import { Badge, Button, Combobox, DatePicker, Field, FormSection, MultiSelect, NumberInput, Select, Skeleton, TextInput, TimePicker } from '@lozema/react';
import { stringFormat } from '@serenity-is/corelib';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { ask, say, zone } from '../../Shared/page.tsx';
import { nameOf, nextStatuses, page, statusName } from '../client.ts';
import { DueText, number, PriorityMark, StatusBadge } from '../parts.tsx';
import type { Choice, Choices, FieldName, TaskForm } from './task.ts';
import { fieldId, fieldTitle, type EditedTask } from './useTask.ts';

/* The editor is heavy, and most tasks are only read. */
const RichTextEditor = lazy(async () => ({ default: (await import('./DescriptionEditor.tsx')).DescriptionEditor }));

const text = (key: string, ...values: string[]) => stringFormat(say(`Site.TaskPage.${key}`), ...values);

/** What the server cleaned before it was stored, see RichText.cs. No other HTML may come here. */
// oxlint-disable-next-line react/no-danger -- stored text that the server has cleaned
const StoredText = ({ html }: { html: string }) => <div className="lz-rich-text task-text" dir="auto" dangerouslySetInnerHTML={{ __html: html }} />;

function Description({ editing }: { editing: EditedTask }) {
  const { form, task, change, edition } = editing;
  const [isWriting, setWriting] = useState(false);
  if (!task.Rights.MayEdit) return form.Description ? <StoredText html={form.Description} /> : <p className="lz-soft">{text('NoDescription')}</p>;
  if (isWriting) return <Field id={fieldId('Description')} label={fieldTitle('Description')} className="lz-wide"><Suspense fallback={<Skeleton shape="record" />}><RichTextEditor key={edition} value={form.Description} onChange={html => change({ Description: html })} /></Suspense></Field>;
  return (
    <section className="lz-wide task-description" aria-labelledby="task-description">
      <h3 id="task-description" className="task-label">{fieldTitle('Description')}</h3>
      {form.Description ? <StoredText html={form.Description} /> : null}
      <Button size="sm" icon="edit" onClick={() => setWriting(true)}>{text(form.Description ? 'EditDescription' : 'AddDescription')}</Button>
    </section>
  );
}

/** The task as facts, for whoever may not change it. */
function Reading({ editing }: { editing: EditedTask }) {
  const { task: { Entity: task, People: people } } = editing;
  const names = (ids: number[] | undefined) => (ids?.length ? ids.map(id => people[id] ?? `#${id}`).join('، ') : null);
  const facts: [FieldName, ReactNode][] = [
    ['StatusId', <StatusBadge key="s" task={task} />], ['Priority', task.Priority === 'none' ? null : <PriorityMark key="p" priority={task.Priority} />], ['AssigneeId', task.AssigneeName], ['AssigneeIds', names(task.AssigneeIds)], ['ReviewerIds', names(task.ReviewerIds)],
    ['OwnerId', task.OwnerName], ['ProjectId', task.ProjectName], ['SectionId', task.SectionName], ['MilestoneId', task.MilestoneName], ['DueDate', task.DueDate ? <DueText key="d" task={task} /> : null],
    ['Progress', task.Progress ? `${number(task.Progress)}%` : null], ['Visibility', page.Visibilities[task.Visibility]], ['FollowerIds', names(task.FollowerIds)], ['Tags', task.Tags?.length ? task.Tags.map(tag => <Badge key={tag}>{tag}</Badge>) : null],
  ];
  return <><dl className="host-facts">{facts.filter(([, value]) => value).map(([field, value]) => <div key={field}><dt>{fieldTitle(field)}</dt><dd>{value}</dd></div>)}</dl><Description editing={editing} /></>;
}

const itemsOf = (all: readonly Choice[], id: number | null, name: string | undefined) => {
  const items = all.map(one => ({ value: String(one.Id), text: one.Name, detail: one.Code }));
  /* What is stored can be shown even when it is no longer offered. */
  return id === null || items.some(one => one.value === String(id)) ? items : [{ value: String(id), text: name ?? `#${id}`, detail: undefined }, ...items];
};
const numberOf = (value: string | null) => (value === null ? null : Number(value));

/** The fields of a task. The page and the panel show the same. */
export default function Overview({ editing }: { editing: EditedTask }) {
  const { form, task: { Entity: task, Rights: rights, People: people }, change, typed, errors, edition } = editing;
  const [choices, setChoices] = useState<Choices>();
  const mayEdit = rights.MayEdit;
  useEffect(() => {
    if (!mayEdit) return undefined;
    let isWanted = true;
    ask<Choices>('Tasks/Choices/List', { ProjectId: form.ProjectId }).then(found => { if (isWanted) setChoices(found); }, () => { /* The fields show what is stored, and saving says what is wrong. */ });
    return () => { isWanted = false; };
  }, [mayEdit, form.ProjectId]);
  if (!mayEdit) return <Reading editing={editing} />;

  const errorOf = (field: FieldName) => errors.find(error => error.fieldId === fieldId(field))?.message;
  const box = (field: FieldName, control: ReactNode, rest: { label?: string; required?: boolean; hint?: string; className?: string } = {}) => <Field id={fieldId(field)} label={fieldTitle(field)} error={errorOf(field)} {...rest}>{control}</Field>;
  const one = (field: 'ProjectId' | 'SectionId' | 'MilestoneId' | 'TeamId' | 'CategoryId', all: readonly Choice[] | undefined, name: string | undefined, also: Partial<TaskForm> = {}) =>
    <Combobox clearable items={itemsOf(all ?? [], form[field], name)} value={form[field] === null ? null : String(form[field])} onChange={value => change({ ...also, [field]: numberOf(value) })} />;
  const known = new Map([...Object.entries(people), ...(choices?.People ?? []).map(person => [String(person.UserId), person.Name] as const), [String(task.OwnerId), task.OwnerName], ...(task.AssigneeId ? [[String(task.AssigneeId), task.AssigneeName ?? ''] as const] : [])]);
  const everybody = [...known].map(([value, name]) => ({ value, text: name }));
  const some = (field: 'AssigneeIds' | 'ReviewerIds' | 'FollowerIds') => <MultiSelect disabled={!rights.MayAssign} items={everybody} value={form[field].map(String)} onChange={values => change({ [field]: values.map(Number).toSorted((a, b) => a - b) })} />;
  const time = (field: 'StartTime' | 'DueTime') => <TimePicker key={edition} value={form[field]} onChange={(value, wrong) => typed(field, value, wrong)} />;
  const date = (field: 'StartDate' | 'DueDate', hour: 'StartTime' | 'DueTime') => <DatePicker key={edition} value={form[field]} onChange={(value, wrong) => { typed(field, value, wrong); if (!value && !wrong) typed(hour, null, null); }} />;
  const otherZone = task.TimeZone && task.TimeZone !== zone ? text('InZone', task.TimeZone) : undefined;
  const visible = Object.entries(page.Visibilities).filter(([value]) => value === form.Visibility || (value === 'project' ? form.ProjectId !== null : value === 'team' ? form.TeamId !== null : true));
  return (
    <div className="host-fields">
      <FormSection title={text('Task')}>
        {box('Title', <TextInput dir="auto" maxLength={300} value={form.Title} onChange={Title => change({ Title })} />, { required: true, className: 'lz-wide' })}
        {box('StatusId', <Select required items={[{ value: String(task.StatusId), text: statusName(task) }, ...nextStatuses(task).map(status => ({ value: String(status.StatusId), text: nameOf(status) }))]} value={String(form.StatusId)} onChange={value => value && change({ StatusId: Number(value) })} />)}
        {box('Priority', <Select required items={Object.entries(page.Priorities).map(([value, name]) => ({ value: value as TaskForm['Priority'], text: name }))} value={form.Priority} onChange={value => value && change({ Priority: value })} />)}
        {box('DueDate', date('DueDate', 'DueTime'))}
        {form.DueDate ? box('DueTime', time('DueTime'), otherZone ? { hint: otherZone } : {}) : null}
        <Description editing={editing} />
      </FormSection>
      <FormSection title={text('People')}>
        {box('AssigneeId', <Combobox clearable disabled={!rights.MayAssign} items={everybody} value={form.AssigneeId === null ? null : String(form.AssigneeId)} onChange={value => change({ AssigneeId: numberOf(value) })} />)}
        {box('AssigneeIds', some('AssigneeIds'))}
        {box('ReviewerIds', some('ReviewerIds'))}
        {box('FollowerIds', some('FollowerIds'))}
        {box('OwnerId', <Combobox disabled={!rights.MayShare || !rights.MayAssign} items={everybody} value={String(form.OwnerId)} onChange={value => value && change({ OwnerId: Number(value) })} />)}
        {box('Visibility', <Select required disabled={!rights.MayShare} items={visible.map(([value, name]) => ({ value: value as TaskForm['Visibility'], text: name }))} value={form.Visibility} onChange={value => value && change({ Visibility: value })} />, rights.MayShare ? {} : { hint: text('OwnerShares') })}
      </FormSection>
      <FormSection title={text('Place')}>
        {box('ProjectId', one('ProjectId', choices?.Projects, task.ProjectName, { SectionId: null, MilestoneId: null }), task.ParentId ? { hint: text('WithParent') } : {})}
        {form.ProjectId === null ? null : <>{box('SectionId', one('SectionId', choices?.Sections, task.SectionName))}{box('MilestoneId', one('MilestoneId', choices?.Milestones, task.MilestoneName))}</>}
        {box('TeamId', one('TeamId', choices?.Teams, task.TeamArabicName))}
        {box('CategoryId', one('CategoryId', choices?.Categories, task.CategoryArabicName))}
        {box('Kind', <Select required items={Object.entries(page.Kinds).map(([value, name]) => ({ value, text: name }))} value={form.Kind} onChange={value => value && change({ Kind: value })} />)}
        {box('Tags', <TextInput dir="auto" value={form.Tags.join('، ')} onChange={value => change({ Tags: value.split(/[,،]\s*/) })} onBlur={() => change({ Tags: [...new Set(form.Tags.map(tag => tag.trim()).filter(Boolean))] })} />, { hint: text('TagsHint') })}
      </FormSection>
      <FormSection title={text('Work')}>
        {box('StartDate', date('StartDate', 'StartTime'))}
        {form.StartDate ? box('StartTime', time('StartTime'), otherZone ? { hint: otherZone } : {}) : null}
        {box('EstimatedMinutes', <NumberInput key={edition} min={0} max={16_000} decimals={2} value={form.EstimatedMinutes === null ? null : form.EstimatedMinutes / 60} onChange={(value, wrong) => typed('EstimatedMinutes', value === null ? null : Math.round(value * 60), wrong)} />, { label: text('InHours') })}
        {box('Progress', <NumberInput key={edition} min={0} max={100} decimals={0} value={form.Progress} onChange={(value, wrong) => typed('Progress', value ?? 0, wrong)} />)}
      </FormSection>
    </div>
  );
}
