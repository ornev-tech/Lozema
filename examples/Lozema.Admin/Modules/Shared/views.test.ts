import { describe, expect, test } from 'vitest';
import { openingOf, withView, type ViewsData } from './views.ts';
import { contentOf, shownIn } from './viewStore.ts';

const views: ViewsData = { Views: [{ Id: 3, Name: 'كبيرة', Content: 'q=total%3E100&sort=Total+desc' }, { Id: 4, Name: 'جديدة', Content: 'status=new' }], First: 4 };

describe('saved views', () => {
  test('a view is stored as an address and comes back the same', () => {
    const shown = { address: '?q=%D9%86%D9%88%D8%B1%D8%A9&groups=Status', sort: ['Total desc', 'OrderId'] };
    expect(shownIn(contentOf(shown))).toEqual({ ...shown, isPartial: false });
    expect(contentOf({ address: '', sort: [] })).toBe('{"version":1}');
    /* The number of the view is not part of what is stored. */
    expect(contentOf({ address: '?status=new&view=9', sort: [] })).toBe('{"version":1,"values":{"status":"new"}}');
    const columns = [{ id: 'Total', isShown: true, width: 120 }];
    expect(shownIn(contentOf({ ...shown, filters: ['period'] }, columns))).toEqual({ ...shown, filters: ['period'], columns, isPartial: false });
  });
  test('a period stays a rule, and what this person may not see is left out', () => {
    const period = JSON.stringify({ kind: 'last', count: 30, unit: 'day' });
    const where = JSON.stringify([{ field: 'Total', operator: 'more', value: 100 }]);
    const content = contentOf({ address: `?${new URLSearchParams({ period, where })}`, sort: ['Total desc'] });
    expect(JSON.parse(content)).toMatchObject({ dates: { period: { kind: 'last', count: 30, unit: 'day' } }, filters: [{ field: 'Total' }] });
    const total = { name: 'Total', text: 'Total', type: 'number' as const };
    expect(new URLSearchParams(shownIn(content, { columns: ['Total'], fields: [total] }).address).get('where')).toBe(where);
    const less = shownIn(content, { columns: ['OrderId'], fields: [] });
    expect([Object.fromEntries(new URLSearchParams(less.address)), less.sort, less.isPartial]).toEqual([{ period }, [], true]);
  });
  test('an order that is no field and direction is left out', () => {
    expect(shownIn('sort=Total desc,x;y,(1)').sort).toEqual(['Total desc']);
  });
  test('the list opens with the chosen view, and a link goes before it', async () => {
    expect(await openingOf('', views)).toEqual({ view: 4, address: '?status=new', sort: [] });
    expect(await openingOf('?status=done', views)).toEqual({ view: null, address: '?status=done', sort: [] });
    expect(await openingOf('?view=3', views)).toEqual({ view: 3, address: '?q=total%3E100', sort: ['Total desc'] });
    expect(await openingOf('?status=new&view=3', views)).toEqual({ view: 3, address: '?status=new', sort: ['Total desc'] });
    /* A view that is gone, or was never shared with this person. */
    expect(await openingOf('?view=99', { Views: [] })).toEqual({ view: null, address: '', sort: [] });
  });
  test('the address names the open view', () => {
    expect(withView('?status=new', 3)).toBe('?status=new&view=3');
    expect(withView('', null)).toBe('');
  });
});
