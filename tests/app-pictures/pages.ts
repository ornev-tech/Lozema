import type { Page } from 'playwright';
import type { Person } from '../app/app.ts';

export interface Scene {
  name: string;
  address: string;
  /** Not signed in, or another person than the administrator. */
  person?: Person | 'nobody';
  /** What a click changes before the picture. */
  act?: (page: Page) => Promise<unknown>;
  /** What is held still before the page is asked for. */
  before?: (page: Page) => Promise<unknown>;
  /** Attributes of the page as the server would write them for somebody who chose so. */
  look?: { density?: 'comfortable'; layout?: 'classic' };
  /** Only on these sizes. */
  sizes?: string[];
}

const settled = (page: Page) => page.waitForLoadState('networkidle');

/** A job that runs every minute has another number of runs in each picture, so every job shows its first run only, which took a second, and its next one lies ahead. */
const firstRuns = (page: Page) => page.route(/\/services\/jobs\/list$/i, async route => {
  const answer = await route.fetch();
  const body = await answer.json() as { Jobs: { EveryMinutes: number; NextRun?: string; Runs: { Started: string; Ended?: string }[] }[] };
  if (!body.Jobs.some(job => job.Runs.length)) throw new Error('No job has run.');
  for (const job of body.Jobs) {
    job.Runs = job.Runs.slice(-1).map(run => (run.Ended ? { ...run, Ended: new Date(Date.parse(run.Started) + 1000).toISOString() } : run));
    if (job.NextRun) job.NextRun = new Date(Date.now() + job.EveryMinutes * 60_000).toISOString();
  }
  await route.fulfill({ response: answer, json: body });
});

/** Every page of the application, and the parts of it that open. `{product}`, `{order}` and `{person}` are the first invented records. */
export const SCENES: Scene[] = [
  { name: 'sign-in', address: '/account/sign-in', person: 'nobody' },
  { name: 'module-states', address: '/module-states' },
  { name: 'dashboard', address: '/dashboard' },
  { name: 'products', address: '/products' },
  { name: 'products-comfortable', address: '/products', look: { density: 'comfortable' }, sizes: ['desktop', 'tablet'] },
  { name: 'product-new', address: '/products/new' },
  { name: 'product', address: '/products/{product}' },
  { name: 'product-classic', address: '/products/{product}', look: { layout: 'classic' } },
  { name: 'orders', address: '/orders' },
  { name: 'order', address: '/orders/{order}' },
  /* On a phone the order takes the place of the list, as its own page does. */
  { name: 'order-beside', address: '/orders?order={order}', sizes: ['desktop', 'tablet'] },
  { name: 'order-new', address: '/orders/new' },
  { name: 'categories', address: '/categories' },
  { name: 'stock-movements', address: '/stock-movements' },
  { name: 'warehouses', address: '/warehouses' },
  { name: 'tasks-overview', address: '/tasks' },
  { name: 'tasks-mine', address: '/tasks/mine' },
  { name: 'refunds', address: '/refunds' },
  { name: 'reports', address: '/reports' },
  { name: 'people', address: '/people' },
  { name: 'person-activity', address: '/people/{person}/activity' },
  { name: 'invitations', address: '/invitations' },
  { name: 'roles', address: '/roles' },
  { name: 'texts', address: '/texts' },
  { name: 'settings', address: '/settings' },
  { name: 'company', address: '/settings/company' },
  { name: 'jobs', address: '/jobs', before: firstRuns },
  { name: 'modules', address: '/modules' },
  { name: 'mail', address: '/settings/mail' },
  { name: 'customer-notices', address: '/settings/customer-notices' },
  { name: 'customer-notice', address: '/settings/customer-notices/order.confirmed/email' },
  { name: 'order-messages', address: '/orders/{order}/messages' },
  { name: 'usage-report', address: '/settings/usage-report' },
  { name: 'audit', address: '/audit' },
  { name: 'audit-retention', address: '/audit/retention' },
  { name: 'profile', address: '/account/profile' },
  { name: 'appearance', address: '/account/appearance' },
  { name: 'notices', address: '/account/notices' },
  { name: 'sessions', address: '/account/sessions' },
  { name: 'second-step', address: '/account/second-factor' },
  { name: 'password', address: '/account/password' },
  { name: 'not-found', address: '/nothing-here' },
  { name: 'refused', address: '/people', person: 'demo-viewer' },
  { name: 'menu', address: '/account/profile', sizes: ['tablet', 'phone'], act: async page => { await page.locator('[data-lz-toggle-side]').first().click(); await settled(page); } },
  { name: 'search', address: '/account/profile', act: async page => { await page.locator('[data-lz-search]:visible').first().click(); await page.locator('dialog[open]').waitFor(); } },
];
