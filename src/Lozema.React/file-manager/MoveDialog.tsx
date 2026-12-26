/** @jsxImportSource react */
import { useState } from 'react';
import { Button, Callout, CloseButton, Dialog, Skeleton } from '../index';
import { FolderIcon } from './FolderIcon';
import { Path } from './Path';
import type { FileEntry, FileStorage } from './storage';
import { useFolder } from './useFolder';
import { useWords } from './words';

export interface MoveDialogProps {
  storage: FileStorage;
  title: string;
  entries: readonly FileEntry[];
  /** Where they are now. */
  from: string | null;
  root: string;
  error: string | null;
  onMove: (folder: string | null, name: string) => void;
  onClose: () => void;
}
/** Chooses a folder by going through them. */
export function MoveDialog({ storage, title, entries, from, root, error, onMove, onClose }: MoveDialogProps) {
  const words = useWords();
  const [folder, setFolder] = useState<string | null>(from);
  const { content, isLoading, error: notShown } = useFolder(storage, folder);
  const moving = new Set(entries.map(entry => entry.id));
  const folders = content?.entries.filter(entry => entry.isFolder && !moving.has(entry.id)) ?? [];
  const canPut = content !== null && entries.every(entry => (entry.isFolder ? content.can.addFolders : content.can.addFiles));
  const problem = error ?? notShown;
  return (
    <Dialog open size="sm" title={title} onClose={onClose} footer={<><Button variant="main" disabled={isLoading || folder === from || !canPut} onClick={() => onMove(folder, content?.path.at(-1)?.name ?? root)}>{words.moveHere}</Button><CloseButton /></>}>
      <div className="lz-fm-folders">
        {problem === null ? null : <Callout tone="danger" title={problem} announce />}
        <Path path={content?.path ?? []} root={root} onOpen={setFolder} />
        {content === null ? <Skeleton count={3} /> : folders.length ? (
          <ul aria-busy={isLoading || undefined}>{folders.map(entry => <li key={entry.id}><button type="button" className="lz-item" onClick={() => setFolder(entry.id)}><FolderIcon /><bdi className="lz-clip">{entry.name}</bdi></button></li>)}</ul>
        ) : <p className="lz-muted">{words.noFolders}</p>}
      </div>
    </Dialog>
  );
}
