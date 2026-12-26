/** @jsxImportSource react */
import { arrowStep, isRtl } from '@lozema/core';
import { useRef, useState, type KeyboardEvent } from 'react';
import { announce, Icon, Spinner } from '../../index';
import { above, below, canOpen, nodeRows, rowByLetters, type NodeRow, type TreeNode } from './nodes';
import { useWords } from './words';

export interface TreeViewProps {
  /** What the tree holds: "Categories". */
  label: string;
  nodes: readonly TreeNode[];
  selected: string | null;
  onSelect: (id: string, node: TreeNode) => void;
  /** Brings what is below a node with `more`. It runs once for each, and again after it failed. */
  onLoad?: ((node: TreeNode) => Promise<readonly TreeNode[]>) | undefined;
}
const LETTERS_MS = 600;

/** Browses a hierarchy, such as folders or categories. To fill a field with one of its items use `TreeSelect`. */
export function TreeView({ label, nodes, selected, onSelect, onLoad }: TreeViewProps) {
  const words = useWords();
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ letters: '', at: 0 });
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(selected === null ? [] : above(nodes, selected)));
  const [loaded, setLoaded] = useState<Readonly<Record<string, readonly TreeNode[]>>>({});
  const [loading, setLoading] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState(selected);
  const rows = nodeRows(nodes, open, loaded);
  const entry = rows.some(row => row.node.id === active) ? active : (rows[0]?.node.id ?? null);

  const change = (id: string, isIn: boolean) => (now: ReadonlySet<string>) => new Set(isIn ? [...now, id] : [...now].filter(other => other !== id));
  const load = async (node: TreeNode) => {
    if (!onLoad || loading.has(node.id)) return;
    setLoading(change(node.id, true));
    setFailed(change(node.id, false));
    try {
      const found = await onLoad(node);
      setLoaded(now => ({ ...now, [node.id]: found }));
      setOpen(change(node.id, true));
    } catch {
      setFailed(change(node.id, true));
      announce(`${node.text}: ${words.failed}`);
    } finally {
      setLoading(change(node.id, false));
    }
  };
  const show = (node: TreeNode, isOpen: boolean) => {
    if (isOpen && !below(node, loaded).length) void load(node);
    else setOpen(change(node.id, isOpen));
  };
  const go = (row: NodeRow | undefined) => {
    if (!row) return;
    setActive(row.node.id);
    [...(list.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])].find(element => element.dataset['id'] === row.node.id)?.focus();
  };
  const jump = (key: string, at: number) => {
    const now = performance.now();
    typed.current = { letters: now - typed.current.at < LETTERS_MS ? typed.current.letters + key : key, at: now };
    go(rowByLetters(rows, at, typed.current.letters));
  };
  const keys = (event: KeyboardEvent<HTMLElement>, row: NodeRow) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const at = rows.indexOf(row);
    const { node } = row;
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const isOpen = open.has(node.id) && below(node, loaded).length > 0;
    if (event.key === 'ArrowDown') go(rows[at + 1]);
    else if (event.key === 'ArrowUp') go(rows[at - 1]);
    else if (event.key === 'Home') go(rows[0]);
    else if (event.key === 'End') go(rows.at(-1));
    else if (event.key === 'Enter' || event.key === ' ') onSelect(node.id, node);
    /* Forward opens and then goes in, back closes and then goes out. */
    else if (step === 1 && isOpen) go(rows[at + 1]);
    else if (step === 1) {
      if (canOpen(node, loaded)) show(node, true);
    } else if (step === -1 && isOpen) show(node, false);
    else if (step === -1) go(rows.find(other => other.node.id === row.parent));
    /* Opens all beside it. Those that are not here yet are not asked for all at once. */
    else if (event.key === '*') setOpen(new Set([...open, ...rows.filter(other => other.parent === row.parent && below(other.node, loaded).length).map(other => other.node.id)]));
    else if (event.key.length === 1) jump(event.key, at);
    else return;
    event.preventDefault();
  };
  return (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- one of its rows takes the focus
    <div ref={list} role="tree" className="lz-nodes" aria-label={label}>
      {rows.map(row => {
        const { node, level, position, size } = row;
        const hasBelow = canOpen(node, loaded);
        const isOpen = open.has(node.id) && below(node, loaded).length > 0;
        const isLoading = loading.has(node.id);
        return (
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- see onKeyDown, which the rule does not follow
          <div key={node.id} role="treeitem" data-id={node.id} tabIndex={node.id === entry ? 0 : -1} aria-level={level} aria-posinset={position} aria-setsize={size} aria-expanded={hasBelow ? isOpen : undefined} aria-selected={node.id === selected} aria-busy={isLoading || undefined}
            className="lz-item lz-node" style={{ '--lz-value': level - 1 }}
            onFocus={() => setActive(node.id)}
            onKeyDown={event => keys(event, row)}
            onClick={() => onSelect(node.id, node)}
          >
            {isLoading ? <span className="lz-node-toggle"><Spinner label={words.loading} /></span> : hasBelow ? (
              /* Only for the pointer: the arrow keys do the same, and the row says whether it is open. */
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- see above
              <span className="lz-node-toggle lz-node-turn" aria-hidden="true" onClick={event => {
                event.stopPropagation();
                show(node, !isOpen);
              }}><Icon name="next" /></span>
            ) : <span className="lz-node-toggle" />}
            {node.icon ? <Icon name={node.icon} /> : null}
            <bdi className="lz-clip">{node.text}</bdi>
            {failed.has(node.id) ? (
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the arrow key that opens tries again too
              <span className="lz-item-end lz-node-failed" onClick={event => {
                event.stopPropagation();
                show(node, true);
              }}><Icon name="alert" /> {words.failed}</span>
            ) : node.note ? <span className="lz-item-end lz-muted"><bdi className="lz-num">{node.note}</bdi></span> : null}
          </div>
        );
      })}
    </div>
  );
}
