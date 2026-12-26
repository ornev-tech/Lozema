import type { ListLayout } from '@lozema/bridge/list-grid';
import { showToast } from '@lozema/react';
import { ask, say } from './page.tsx';

let waiting: ReturnType<typeof setTimeout> | undefined;
/** Keeps with the account how a person arranged a list. While an edge is dragged, only the last width is worth a request. */
export const layoutOf = (List: string, content: string | undefined): ListLayout => ({ content: content ?? null, keep: Content => {
  clearTimeout(waiting);
  waiting = setTimeout(() => { ask('Settings/SavedView/SetLayout', { List, Content }).catch(() => showToast(say('Site.SavedViews.NotKept'), { tone: 'danger' })); }, 600);
} });
