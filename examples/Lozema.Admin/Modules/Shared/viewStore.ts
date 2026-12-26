import { readViewContent, writeViewContent, type ViewColumn, type ViewContent } from '@lozema/react/view-content';
import type { Known, Opening, Shown, ViewsData } from './views.ts';

/* The names in the address of a list. A period is kept as a rule, and conditions as they are. */
const PERIOD = 'period';
const CONDITIONS = 'where';
const parsed = (text: string | null): unknown => { try { return JSON.parse(text ?? 'null') as unknown; } catch { return null; } };

const partsOf = ({ address, sort, filters }: Shown): ViewContent => {
  const { q, groups, view: _, [PERIOD]: period, [CONDITIONS]: where, ...values } = Object.fromEntries(new URLSearchParams(address)) as Partial<Record<string, string>>;
  return {
    query: q, groups: groups?.split(',').filter(Boolean), sort, values: values as Record<string, string>, shown: filters,
    ...(period ? { dates: { period: parsed(period) } as ViewContent['dates'] } : {}), ...(where ? { filters: parsed(where) as ViewContent['filters'] } : {}),
  };
};

/** As it is stored. */
export const contentOf = (shown: Shown, columns?: readonly ViewColumn[]): string => writeViewContent({ ...partsOf(shown), columns });

/** Before the views had a version, the end of an address was stored, with the order in it. */
function old(saved: string): ViewContent {
  const given = new URLSearchParams(saved);
  const sort = (given.get('sort') ?? '').split(',').filter(field => /^\w+( desc)?$/i.test(field));
  given.delete('sort');
  return partsOf({ address: `?${given}`, sort });
}

export function shownIn(saved: string, known?: Known): Shown & { columns?: readonly ViewColumn[]; isPartial: boolean } {
  const { content: { query, groups, sort = [], values, dates, filters, shown, columns }, isPartial } = readViewContent(saved, { ...known, old });
  const given = new URLSearchParams([...(query ? [['q', query]] : []), ...Object.entries(values ?? {}), ...(dates?.['period'] ? [[PERIOD, JSON.stringify(dates['period'])]] : []),
    ...(filters?.length ? [[CONDITIONS, JSON.stringify(filters)]] : []), ...(groups?.length ? [['groups', groups.join(',')]] : [])] as [string, string][]);
  return { address: given.size ? `?${given}` : '', sort, isPartial, ...(shown ? { filters: shown } : {}), ...(columns ? { columns } : {}) };
}

/** What a list begins with when its address names a view, or the person chose one. */
export function viewIn(given: URLSearchParams, { Views, First }: ViewsData, known?: Known): Opening {
  const named = Views.find(view => String(view.Id) === given.get('view'));
  given.delete('view');
  const asked = given.size ? `?${given}` : '';
  const view = named ?? (asked ? undefined : Views.find(one => one.Id === First));
  if (!view) return { view: null, address: asked, sort: [] };
  const { address, sort, filters } = shownIn(view.Content, known);
  return { view: view.Id, address: asked || address, sort, filters };
}
