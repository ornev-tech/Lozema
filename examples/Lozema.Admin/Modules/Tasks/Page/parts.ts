import type { ComponentType } from 'react';
import type { Task } from '../client.ts';
import type { OpenTask } from './task.ts';

export interface PartProps {
  task: OpenTask;
  /** Reads the task again, after this part changed something that the rest of the page shows. What is typed stays. */
  reload: () => void;
}

/** A tab of the task, beside "Overview". In the classic layout it is a section of the page. */
export interface TaskPart {
  /** Stands in the address, as in /tasks/1042#activity. */
  id: string;
  /** The key of its name, in the texts of its own folder. */
  title: string;
  count?: (task: Task) => number | undefined;
  /** Loaded when somebody looks at it for the first time. */
  load: () => Promise<{ default: ComponentType<PartProps> }>;
}

/** In the order of the page. Each part of the module adds its line here and keeps everything else in its own folder. */
export const parts: readonly TaskPart[] = [
  { id: 'records', title: 'Site.TaskPage.Records', load: () => import('../Records/RelatedRecords.tsx') },
  { id: 'activity', title: 'Site.TaskPage.Activity', load: () => import('./Activity.tsx') },
];
