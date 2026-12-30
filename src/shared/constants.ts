// Plain values with no dependencies. The web app imports from here, so it does not bundle zod.

export const ENTRY_TYPES = ['discussion', 'task', 'research', 'plan'] as const;
export const ENTRY_STATUSES = ['discussed', 'researching', 'planned', 'in_progress', 'done', 'blocked'] as const;

export const TASK_KINDS = ['task', 'bug', 'requirement'] as const;
export const TASK_EVENT_TYPES = [
  'assigned',
  'picked_up',
  'blocked',
  'unblocked',
  'completed',
  'reopened',
  'cancelled',
] as const;
export const TASK_STATUSES = ['open', 'assigned', 'in_progress', 'blocked', 'done', 'cancelled'] as const;

export type EntryType = (typeof ENTRY_TYPES)[number];
export type EntryStatus = (typeof ENTRY_STATUSES)[number];
export type TaskKind = (typeof TASK_KINDS)[number];
export type TaskEventType = (typeof TASK_EVENT_TYPES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
