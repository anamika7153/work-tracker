import type { EntryStatus, EntryType, TaskEventType, TaskKind, TaskStatus } from '../shared/constants';
import type { Peer, TaskEvent } from '../shared/schemas';

export const TYPE_LABELS: Record<EntryType, string> = {
  discussion: 'Discussion',
  task: 'Task',
  research: 'Research',
  plan: 'Plan',
};

export const STATUS_LABELS: Record<EntryStatus, string> = {
  discussed: 'Discussed',
  researching: 'Researching',
  planned: 'Planned',
  in_progress: 'In progress',
  done: 'Done',
  blocked: 'Blocked',
};

/** Chakra color palettes for the badges. */
export const TYPE_PALETTE: Record<EntryType, string> = {
  discussion: 'blue',
  task: 'gray',
  research: 'purple',
  plan: 'teal',
};

export const STATUS_PALETTE: Record<EntryStatus, string> = {
  discussed: 'gray',
  researching: 'purple',
  planned: 'gray',
  in_progress: 'blue',
  done: 'green',
  blocked: 'red',
};

/** The status that fits each type when the user adds a new entry. */
export const DEFAULT_STATUS: Record<EntryType, EntryStatus> = {
  discussion: 'discussed',
  task: 'in_progress',
  research: 'researching',
  plan: 'planned',
};

export const TASK_KIND_LABELS: Record<TaskKind, string> = {
  task: 'Task',
  bug: 'Bug',
  requirement: 'Requirement',
};

export const TASK_KIND_PALETTE: Record<TaskKind, string> = {
  task: 'gray',
  bug: 'red',
  requirement: 'purple',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: 'Not assigned',
  assigned: 'Waiting for pickup',
  in_progress: 'In progress',
  blocked: 'Blocked',
  done: 'Done',
  cancelled: 'Cancelled',
};

export const TASK_STATUS_PALETTE: Record<TaskStatus, string> = {
  open: 'gray',
  assigned: 'orange',
  in_progress: 'blue',
  blocked: 'red',
  done: 'green',
  cancelled: 'gray',
};

/** The text on the button that adds each step. */
export const EVENT_ACTION_LABELS: Record<TaskEventType, string> = {
  assigned: 'Assign',
  picked_up: 'Pick up',
  blocked: 'Block',
  unblocked: 'Unblock',
  completed: 'Complete',
  reopened: 'Reopen',
  cancelled: 'Cancel task',
};

/** The label of the "who" field for each step. */
export const EVENT_ACTOR_LABELS: Record<TaskEventType, string> = {
  assigned: 'Assigned by',
  picked_up: 'Picked up by',
  blocked: 'Reported by',
  unblocked: 'Unblocked by',
  completed: 'Completed by',
  reopened: 'Reopened by',
  cancelled: 'Cancelled by',
};

/** Show minutes as "1 h 20 min". */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** The name of a person. A null id means you. */
export function personName(peers: readonly Peer[], id: string | null): string {
  if (id === null) return 'You';
  return peers.find((peer) => peer.id === id)?.name ?? 'Unknown peer';
}

/** One line for the timeline, for example "Assigned to Priya by Ravi". */
export function describeEvent(event: TaskEvent, peers: readonly Peer[]): string {
  const who = (id: string | null) => (id === null ? 'you' : personName(peers, id));
  const actor = who(event.actor_peer_id);
  switch (event.type) {
    case 'assigned':
      return `Assigned to ${who(event.assignee_peer_id)} by ${actor}`;
    case 'picked_up':
      return `Picked up by ${actor}`;
    case 'blocked':
      return `Marked blocked by ${actor}`;
    case 'unblocked':
      return `Unblocked by ${actor}`;
    case 'completed':
      return `Completed by ${actor}`;
    case 'reopened':
      return `Reopened by ${actor}`;
    case 'cancelled':
      return `Cancelled by ${actor}`;
  }
}
