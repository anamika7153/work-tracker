import { z } from 'zod';
import {
  ENTRY_STATUSES,
  ENTRY_TYPES,
  TASK_EVENT_TYPES,
  TASK_KINDS,
  type EntryStatus,
  type EntryType,
  type TaskEventType,
  type TaskKind,
} from './constants';

// The server uses the zod schemas. The web app uses only the types from this file.

/** A calendar date in the form YYYY-MM-DD. The browser sends the user's local date. */
export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');

/** A point in time with a time zone offset, for example 2026-12-30T09:15:00.000Z. */
export const dateTimeString = z.iso.datetime({ offset: true });

/** A peer id. The value null means "you". */
const peerRef = z.uuid().nullable();

export const entryInputSchema = z.object({
  entry_date: dateString,
  type: z.enum(ENTRY_TYPES),
  status: z.enum(ENTRY_STATUSES),
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(10000).default(''),
  project_id: z.uuid().nullable().default(null),
  peer_id: z.uuid().nullable().default(null),
  task_id: z.uuid().nullable().default(null),
  duration_minutes: z.number().int().min(0).max(1440).nullable().default(null),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});

export const entryUpdateSchema = entryInputSchema.partial();

export const projectInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a color such as #6366f1').default('#6366f1'),
});

export const projectUpdateSchema = projectInputSchema.partial();

export const peerInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const taskInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  kind: z.enum(TASK_KINDS).default('task'),
  description: z.string().max(10000).default(''),
  findings: z.string().max(10000).default(''),
  project_id: z.uuid().nullable().default(null),
  origin_entry_id: z.uuid().nullable().default(null),
  created_by_peer_id: peerRef.default(null),
  /** When the task was created. The server uses the current time when this is missing. */
  created_at: dateTimeString.optional(),
  /** Set this to assign the task when you create it. A null peer_id means "assign to me". */
  initial_assignee: z.object({ peer_id: peerRef }).optional(),
});

export const taskUpdateSchema = taskInputSchema
  .omit({ origin_entry_id: true, initial_assignee: true })
  .partial();

export const taskEventInputSchema = z.object({
  type: z.enum(TASK_EVENT_TYPES),
  /** When the step happened. The server uses the current time when this is missing. */
  occurred_at: dateTimeString.optional(),
  actor_peer_id: peerRef.default(null),
  /** Used only by "assigned" events. A null value means "me". */
  assignee_peer_id: peerRef.default(null),
  note: z.string().max(2000).default(''),
});

export const taskEventUpdateSchema = z
  .object({
    occurred_at: dateTimeString,
    actor_peer_id: peerRef,
    assignee_peer_id: peerRef,
    note: z.string().max(2000),
  })
  .partial();

export type EntryInput = z.input<typeof entryInputSchema>;
export type EntryUpdate = z.input<typeof entryUpdateSchema>;
export type ProjectInput = z.input<typeof projectInputSchema>;
export type TaskInput = z.input<typeof taskInputSchema>;
export type TaskUpdate = z.input<typeof taskUpdateSchema>;
export type TaskEventInput = z.input<typeof taskEventInputSchema>;
export type TaskEventUpdate = z.input<typeof taskEventUpdateSchema>;

export interface Project {
  id: string;
  name: string;
  color: string;
}

export interface Peer {
  id: string;
  name: string;
}

export interface PeerWithStats extends Peer {
  call_count: number;
  total_minutes: number;
  last_call_date: string | null;
}

export interface Entry {
  id: string;
  project_id: string | null;
  peer_id: string | null;
  task_id: string | null;
  entry_date: string;
  type: EntryType;
  status: EntryStatus;
  title: string;
  notes: string;
  duration_minutes: number | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface TaskEvent {
  id: string;
  task_id: string;
  type: TaskEventType;
  /** A null value means "you". */
  actor_peer_id: string | null;
  /** Used by "assigned" events. A null value means "you". */
  assignee_peer_id: string | null;
  note: string;
  occurred_at: string;
  original_occurred_at: string;
  logged_at: string;
}

export interface Task {
  id: string;
  project_id: string | null;
  origin_entry_id: string | null;
  /** A null value means "you". */
  created_by_peer_id: string | null;
  title: string;
  kind: TaskKind;
  description: string;
  findings: string;
  created_at: string;
  original_created_at: string;
  logged_at: string;
  updated_at: string;
  events: TaskEvent[];
}
