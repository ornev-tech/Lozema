/** @jsxImportSource react */
import { formatDate, formatNumber, formatPercent, normalize } from '@lozema/core';
import { useEffect, useEffectEvent, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { AttachmentStorage } from '../attachments/storage';
import { useAttachments } from '../attachments/useAttachments';
import { announce, Button, Callout, Checkbox, CloseButton, ConfirmDialog, Dialog, EmptyState, Field, Icon, IconButton, isAccepted, MenuButton, SegmentedControl, Skeleton, TextInput, useReader, useTexts, type MenuAction } from '../index';
import { pullIn, type Pulled } from '../planning/pull';
import { classes } from '../shared/styles';
import { FolderIcon } from './FolderIcon';
import { MoveDialog } from './MoveDialog';
import { Path } from './Path';
import type { FileEntry, FileStorage } from './storage';
import { useFolder } from './useFolder';
import { useWords } from './words';

export type FileView = 'list' | 'cards';
export interface FileManagerProps {
  /** Whose files they are, such as "Files of the project". */
  label: string;
  /** Where the files are kept: `serverFiles`, or functions of your own. Another `key` for another storage. */
  storage: FileStorage;
  /** The name of the top. */
  root?: string | undefined;
  /** As in the `accept` of a file input: `.pdf,image/*`. The server checks the content again. */
  accept?: string | undefined;
  /** In bytes. */
  maxSize?: number | undefined;
  /** How it starts. */
  view?: FileView | undefined;
  /** A file was pressed, for example to show it with `DocumentViewer`. Without it the file is downloaded. */
  onOpen?: ((file: FileEntry) => void) | undefined;
}
const KB = 1024;
type SortBy = 'name' | 'size' | 'changedAt';
type Asked = { kind: 'folder' } | { kind: 'rename' | 'move' | 'remove'; entries: readonly FileEntry[] };
const may = (entry: FileEntry, right: 'download' | 'rename' | 'move' | 'remove') => entry.can?.[right] !== false;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : '');

/** Folders and files on the server: look around, upload, rename, move and delete, with a mouse, a finger or the keyboard. */
export function FileManager({ label, storage, root, accept, maxSize, view: firstView = 'list', onOpen }: FileManagerProps) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const collator = new Intl.Collator(reader.language, { numeric: true, sensitivity: 'base' });
  const box = useRef<HTMLElement>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [view, setView] = useState(firstView);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ by: SortBy; isDown: boolean }>({ by: 'name', isDown: false });
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [asked, setAsked] = useState<Asked | null>(null);
  const [name, setName] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isOver, setOver] = useState(false);
  const [pull, setPull] = useState<{ ids: readonly string[]; x: number; y: number; over: string | null } | null>(null);
  const { content, isLoading, error, reload } = useFolder(storage, folder);
  const top = root ?? words.root;
  const here = content?.path.at(-1)?.name ?? top;
  const entries = content?.entries ?? [];

  /* ---------- uploads: each file goes to the folder that was open when it was chosen ---------- */
  const goesTo = useRef(new WeakMap<File, string | null>());
  const queue: AttachmentStorage = {
    list: () => Promise.resolve([]),
    upload: async (file, tools) => ({ ...(await storage.upload(file, goesTo.current.get(file) ?? null, tools)), name: file.name, size: file.size, type: file.type }),
    address: () => '',
  };
  const sent = useRef(0);
  const { uploads, add, drop, again } = useAttachments(queue, { failedText: texts.uploadFailed, uploadedText: texts.uploaded, onChange: done => {
    if (done.length > sent.current) reload();
    sent.current = done.length;
  } });
  const sizeOf = (bytes: number) => (bytes < KB ? `${formatNumber(bytes, reader)} ${words.bytes}` : bytes < (KB * KB) / 2 ? `${formatNumber(Math.ceil(bytes / KB), reader)} ${words.kilobytes}` : `${formatNumber(bytes / KB / KB, reader, { maximumFractionDigits: 1 })} ${texts.megabytes}`);
  const choose = (files: readonly File[]) => {
    for (const file of files) goesTo.current.set(file, folder);
    add(files.map(file => ({ file, error: !isAccepted(file, accept) ? texts.wrongType : !file.size ? words.isEmpty : maxSize !== undefined && file.size > maxSize ? texts.tooBig.replace('#', sizeOf(maxSize)) : null })));
  };
  const canAdd = content?.can.addFiles === true && error === null;

  /* ---------- what is shown ---------- */
  const wanted = normalize(query);
  const order = (a: FileEntry, b: FileEntry) => {
    /* Folders come first, whatever the order. */
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
    const by = sort.by === 'size' ? (a.size ?? 0) - (b.size ?? 0) : sort.by === 'changedAt' ? (a.changedAt ?? '').localeCompare(b.changedAt ?? '') : 0;
    return (by || collator.compare(a.name, b.name)) * (sort.isDown ? -1 : 1);
  };
  const shown = entries.filter(entry => !wanted || normalize(entry.name).includes(wanted)).toSorted(order);
  const picked = shown.filter(entry => chosen.has(entry.id));
  const nameOf = (some: readonly FileEntry[]) => (some.length === 1 ? `“${some[0]!.name}”`.replaceAll(/[“”]/gu, mark => (reader.language === 'ar' ? (mark === '“' ? '«' : '»') : mark)) : formatNumber(some.length, reader));
  const go = (next: string | null) => {
    setFolder(next);
    setChosen(new Set());
    setQuery('');
    setProblem(null);
    if (error !== null && next === folder) reload();
  };
  /* The button that was pressed goes with its folder, so the focus moves to the place where the reader is now. */
  const arrived = useRef<string | null>(null);
  useEffect(() => {
    if (isLoading || arrived.current === null) return;
    const from = arrived.current;
    arrived.current = null;
    if (box.current?.contains(document.activeElement) && document.activeElement !== box.current) return;
    (box.current?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(from)}"] .lz-fm-name`) ?? box.current?.querySelector<HTMLElement>('.lz-fm-name') ?? box.current)?.focus();
  }, [isLoading]);
  const openFolder = (next: string | null, text: string) => {
    /* Going up, the folder that was left has the focus. */
    arrived.current = folder ?? '';
    go(next);
    announce(text);
  };

  /* ---------- changes ---------- */
  const ask = (next: Asked, first = '') => {
    setProblem(null);
    setName(first);
    setAsked(next);
  };
  const close = () => {
    setAsked(null);
    setProblem(null);
  };
  /** Runs one change for each entry. What does not work is named and stays chosen. */
  const run = async (some: readonly FileEntry[], change: (entry: FileEntry) => Promise<unknown>, done: string) => {
    setBusy(true);
    const failed: { entry: FileEntry; reason: string }[] = [];
    for (const entry of some) {
      try {
        // oxlint-disable-next-line no-await-in-loop -- one after the other, so that a folder and what moves into it do not meet
        await change(entry);
      } catch (reason) {
        failed.push({ entry, reason: messageOf(reason) });
      }
    }
    setBusy(false);
    const reasons = [...new Set(failed.map(one => one.reason).filter(Boolean))].join('. ');
    const text = failed.length === 1 && some.length === 1 ? reasons : failed.length ? `${words.some.replace('#', failed.map(one => one.entry.name).join(reader.language === 'ar' ? '، ' : ', '))}. ${reasons}` : null;
    setProblem(text);
    setChosen(new Set(failed.map(one => one.entry.id)));
    if (failed.length < some.length) reload();
    if (text === null) announce(done);
    return text === null;
  };
  const move = (some: readonly FileEntry[], to: string | null, toName: string) => run(some, entry => storage.move(entry, to), words.moved.replace('#', nameOf(some)).replace('*', toName));
  const submitName = async () => {
    const text = name.trim();
    if (!text || isBusy || !asked) return;
    if (asked.kind === 'folder') {
      setBusy(true);
      try {
        await storage.addFolder(text, folder);
        announce(words.created.replace('#', text));
        reload();
        close();
      } catch (reason) {
        setProblem(messageOf(reason));
      }
      setBusy(false);
    } else if (asked.kind === 'rename' && (text === asked.entries[0]!.name || await run(asked.entries, entry => storage.rename(entry, text), words.renamed.replace('#', nameOf(asked.entries))))) close();
  };
  const openFile = async (entry: FileEntry, isDownload: boolean) => {
    if (!isDownload && onOpen) {
      onOpen(entry);
      return;
    }
    setProblem(null);
    try {
      const link = document.createElement('a');
      link.href = await storage.address(entry, 'download');
      link.download = entry.name;
      link.click();
    } catch (reason) {
      setProblem(messageOf(reason));
    }
  };
  const press = (entry: FileEntry) => (entry.isFolder ? openFolder(entry.id, entry.name) : void openFile(entry, false));

  const folderName = (id: string) => entries.find(entry => entry.id === id)?.name ?? content?.path.find(one => one.id === id)?.name ?? top;

  /* ---------- pulling entries into a folder ---------- */
  const moving = (id: string) => (chosen.has(id) ? picked : entries.filter(entry => entry.id === id)).filter(entry => may(entry, 'move'));
  const take = useEffectEvent((target: Element): readonly string[] | null => {
    if (target.closest('.lz-check, .lz-fm-more') || asked || isBusy) return null;
    const id = target.closest<HTMLElement>('[data-entry]')?.dataset.entry;
    const some = id === undefined ? [] : moving(id);
    return some.length ? some.map(entry => entry.id) : null;
  });
  /* The folder under the last place of the hand, which may not be drawn yet. */
  const last = useRef<string | null>(null);
  const pulled = useEffectEvent((ids: readonly string[], { x, y }: Pulled) => {
    const over = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-folder]')?.dataset.folder;
    last.current = over === undefined || ids.includes(over) || over === (folder ?? '') ? null : over;
    setPull({ ids, x: reader.language === 'ar' ? window.innerWidth - x : x, y, over: last.current });
  });
  const dropped = useEffectEvent((ids: readonly string[], isDropped: boolean) => {
    const over = last.current;
    last.current = null;
    setPull(null);
    if (isDropped && over !== null) void move(entries.filter(entry => ids.includes(entry.id)), over || null, folderName(over));
  });
  useEffect(() => (box.current ? pullIn<readonly string[]>(box.current, { take: target => take(target), onPull: (ids, by) => pulled(ids, by), onEnd: (ids, isDropped) => dropped(ids, isDropped) }) : undefined), []);

  /* ---------- parts ---------- */
  const actionsOf = (entry: FileEntry): MenuAction[] => [
    { text: words.openIt, onSelect: () => press(entry) },
    ...(!entry.isFolder && may(entry, 'download') ? [{ text: words.downloadIt, icon: 'download' as const, onSelect: () => void openFile(entry, true) }] : []),
    ...(may(entry, 'rename') ? [{ text: words.rename, icon: 'edit' as const, onSelect: () => ask({ kind: 'rename', entries: [entry] }, entry.name) }] : []),
    ...(may(entry, 'move') ? [{ text: words.move, onSelect: () => ask({ kind: 'move', entries: [entry] }) }] : []),
    ...(may(entry, 'remove') ? [{ text: words.remove, icon: 'trash' as const, danger: true, onSelect: () => ask({ kind: 'remove', entries: [entry] }) }] : []),
  ];
  const tick = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const tickBox = (entry: FileEntry) => <Checkbox label={<span className="lz-sr">{words.select.replace('#', entry.name)}</span>} checked={chosen.has(entry.id)} onChange={() => tick(entry.id)} />;
  const mark = (entry: FileEntry): ReactNode => (entry.isFolder ? <FolderIcon /> : entry.thumbnail ? <img src={entry.thumbnail} alt="" loading="lazy" decoding="async" draggable={false} /> : <Icon name={entry.type?.startsWith('image/') ? 'image' : 'file'} />);
  const nameButton = (entry: FileEntry) => <button type="button" className="lz-fm-name" title={entry.name} aria-label={(entry.isFolder || onOpen ? words.open : words.download).replace('#', entry.name)} disabled={!entry.isFolder && !onOpen && !may(entry, 'download')} onClick={() => press(entry)}><bdi className="lz-clip">{entry.name}</bdi></button>;
  const more = (entry: FileEntry) => <span className="lz-fm-more"><MenuButton iconOnly size="sm" icon="more" label={words.actions.replace('#', entry.name)} items={actionsOf(entry)} /></span>;
  const place = (entry: FileEntry) => ({ 'data-entry': entry.id, 'data-folder': entry.isFolder ? entry.id : undefined, className: classes(chosen.has(entry.id) && 'lz-fm-chosen', pull?.over === entry.id && 'lz-fm-target', pull?.ids.includes(entry.id) && 'lz-fm-pulled') || undefined });
  const head = (by: SortBy, text: string) => (
    <th scope="col" aria-sort={sort.by === by ? (sort.isDown ? 'descending' : 'ascending') : undefined} className={by === 'name' ? undefined : `lz-fm-${by}`}>
      <button type="button" onClick={() => setSort({ by, isDown: sort.by === by && !sort.isDown })}>{text}{sort.by === by ? <Icon name={sort.isDown ? 'down' : 'up'} /> : null}</button>
    </th>
  );
  const isAll = shown.length > 0 && picked.length === shown.length;
  /* Where nothing can be moved or deleted, there is nothing to choose for. */
  const canPick = entries.some(entry => may(entry, 'move') || may(entry, 'remove'));
  const list = () => (
    <table className="lz-fm-table">
      <caption className="lz-sr">{here}</caption>
      <thead>
        <tr>
          {canPick ? <th scope="col" className="lz-fm-tick"><Checkbox label={<span className="lz-sr">{words.selectAll}</span>} checked={isAll} mixed={picked.length > 0 && !isAll} disabled={!shown.length} onChange={isOn => setChosen(new Set(isOn ? shown.map(entry => entry.id) : []))} /></th> : null}
          {head('name', words.name)}
          {head('size', words.size)}
          {head('changedAt', words.changed)}
          <td className="lz-fm-end" aria-hidden="true" />
        </tr>
      </thead>
      <tbody>
        {shown.map(entry => (
          <tr key={entry.id} {...place(entry)}>
            {canPick ? <td className="lz-fm-tick">{tickBox(entry)}</td> : null}
            <th scope="row"><span className="lz-fm-entry"><span className="lz-fm-mark">{mark(entry)}</span>{nameButton(entry)}</span></th>
            <td className="lz-fm-size"><bdi className="lz-num">{entry.isFolder ? words.folder : entry.size === undefined ? '–' : sizeOf(entry.size)}</bdi></td>
            <td className="lz-fm-changedAt">{entry.changedAt ? <bdi className="lz-num">{formatDate(entry.changedAt, reader)}</bdi> : '–'}{entry.changedBy ? <bdi className="lz-muted">{entry.changedBy}</bdi> : null}</td>
            <td className="lz-fm-end">{more(entry)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const cards = () => (
    <ul className="lz-fm-cards" aria-label={here}>
      {shown.map(entry => (
        <li key={entry.id} {...place(entry)}>
          {canPick ? tickBox(entry) : null}{more(entry)}
          <span className="lz-fm-picture">{mark(entry)}</span>
          {nameButton(entry)}
          <bdi className="lz-muted lz-num">{entry.isFolder ? words.folder : entry.size === undefined ? '–' : sizeOf(entry.size)}</bdi>
        </li>
      ))}
    </ul>
  );
  const body = () => {
    if (error !== null) return <Callout tone="danger" title={words.notLoaded} announce actions={<><Button size="sm" icon="refresh" onClick={reload}>{texts.tryAgain}</Button>{folder === null ? null : <Button size="sm" onClick={() => openFolder(null, top)}>{top}</Button>}</>}>{error}</Callout>;
    if (!content) return <><output className="lz-sr">{words.loading}</output><Skeleton count={5} /></>;
    if (!shown.length) return query ? <EmptyState kind="noResults" level={3} title={words.noHits} text={words.noHitsText.replace('#', query)} /> : <EmptyState kind="noData" level={3} title={words.empty} text={canAdd ? words.emptyAdd : words.emptyRead} />;
    return view === 'list' ? list() : cards();
  };
  const isFiles = (event: DragEvent) => canAdd && event.dataTransfer.types.includes('Files');
  const removing = asked?.kind === 'remove' ? asked.entries : [];
  const pulledEntries = pull ? entries.filter(entry => pull.ids.includes(entry.id)) : [];
  const [movable, removable] = [picked.filter(entry => may(entry, 'move')), picked.filter(entry => may(entry, 'remove'))];
  return (
    <section ref={box} className="lz-fm" aria-label={label} aria-busy={isLoading || isBusy || undefined} tabIndex={-1}>
      <div className={classes('lz-fm-area', isOver && 'lz-fm-over')}
        onDragOver={event => {
          if (!isFiles(event)) return;
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setOver(false); }}
        onDrop={event => {
          if (!isFiles(event)) return;
          event.preventDefault();
          setOver(false);
          choose([...event.dataTransfer.files]);
        }}
      >
        <div className="lz-fm-bar">
          <TextInput type="search" clearable aria-label={words.search} placeholder={words.search} value={query} onChange={setQuery} />
          <SegmentedControl label={words.view} value={view} onChange={setView} items={[{ value: 'list', text: words.list, icon: 'list', iconOnly: true }, { value: 'cards', text: words.cards, icon: 'cards', iconOnly: true }]} />
          <span className="lz-fm-adds">
            {content?.can.addFolders ? <Button icon="plus" onClick={() => ask({ kind: 'folder' })}>{words.newFolder}</Button> : null}
            {canAdd ? (
              <label className="lz-btn lz-btn-main lz-btn-file">
                <Icon name="upload" />
                <span>{words.upload}</span>
                <input type="file" className="lz-sr" accept={accept} multiple onChange={event => {
                  choose([...(event.target.files ?? [])]);
                  /* so that the same file can be chosen again */
                  event.target.value = '';
                }} />
              </label>
            ) : null}
          </span>
        </div>
        <Path path={content?.path ?? []} root={top} onOpen={next => openFolder(next, folderName(next ?? ''))} />
        {picked.length ? (
          <div className="lz-fm-picked">
            <output>{words.selected.replace('#', formatNumber(picked.length, reader))}</output>
            {movable.length ? <Button size="sm" disabled={isBusy} onClick={() => ask({ kind: 'move', entries: movable })}>{words.move}</Button> : null}
            {removable.length ? <Button size="sm" variant="danger" icon="trash" disabled={isBusy} onClick={() => ask({ kind: 'remove', entries: removable })}>{words.remove}</Button> : null}
            <Button size="sm" variant="quiet" onClick={() => setChosen(new Set())}>{words.clear}</Button>
          </div>
        ) : null}
        {problem !== null && asked === null ? <Callout tone="danger" title={problem} announce /> : null}
        {uploads.length ? (
          <ul className="lz-files" aria-label={words.uploads}>
            {uploads.map(({ id, file, state, progress, error: reason }) => (
              <li key={id}>
                <Icon name="file" />
                <bdi className="lz-clip">{file.name}</bdi>
                <span className="lz-file-tools">
                  {state === 'failed' ? <IconButton icon="refresh" label={texts.uploadAgain.replace('#', file.name)} onClick={() => again(id)} /> : null}
                  <IconButton icon="x" label={(reason ? texts.removeItem : texts.stopUpload).replace('#', file.name)} onClick={() => {
                    drop(id);
                    box.current?.focus();
                  }} />
                </span>
                {reason ? <span className="lz-field-error"><Icon name="stop" /><span>{reason}</span></span> : (
                  <>
                    <div className="lz-bar" aria-hidden="true" style={{ '--lz-value': `${progress * 100}%` }} />
                    <progress className="lz-sr" aria-label={file.name} max={100} value={Math.round(progress * 100)} aria-valuetext={formatPercent(progress, reader)} />
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="lz-fm-body">{body()}</div>
        <output className="lz-sr">{query && shown.length ? words.shown.replace('#', formatNumber(shown.length, reader)) : ''}</output>
        {isOver ? <p className="lz-fm-drop" aria-hidden="true"><Icon name="upload" />{words.drop.replace('#', here)}</p> : null}
        {pull ? <p className="lz-fm-ghost" aria-hidden="true" style={{ '--lz-min': `${pull.x}px`, '--lz-row': `${pull.y}px` }}>{(pull.over === null ? words.movingNowhere : words.moving).replace('#', nameOf(pulledEntries)).replace('*', pull.over === null ? '' : folderName(pull.over))}</p> : null}
      </div>
      <Dialog open={asked?.kind === 'folder' || asked?.kind === 'rename'} size="sm" title={asked?.kind === 'folder' ? words.newFolder : words.rename} onClose={close} onSubmit={submitName} footer={<><Button type="submit" variant="main" busy={isBusy}>{asked?.kind === 'folder' ? words.create : words.save}</Button><CloseButton /></>}>
        <Field label={asked?.kind === 'folder' ? words.folderName : words.newName} error={problem} required><TextInput value={name} maxLength={200} dir="auto" onChange={setName} /></Field>
      </Dialog>
      {asked?.kind === 'move' ? <MoveDialog storage={storage} title={words.moveTitle.replace('#', nameOf(asked.entries))} entries={asked.entries} from={folder} root={top} error={problem} onClose={close} onMove={async (to, toName) => { if (await move(asked.entries, to, toName)) close(); }} /> : null}
      <ConfirmDialog open={asked?.kind === 'remove'} danger title={words.removeTitle.replace('#', nameOf(removing))} confirmText={words.remove} onCancel={close} onConfirm={async () => {
        await run(removing, entry => storage.remove(entry), words.removed.replace('#', nameOf(removing)));
        setAsked(null);
        box.current?.focus();
      }}>{removing.some(entry => entry.isFolder) ? words.removeFolders : words.removeText}</ConfirmDialog>
    </section>
  );
}
