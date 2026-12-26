/** @jsxImportSource react */
import { search } from '@lozema/core';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { FileList, type SavedFile } from '../../content/lists';
import { Avatar } from '../../content/people';
import { Button, Callout, ConfirmDialog, Field, FileUpload, RelativeTime, TextArea, type FileUploadProps, type UploadedFile } from '../../index';
import { mentioned, mentionPieces, typedMention, type Mentionable } from './mentions';
import { useWords } from './words';

export interface Comment {
  id: string;
  author: { name: string; image?: string | undefined };
  /** The moment, `2026-12-22T10:30:00Z`. */
  at: string;
  /** Plain text. It is never read as HTML. */
  text: string;
  edited?: boolean | undefined;
  /** Written by the person who is signed in, who may edit it. The server checks that again. */
  own?: boolean | undefined;
  replies?: readonly Comment[] | undefined;
  /** Taken back. Its text and files are not shown, its author, time and answers stay. */
  deleted?: boolean | undefined;
  files?: readonly SavedFile[] | undefined;
}
export interface NewComment {
  text: string;
  /** The comment that is answered. */
  replyTo: string | null;
  /** The ids of the people who are named in it. */
  mentions: string[];
  /** What `attach.upload` answered for each file. */
  files: unknown[];
}
export interface CommentThreadProps {
  /** The oldest first. */
  comments: readonly Comment[];
  /** Those who can be mentioned with an `@`. */
  people?: readonly Mentionable[] | undefined;
  /** Without it, the thread can only be read. When the promise fails, the text stays in the field. */
  onAdd?: ((comment: NewComment) => Promise<unknown>) | undefined;
  onEdit?: ((id: string, change: Omit<NewComment, 'replyTo' | 'files'>) => Promise<unknown>) | undefined;
  /** Takes an own comment back, after a question. The server keeps what was said if the rules of the record ask for it. */
  onDelete?: ((id: string) => Promise<unknown>) | undefined;
  /** Files can be added to a new comment or an answer. Each is sent when it is chosen, as in `FileUpload`. */
  attach?: Pick<FileUploadProps<unknown>, 'accept' | 'maxSize' | 'maxFiles' | 'upload'> | undefined;
  maxLength?: number | undefined;
}
const MOST_PEOPLE = 6;

interface WriterProps {
  label: string;
  start?: string | undefined;
  action: string;
  people: readonly Mentionable[];
  maxLength: number;
  isFocused?: boolean | undefined;
  attach?: CommentThreadProps['attach'];
  onSend: (text: string, mentions: string[], files: unknown[]) => Promise<unknown>;
  onCancel?: (() => void) | undefined;
}

function Writer({ label, start = '', action, people, maxLength, isFocused = false, attach, onSend, onCancel }: WriterProps) {
  const words = useWords();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(start);
  const [cursor, setCursor] = useState(-1);
  const [active, setActive] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const [isFailed, setFailed] = useState(false);
  /* `round` gives a sent comment's files away and starts with none. */
  const [{ round, isOpen, files }, setAttached] = useState<{ round: number; isOpen: boolean; files: readonly UploadedFile[] }>({ round: 0, isOpen: false, files: [] });
  const done = files.filter(file => file.state === 'done');
  /* A file alone says enough. */
  const canSend = (text.trim() !== '' || done.length > 0) && text.length <= maxLength && !files.some(file => file.state === 'uploading');
  const area = () => box.current?.querySelector('textarea');
  useEffect(() => {
    if (!isFocused) return;
    const field = box.current?.querySelector('textarea');
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [isFocused]);

  const typed = cursor < 0 ? null : typedMention(text, cursor);
  const shown = !typed ? [] : typed.query ? search(people.map(person => ({ person, title: person.name })), typed.query).map(one => one.person).slice(0, MOST_PEOPLE) : people.slice(0, MOST_PEOPLE);
  /* The name is complete already. */
  const list = typed && shown.some(person => person.name === typed.query) ? [] : shown;
  const at = Math.min(active, list.length - 1);

  const mention = (person: Mentionable) => {
    if (!typed) return;
    const next = `${text.slice(0, typed.from)}@${person.name} ${text.slice(cursor).replace(/^ /, '')}`;
    const place = typed.from + person.name.length + 2;
    setText(next);
    setCursor(-1);
    requestAnimationFrame(() => {
      area()?.focus();
      area()?.setSelectionRange(place, place);
    });
  };
  const send = async () => {
    if (!canSend || isBusy) return;
    setBusy(true);
    setFailed(false);
    try {
      await onSend(text.trim(), mentioned(text, people), done.map(file => file.result));
      setText('');
      setAttached({ round: round + 1, isOpen: false, files: [] });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const keys = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    const person = list[at];
    if (person && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) setActive((at + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length);
    else if (person && (event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey) mention(person);
    else if (person && event.key === 'Escape') setCursor(-1);
    else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void send();
    else if (event.key === 'Escape' && onCancel && text === start) onCancel();
    else return;
    event.preventDefault();
    /* Escape closes the names, not the dialog around them. */
    event.stopPropagation();
  };
  return (
    <div ref={box} className="lz-comment-writer">
      <Field label={label} hint={people.length ? words.mention : undefined}>
        <TextArea value={text} rows={2} maxLength={maxLength} aria-autocomplete={people.length ? 'list' : undefined} aria-controls={list.length ? id : undefined} aria-activedescendant={list.length ? `${id}-${at}` : undefined}
          onChange={next => {
            setText(next);
            setCursor(area()?.selectionStart ?? -1);
            setActive(0);
          }}
          onBlur={() => setCursor(-1)}
          onKeyDown={keys}
        />
      </Field>
      {list.length ? (
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a select cannot belong to a field that takes any text
        <div role="listbox" id={id} aria-label={words.people} className="lz-comment-people">
          {list.map((person, index) => (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus, jsx-a11y/prefer-tag-over-role -- the field keeps the focus and has the keys
            <div key={person.id} id={`${id}-${index}`} role="option" aria-selected={index === at} className="lz-item" onPointerDown={event => event.preventDefault()} onClick={() => mention(person)}><Avatar name={person.name} /><bdi>{person.name}</bdi></div>
          ))}
        </div>
      ) : null}
      {attach && isOpen ? <Field label={words.files} group><FileUpload key={round} {...attach} multiple onChange={next => setAttached({ round, isOpen, files: next })} /></Field> : null}
      {isFailed ? <Callout tone="danger" title={words.notSent} announce /> : null}
      <p className="lz-comment-buttons">
        <Button variant="main" size="sm" busy={isBusy} disabled={!canSend} onClick={() => void send()}>{action}</Button>
        {attach && !isOpen ? <Button variant="quiet" size="sm" icon="file" onClick={() => setAttached({ round, isOpen: true, files })}>{words.attach}</Button> : null}
        {onCancel ? <Button size="sm" onClick={onCancel}>{words.cancel}</Button> : null}
      </p>
    </div>
  );
}

/** What people say about a record, with answers one level deep. */
export function CommentThread({ comments, people = [], onAdd, onEdit, onDelete, attach, maxLength = 2000 }: CommentThreadProps) {
  const words = useWords();
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<{ id: string; kind: 'reply' | 'edit' } | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const back = useRef<string | null>(null);
  /* The field goes away, so the focus returns to the button that brought it. */
  useEffect(() => {
    if (open || !back.current) return;
    [...(root.current?.querySelectorAll<HTMLElement>('[data-opens]') ?? [])].find(button => button.dataset['opens'] === back.current)?.focus();
    back.current = null;
  }, [open]);
  const start = (id: string, kind: 'reply' | 'edit') => setOpen({ id, kind });
  const close = () => {
    back.current = open ? `${open.kind}-${open.id}` : null;
    setOpen(null);
  };
  const show = (comment: Comment, replyTo: Comment) => {
    const { id, author, at, text, edited, own, deleted, files = [], replies = [] } = comment;
    const isOpen = (kind: 'reply' | 'edit') => open?.id === id && open.kind === kind;
    return (
      <li key={id}>
        <article className="lz-comment" aria-label={author.name}>
          <Avatar name={author.name} image={author.image} />
          <div>
            <p className="lz-comment-head"><strong><bdi>{author.name}</bdi></strong> <span className="lz-muted"><RelativeTime value={at} />{edited && !deleted ? ` · ${words.edited}` : null}</span></p>
            {deleted ? <p className="lz-muted">{words.gone}</p> : isOpen('edit') && onEdit ? (
              <Writer label={words.editOwn} start={text} action={words.save} people={people} maxLength={maxLength} isFocused onCancel={close} onSend={async (next, mentions) => {
                await onEdit(id, { text: next, mentions });
                close();
              }} />
            ) : <p className="lz-comment-text" dir="auto">{mentionPieces(text, people).map((piece, index) => (piece.person ? <strong key={index} className="lz-comment-name"><bdi>{piece.text}</bdi></strong> : piece.text))}</p>}
            {deleted ? null : <FileList label={words.files} files={files} />}
            {!deleted && (onAdd || (own && (onEdit || onDelete))) && !isOpen('edit') ? (
              <p className="lz-comment-buttons">
                {onAdd ? <Button variant="quiet" size="sm" data-opens={`reply-${id}`} aria-label={words.replyTo.replace('#', author.name)} onClick={() => start(id, 'reply')}>{words.reply}</Button> : null}
                {own && onEdit ? <Button variant="quiet" size="sm" data-opens={`edit-${id}`} aria-label={words.editOwn} onClick={() => start(id, 'edit')}>{words.edit}</Button> : null}
                {own && onDelete ? <Button variant="quiet" size="sm" aria-label={words.removeOwn} onClick={() => setAsked(id)}>{words.remove}</Button> : null}
              </p>
            ) : null}
            {isOpen('reply') && onAdd ? (
              <Writer label={words.writeReply.replace('#', author.name)} action={words.reply} people={people} maxLength={maxLength} isFocused attach={attach} onCancel={close} onSend={async (next, mentions, sent) => {
                await onAdd({ text: next, replyTo: replyTo.id, mentions, files: sent });
                close();
              }} />
            ) : null}
          </div>
        </article>
        {replies.length ? <ol>{replies.map(reply => show(reply, replyTo))}</ol> : null}
      </li>
    );
  };
  return (
    <section ref={root} className="lz-comments" aria-label={words.comments}>
      {comments.length ? <ol>{comments.map(comment => show(comment, comment))}</ol> : <p className="lz-muted">{words.none}</p>}
      {onAdd ? <Writer label={words.write} action={words.add} people={people} maxLength={maxLength} attach={attach} onSend={(text, mentions, files) => onAdd({ text, replyTo: null, mentions, files })} /> : null}
      {onDelete ? (
        <ConfirmDialog open={asked !== null} title={words.removeAsk} confirmText={words.remove} danger onCancel={() => setAsked(null)} onConfirm={async () => {
          if (asked !== null) await onDelete(asked);
          setAsked(null);
        }}>{words.removeText}</ConfirmDialog>
      ) : null}
    </section>
  );
}
