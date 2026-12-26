/** @jsxImportSource react */
import { useId } from 'react';
import { ChartTable, useSaid } from '../charts/ChartTable';
import { useWords } from '../charts/words';
import { useReader } from '../index';
import { sharesOf } from './shares';
import { levelsOf, type WaterfallStep } from './sums';
import { useOwnWords } from './words';

export interface WaterfallChartProps {
  title: string;
  /** What a person would say about the picture in one sentence. It is read out. */
  summary: string;
  /** In their order: `value` for a change, `total: true` for a sum that the chart adds up. */
  steps: readonly WaterfallStep[];
  /** The value with its unit. A change is given to it without its sign, because an arrow and a word say it. */
  format?: ((value: number) => string) | undefined;
  /** Which direction is good. In a chart of costs a fall is better. */
  better?: 'up' | 'down' | undefined;
  /** A press on the name of a step. */
  onSelect?: ((id: string) => void) | undefined;
}

type Kind = 'rise' | 'fall' | 'sum';
const arrows = { rise: '▲', fall: '▼' };

/** How a value becomes another one, step by step, such as from sales to profit. */
export function WaterfallChart({ title, summary, steps, format, better = 'up', onSelect }: WaterfallChartProps) {
  const isRtl = useReader().language === 'ar';
  const words = useWords();
  const own = useOwnWords();
  const { said } = useSaid(format);
  const cut = useId();
  if (!steps.length) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const levels = levelsOf(steps);
  const { at, between } = sharesOf(levels.flatMap(({ from, to }) => [from, to]), isRtl);
  /* The first value is where the count starts and no change, so it looks like a total. */
  const kindOf = (step: WaterfallStep, place: number): Kind => (step.total || !place ? 'sum' : step.value < 0 ? 'fall' : 'rise');
  const kinds = steps.map(kindOf);
  const toneOf = (kind: Kind) => `lz-waterfall-${kind === 'sum' ? 'sum' : (kind === 'rise') === (better === 'up') ? 'good' : 'bad'}`;
  /* Lines across a fall in the color of the page: it is told apart from a rise without its color, on paper too. */
  const bar = (kind: Kind, place: { x: string; width: string }) => (
    <>
      <rect {...place} rx="2" className={toneOf(kind)} />
      {kind === 'fall' ? <rect {...place} fill={`url(#${cut})`} /> : null}
    </>
  );
  const changeOf = (place: number) => {
    const step = steps[place]!;
    if (step.total) return own.sum;
    return place ? `${own[kinds[place]!]} ${said(Math.abs(step.value))}` : own.start;
  };
  return (
    <figure className="lz-chart lz-chart-rows">
      <figcaption className="lz-sr">{title}. {summary}</figcaption>
      <svg width="0" height="0" className="lz-bars-fills" aria-hidden="true">
        <defs><pattern id={cut} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-2 2L2 -2M0 8L8 0M6 10L10 6" className="lz-chart-cut" /></pattern></defs>
      </svg>
      <ul className="lz-legend lz-chart-keys" aria-label={own.kinds}>
        {(['rise', 'fall', 'sum'] as const).filter(kind => kinds.includes(kind)).map(kind => <li key={kind}><svg width="16" height="16" className="lz-waterfall-key" aria-hidden="true">{bar(kind, { x: '0', width: '100%' })}</svg>{own[kind]}</li>)}
      </ul>
      <ol className="lz-bars lz-waterfall">
        {steps.map((step, place) => {
          const kind = kinds[place]!;
          const { from, to } = levels[place]!;
          return (
            <li key={step.id} className={kind === 'sum' ? 'lz-waterfall-whole' : undefined}>
              {onSelect ? <button type="button" onClick={() => onSelect(step.id)}><bdi>{step.name}</bdi></button> : <bdi>{step.name}</bdi>}
              <div className="lz-waterfall-lane">
                <svg aria-hidden="true">
                  <line x1={at(0)} x2={at(0)} y2="100%" className="lz-chart-zero" />
                  {/* From the end of the step before to this one, and on to the next. */}
                  {place ? <line x1={at(levels[place - 1]!.to)} x2={at(levels[place - 1]!.to)} y2="50%" className="lz-waterfall-link" /> : null}
                  {place < steps.length - 1 ? <line x1={at(to)} x2={at(to)} y1="50%" y2="100%" className="lz-waterfall-link" /> : null}
                  {bar(kind, between(from, to))}
                </svg>
              </div>
              <span>
                {kind === 'sum' ? null : <><span aria-hidden="true" className={toneOf(kind)}>{arrows[kind]}</span><span className="lz-sr">{own[kind]}</span> </>}
                <bdi className="lz-num">{said(kind === 'sum' || step.total ? to : Math.abs(step.value))}</bdi>
              </span>
            </li>
          );
        })}
      </ol>
      <ChartTable title={title} axis={own.step} categories={steps.map(step => step.name)} series={[
        { id: 'change', name: own.change, values: steps.map((_, place) => place), format: changeOf },
        { id: 'level', name: own.level, values: levels.map(({ to }) => to), format },
      ]} />
    </figure>
  );
}
