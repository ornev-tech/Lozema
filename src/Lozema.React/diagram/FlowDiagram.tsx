/** @jsxImportSource react */
import { arrowStep, formatPercent } from '@lozema/core';
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react';
import { announce, TextInput, Toolbar, useReader, type MenuEntry, type ToolbarItem } from '../index';
import { pullIn, type Pulled } from '../planning/pull';
import { classes } from '../shared/styles';
import { curve, EDGE, HEIGHT, nearest, outline, placeDiagram, WIDTH, type DiagramLink, type DiagramNode, type Direction, type Point } from './layers';
import { useWords } from './words';

export interface DiagramValue {
  nodes: readonly DiagramNode[];
  links: readonly DiagramLink[];
}
export interface FlowDiagramProps {
  /** What the diagram shows, such as "How a return is handled". */
  label: string;
  nodes: readonly DiagramNode[];
  links: readonly DiagramLink[];
  /** `across` goes in the direction of reading, `down` from the top, which suits a phone. */
  direction?: Direction | undefined;
  /** A node was pressed. */
  onOpen?: ((id: string) => void) | undefined;
  /** Makes it possible to change the diagram. Gets all of it as it is now. */
  onChange?: ((value: DiagramValue) => void) | undefined;
  /** Without it the diagram is as high as it needs. */
  height?: number | undefined;
}
type Taken = { id: string; isLink: boolean };
/** One press of an arrow key, and what a pulled node snaps to. */
const STEP = 8;
const SIZES = [0.5, 0.75, 1, 1.25];
const KINDS = ['step', 'decision', 'end'] as const;
const snap = (value: number) => Math.max(0, Math.round(value / STEP) * STEP);
const wayOf = (key: string, isRtl: boolean): Point | null => {
  if (key === 'ArrowUp' || key === 'ArrowDown') return { x: 0, y: key === 'ArrowUp' ? -1 : 1 };
  const step = arrowStep(key, isRtl ? 'rtl' : 'ltr');
  return step ? { x: step, y: 0 } : null;
};

/** Steps and where they lead: a process, an approval, how parts depend on each other. It finds its own places, and people can change it. */
export function FlowDiagram({ label, nodes, links, direction = 'across', onOpen, onChange, height }: FlowDiagramProps) {
  const reader = useReader();
  const words = useWords();
  const isRtl = reader.language === 'ar';
  const box = useRef<HTMLDivElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const goesTo = useRef<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [near, setNear] = useState<string | null>(null);
  const [size, setSize] = useState(1);
  const [pull, setPull] = useState<{ taken: Taken; by: Point } | null>(null);
  const canChange = onChange !== undefined;
  const placed = placeDiagram(nodes, links, direction);
  const selected = canChange ? nodes.find(node => node.id === chosen) : undefined;
  const stop = placed.nodes.some(node => node.id === chosen) ? chosen : placed.nodes[0]?.id;
  const nameOf = (id: string) => nodes.find(node => node.id === id)?.name ?? id;
  const say = (text: string, first: string, second = '') => announce(text.replace('#', first).replace('*', second));
  const focusNode = (id: string) => box.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.focus();

  useEffect(() => {
    if (goesTo.current === null) return;
    if (goesTo.current) focusNode(goesTo.current);
    else {
      nameField.current?.focus();
      nameField.current?.select();
    }
    goesTo.current = null;
  });

  const change = (next: Partial<DiagramValue>) => onChange?.({ nodes, links, ...next });
  const changeNode = (id: string, next: Partial<DiagramNode>) => change({ nodes: nodes.map(node => (node.id === id ? { ...node, ...next } : node)) });
  const move = (id: string, by: Point) => {
    const node = placed.nodes.find(one => one.id === id)!;
    changeNode(id, { at: { x: snap(node.x + by.x), y: snap(node.y + by.y) } });
  };
  const connect = (from: string, to: string) => {
    if (from === to || links.some(link => link.from === from && link.to === to)) return;
    change({ links: [...links, { from, to }] });
    say(words.connected, nameOf(from), nameOf(to));
  };
  const add = () => {
    const taken = new Set(nodes.map(node => node.id));
    let number = nodes.length + 1;
    while (taken.has(`step-${number}`)) number += 1;
    const id = `step-${number}`;
    change({ nodes: [...nodes, { id, name: words.newStep }], links: selected ? [...links, { from: selected.id, to: id }] : links });
    setChosen(id);
    goesTo.current = '';
    say(words.added, words.newStep);
  };
  const remove = (id: string) => {
    const next = links.find(link => link.to === id)?.from ?? nodes.find(node => node.id !== id)?.id;
    change({ nodes: nodes.filter(node => node.id !== id), links: links.filter(link => link.from !== id && link.to !== id) });
    setChosen(next ?? null);
    if (next) goesTo.current = next;
    say(words.removed, nameOf(id));
  };

  const onKeyDown = (event: KeyboardEvent, id: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (canChange && event.key === 'Delete') {
      event.preventDefault();
      remove(id);
      return;
    }
    const way = wayOf(event.key, isRtl);
    if (!way || (event.altKey && !canChange)) return;
    event.preventDefault();
    if (event.altKey) {
      setChosen(id);
      move(id, { x: way.x * STEP, y: way.y * STEP });
      say(words.moved, nameOf(id));
      return;
    }
    const next = nearest(placed.nodes, id, way);
    if (next === undefined) return;
    if (!canChange) setChosen(next);
    focusNode(next);
  };

  /* ---------- pulling ---------- */
  const inPage = ({ dx, dy }: Pulled): Point => ({ x: ((isRtl ? -1 : 1) * dx) / size, y: dy / size });
  const take = useEffectEvent((target: Element): Taken | null => {
    const id = target.closest<HTMLElement>('[data-place]')?.dataset.place;
    return id ? { id, isLink: target.closest('.lz-diagram-grip') !== null } : null;
  });
  /* What was let go counts from the last place of the hand, which may not be drawn yet. */
  const last = useRef<{ by: Point; over: string | undefined } | null>(null);
  const pulled = useEffectEvent((taken: Taken, by: Pulled) => {
    const over = taken.isLink ? document.elementFromPoint(by.x, by.y)?.closest<HTMLElement>('[data-place]')?.dataset.place : undefined;
    last.current = { by: inPage(by), over };
    setNear(over ?? taken.id);
    setPull({ taken, by: last.current.by });
  });
  const dropped = useEffectEvent((taken: Taken, isDropped: boolean) => {
    const { current } = last;
    last.current = null;
    setPull(null);
    setNear(null);
    if (!isDropped || !current) return;
    setChosen(taken.id);
    if (!taken.isLink) move(taken.id, current.by);
    else connect(taken.id, current.over ?? taken.id);
  });
  useEffect(() => (canChange && box.current ? pullIn<Taken>(box.current, { take: target => take(target), onPull: (taken, by) => pulled(taken, by), onEnd: (taken, isDropped) => dropped(taken, isDropped) }) : undefined), [canChange]);

  const fit = () => {
    const { clientWidth, clientHeight } = box.current!;
    const wished = Math.min(clientWidth / placed.width, height ? clientHeight / placed.height : 1, 1);
    setSize(Math.max(0.25, Math.floor(wished * 100) / 100));
  };
  const percent = (value: number) => formatPercent(value, reader);
  const others = nodes.filter(node => node !== selected && !links.some(link => link.from === selected?.id && link.to === node.id));
  const outgoing = links.filter(link => link.from === selected?.id || link.to === selected?.id);
  const tools: ToolbarItem[] = [
    ...(canChange ? [{ label: words.add, icon: 'plus' as const, onClick: add }] : []),
    ...(selected ? [
      { label: words.connect, disabled: !others.length, items: others.map((node): MenuEntry => ({ text: node.name, onSelect: () => connect(selected.id, node.id) })) },
      { label: words.cutLink, disabled: !outgoing.length, items: outgoing.map((link): MenuEntry => ({ text: `${nameOf(link.from)} ${isRtl ? '←' : '→'} ${nameOf(link.to)}`, onSelect: () => {
        change({ links: links.filter(one => one !== link) });
        say(words.cut, nameOf(link.from), nameOf(link.to));
      } })) },
      { label: words.kind, items: KINDS.map((kind): MenuEntry => ({ text: words[kind], choice: 'one', checked: (selected.kind ?? 'step') === kind, onSelect: () => changeNode(selected.id, { kind }) })) },
      { label: words.remove, icon: 'trash' as const, iconOnly: true, onClick: () => remove(selected.id) },
    ] : []),
    ...(canChange && nodes.some(node => node.at) ? [{ label: words.arrange, onClick: () => {
      change({ nodes: nodes.map(node => ({ ...node, at: undefined })) });
      announce(words.arranged);
    } }] : []),
    { label: words.size.replace('#', percent(size)), items: [...SIZES.map((one): MenuEntry => ({ text: percent(one), choice: 'one', checked: size === one, onSelect: () => setSize(one) })), 'separator' as const, { text: words.fit, onSelect: fit }] },
  ];

  const x = (along: number) => (isRtl ? placed.width - along : along);
  const lit = pull ? null : near;
  const isPressed = canChange || onOpen !== undefined;
  const pulledLine = () => {
    if (!pull?.taken.isLink) return null;
    const { x: left, y: top } = placed.nodes.find(node => node.id === pull.taken.id)!;
    const from = { x: left + WIDTH, y: top + HEIGHT / 2 };
    return <path d={curve(from, { x: 1, y: 0 }, { x: from.x + pull.by.x, y: from.y + pull.by.y }, { x: -1, y: 0 })} className="lz-diagram-line lz-diagram-new" />;
  };
  return (
    <section className="lz-diagram" aria-label={label}>
      {nodes.length || canChange ? <Toolbar label={words.tools} items={tools} end={selected ? <TextInput ref={nameField} aria-label={words.name} value={selected.name} onChange={name => changeNode(selected.id, { name })} /> : null} /> : null}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- without buttons inside, a box that scrolls must be reachable with the keyboard */}
      <div ref={box} className="lz-diagram-box" tabIndex={isPressed ? undefined : 0} role={isPressed ? undefined : 'group'} aria-label={isPressed ? undefined : label} style={height ? { '--lz-height': `${height}px` } : undefined}>
        {nodes.length ? <div className="lz-diagram-page" style={{ '--lz-width': `${placed.width}px`, '--lz-row': `${placed.height}px`, '--lz-value': size }}>
          <svg width={placed.width} height={placed.height} viewBox={`0 0 ${placed.width} ${placed.height}`} aria-hidden="true">
            <g transform={isRtl ? `translate(${placed.width - EDGE} ${EDGE}) scale(-1 1)` : `translate(${EDGE} ${EDGE})`}>
              {placed.links.map(link => {
                const look = lit === null ? '' : link.from === lit || link.to === lit ? ' lz-diagram-lit' : ' lz-diagram-dim';
                return <g key={link.key}><path d={link.path} className={`lz-diagram-line${look}`} /><path d={link.head} className={`lz-diagram-head${look}`} /></g>;
              })}
              {placed.nodes.map(node => {
                const by = pull && !pull.taken.isLink && pull.taken.id === node.id ? pull.by : { x: 0, y: 0 };
                return <path key={node.id} d={outline(node.kind)} transform={`translate(${node.x + by.x} ${node.y + by.y})`} className={classes('lz-diagram-shape', node.tone && node.tone !== 'neutral' && `lz-diagram-${node.tone}`, (canChange && chosen === node.id) || (pull?.taken.isLink && near === node.id) ? 'lz-diagram-chosen' : false)} />;
              })}
              {pulledLine()}
            </g>
            {placed.links.map(link => (link.name ? <text key={link.key} x={x(link.middle.x + EDGE)} y={link.middle.y + EDGE} dy="0.35em" textAnchor="middle" direction={isRtl ? 'rtl' : 'ltr'}>{link.name}</text> : null))}
          </svg>
          <ul>
            {placed.nodes.map(node => {
              const by = pull && !pull.taken.isLink && pull.taken.id === node.id ? pull.by : { x: 0, y: 0 };
              const leads = placed.links.filter(link => link.from === node.id).map(link => (link.name ? `${link.name}: ${nameOf(link.to)}` : nameOf(link.to)));
              const inside = <><bdi>{node.name}</bdi>{node.note ? <bdi className="lz-diagram-note">{node.note}</bdi> : null}<span className="lz-sr">{leads.length ? words.leads.replace('#', leads.join(words.comma)) : words.last}</span></>;
              return (
                <li key={node.id} data-place={node.id} style={{ '--lz-min': `${node.x + by.x + EDGE}px`, '--lz-row': `${node.y + by.y + EDGE}px` }} onPointerEnter={() => { if (!pull) setNear(node.id); }} onPointerLeave={() => { if (!pull) setNear(null); }}>
                  {isPressed
                    ? <button type="button" data-node={node.id} title={node.name} tabIndex={node.id === stop ? 0 : -1} aria-pressed={canChange ? chosen === node.id : undefined} className="lz-diagram-node" onFocus={() => setNear(node.id)} onBlur={() => setNear(null)} onKeyDown={event => onKeyDown(event, node.id)} onClick={() => {
                      setChosen(canChange && chosen === node.id ? null : node.id);
                      onOpen?.(node.id);
                    }}>{inside}</button>
                    : <div className="lz-diagram-node" title={node.name}>{inside}</div>}
                  {canChange ? <span className="lz-diagram-grip" aria-hidden="true" /> : null}
                </li>
              );
            })}
          </ul>
        </div> : <p className="lz-muted">{words.none}</p>}
      </div>
    </section>
  );
}
