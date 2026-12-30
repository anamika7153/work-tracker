import type { TaskEventType, TaskStatus } from './constants';

// Pure logic. The server uses it to check a new event. The web app uses it for the board, the timeline and the numbers.
// A task has no stored status. The status comes from replaying its events in time order.

export interface StateEvent {
  type: TaskEventType;
  occurred_at: string;
  logged_at: string;
  actor_peer_id: string | null;
  assignee_peer_id: string | null;
}

/** A person. A null peer_id means "you". */
export interface PersonRef {
  peer_id: string | null;
}

export interface TaskSummary {
  status: TaskStatus;
  assignee: PersonRef | null;
  pickedUpBy: PersonRef | null;
  completedBy: PersonRef | null;
  firstPickedUpAt: string | null;
  completedAt: string | null;
  /** From the last assignment (or creation) until the first pickup. */
  waitMs: number | null;
  /** The current wait for a pickup, for a task that is not assigned or is waiting. It grows with time. */
  waitingMs: number | null;
  /** From the first pickup until completion, without blocked and closed time. */
  cycleMs: number | null;
  /** From creation until completion. */
  leadMs: number | null;
  /** Time since creation. Only for tasks that are not done or cancelled. */
  ageMs: number | null;
}

const NEXT_STATUS: Record<TaskEventType, TaskStatus> = {
  assigned: 'assigned',
  picked_up: 'in_progress',
  blocked: 'blocked',
  unblocked: 'in_progress',
  completed: 'done',
  reopened: 'open',
  cancelled: 'cancelled',
};

const ALLOWED: Record<TaskStatus, readonly TaskEventType[]> = {
  open: ['assigned', 'picked_up', 'completed', 'cancelled'],
  assigned: ['assigned', 'picked_up', 'completed', 'cancelled'],
  in_progress: ['assigned', 'blocked', 'completed', 'cancelled'],
  blocked: ['unblocked', 'completed', 'cancelled'],
  done: ['reopened'],
  cancelled: ['reopened'],
};

export function allowedEvents(status: TaskStatus): readonly TaskEventType[] {
  return ALLOWED[status];
}

/** Sort by the time the step happened. When two steps have the same time, the one logged first comes first. */
export function sortEvents<T extends Pick<StateEvent, 'occurred_at' | 'logged_at'>>(events: readonly T[]): T[] {
  return [...events].sort(
    (a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || Date.parse(a.logged_at) - Date.parse(b.logged_at),
  );
}

/** The status of a task at one point in time. Events after that time do not count. */
export function statusAt(events: readonly StateEvent[], at: string): TaskStatus {
  const limit = Date.parse(at);
  let status: TaskStatus = 'open';
  for (const event of sortEvents(events)) {
    if (Date.parse(event.occurred_at) > limit) break;
    if (ALLOWED[status].includes(event.type)) status = NEXT_STATUS[event.type];
  }
  return status;
}

export function summarize(task: { created_at: string }, events: readonly StateEvent[], now: Date): TaskSummary {
  const created = Date.parse(task.created_at);
  let status: TaskStatus = 'open';
  let assignee: PersonRef | null = null;
  let pickedUpBy: PersonRef | null = null;
  let completedBy: PersonRef | null = null;
  let firstPickedUp: number | null = null;
  let completedAt: number | null = null;
  let cycleMs: number | null = null;
  // The start of the current wait for a pickup. A new assignment or a reopen starts a new wait.
  let waitStart = created;
  let firstWaitMs: number | null = null;
  // Time with no work: blocked, or closed (done or cancelled).
  let pausedSince: number | null = null;
  let pausedMs = 0;

  for (const event of sortEvents(events)) {
    // An event that does not fit the status at its time has no effect. It stays in the timeline.
    if (!ALLOWED[status].includes(event.type)) continue;
    const at = Date.parse(event.occurred_at);

    switch (event.type) {
      case 'assigned':
        assignee = { peer_id: event.assignee_peer_id };
        waitStart = at;
        break;
      case 'picked_up':
        pickedUpBy = { peer_id: event.actor_peer_id };
        assignee ??= { peer_id: event.actor_peer_id };
        if (firstPickedUp === null) {
          firstPickedUp = at;
          firstWaitMs = at - waitStart;
        }
        break;
      case 'blocked':
        pausedSince = at;
        break;
      case 'unblocked':
      case 'reopened':
        if (pausedSince !== null) pausedMs += at - pausedSince;
        pausedSince = null;
        if (event.type === 'reopened') {
          completedAt = null;
          completedBy = null;
          cycleMs = null;
          waitStart = at;
        }
        break;
      case 'completed':
        if (pausedSince !== null) pausedMs += at - pausedSince;
        pausedSince = at;
        completedAt = at;
        completedBy = { peer_id: event.actor_peer_id };
        cycleMs = firstPickedUp === null ? null : at - firstPickedUp - pausedMs;
        break;
      case 'cancelled':
        if (pausedSince !== null) pausedMs += at - pausedSince;
        pausedSince = at;
        break;
    }
    status = NEXT_STATUS[event.type];
  }

  const isOpen = status !== 'done' && status !== 'cancelled';
  const waiting = status === 'open' || status === 'assigned';

  return {
    status,
    assignee,
    pickedUpBy,
    completedBy,
    firstPickedUpAt: firstPickedUp === null ? null : new Date(firstPickedUp).toISOString(),
    completedAt: completedAt === null ? null : new Date(completedAt).toISOString(),
    waitMs: firstWaitMs === null ? null : Math.max(0, firstWaitMs),
    waitingMs: waiting ? Math.max(0, now.getTime() - waitStart) : null,
    cycleMs: cycleMs === null ? null : Math.max(0, cycleMs),
    leadMs: completedAt === null ? null : Math.max(0, completedAt - created),
    ageMs: isOpen ? Math.max(0, now.getTime() - created) : null,
  };
}
