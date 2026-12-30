import type { SupabaseClient } from '@supabase/supabase-js';
import { Router } from 'express';
import { z } from 'zod';
import {
  taskEventInputSchema,
  taskEventUpdateSchema,
  taskInputSchema,
  taskUpdateSchema,
  type Task,
} from '../../shared/schemas';
import { allowedEvents, statusAt } from '../../shared/taskState';
import { getAuth } from '../auth';
import { HttpError, throwIfDbError, unwrapOne } from '../errors';
import { TABLES } from '../tables';

export const tasksRouter = Router();

const idParam = z.uuid();
const TASK_WITH_EVENTS = `*, events:${TABLES.taskEvents}(*)`;
// The clock of the browser can run a little fast. Allow a few minutes.
const CLOCK_SKEW_MS = 5 * 60 * 1000;

async function loadTask(db: SupabaseClient, id: string): Promise<Task> {
  const { data, error } = await db.from(TABLES.tasks).select(TASK_WITH_EVENTS).eq('id', id).maybeSingle();
  throwIfDbError(error);
  if (!data) throw new HttpError(404, 'The task was not found.');
  return data as unknown as Task;
}

function assertNotInFuture(iso: string) {
  if (Date.parse(iso) > Date.now() + CLOCK_SKEW_MS) throw new HttpError(400, 'The time is in the future.');
}

tasksRouter.get('/', async (req, res) => {
  const { db } = getAuth(req);
  const { data, error } = await db
    .from(TABLES.tasks)
    .select(TASK_WITH_EVENTS)
    .order('created_at', { ascending: false })
    .limit(500);
  throwIfDbError(error);
  res.json(data);
});

tasksRouter.get('/:id', async (req, res) => {
  const { db } = getAuth(req);
  res.json(await loadTask(db, idParam.parse(req.params.id)));
});

tasksRouter.post('/', async (req, res) => {
  const { initial_assignee, ...fields } = taskInputSchema.parse(req.body);
  if (fields.created_at) assertNotInFuture(fields.created_at);
  const { db } = getAuth(req);

  const created = unwrapOne(await db.from(TABLES.tasks).insert(fields).select('id, created_at').single());

  if (initial_assignee) {
    const { error: eventError } = await db.from(TABLES.taskEvents).insert({
      task_id: created.id,
      type: 'assigned',
      actor_peer_id: fields.created_by_peer_id,
      assignee_peer_id: initial_assignee.peer_id,
      occurred_at: created.created_at,
    });
    if (eventError) {
      // Do not leave a task without the assignment that you asked for.
      await db.from(TABLES.tasks).delete().eq('id', created.id);
      throwIfDbError(eventError);
    }
  }

  res.status(201).json(await loadTask(db, created.id));
});

tasksRouter.patch('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const changes = taskUpdateSchema.parse(req.body);
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'Send at least one field to change.');
  const { db } = getAuth(req);

  if (changes.created_at) {
    assertNotInFuture(changes.created_at);
    const task = await loadTask(db, id);
    const firstStep = Math.min(...task.events.map((event) => Date.parse(event.occurred_at)));
    if (Date.parse(changes.created_at) > firstStep) {
      throw new HttpError(400, 'The task cannot be created after its first step.');
    }
  }

  const { data, error } = await db.from(TABLES.tasks).update(changes).eq('id', id).select('id').maybeSingle();
  throwIfDbError(error);
  if (!data) throw new HttpError(404, 'The task was not found.');
  res.json(await loadTask(db, id));
});

tasksRouter.delete('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.tasks).delete().eq('id', id).select('id');
  throwIfDbError(error);
  if (!data?.length) throw new HttpError(404, 'The task was not found.');
  res.status(204).end();
});

// Add a step to the task. The server checks that the step fits the status of the task at that time.
tasksRouter.post('/:id/events', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const input = taskEventInputSchema.parse(req.body);
  const { db } = getAuth(req);
  const task = await loadTask(db, id);

  const occurredAt = input.occurred_at ?? new Date().toISOString();
  assertNotInFuture(occurredAt);
  if (Date.parse(occurredAt) < Date.parse(task.created_at)) {
    throw new HttpError(400, 'A step cannot happen before the task was created.');
  }
  const status = statusAt(task.events, occurredAt);
  if (!allowedEvents(status).includes(input.type)) {
    throw new HttpError(409, `You cannot add the step "${input.type}" to a task that is ${status}.`);
  }

  const { error } = await db.from(TABLES.taskEvents).insert({
    task_id: id,
    type: input.type,
    actor_peer_id: input.actor_peer_id,
    assignee_peer_id: input.type === 'assigned' ? input.assignee_peer_id : null,
    note: input.note,
    occurred_at: occurredAt,
  });
  throwIfDbError(error);
  res.status(201).json(await loadTask(db, id));
});

tasksRouter.patch('/:id/events/:eventId', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const eventId = idParam.parse(req.params.eventId);
  const changes = taskEventUpdateSchema.parse(req.body);
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'Send at least one field to change.');
  const { db } = getAuth(req);
  const task = await loadTask(db, id);

  const event = task.events.find((item) => item.id === eventId);
  if (!event) throw new HttpError(404, 'The step was not found.');
  if (event.type !== 'assigned') delete changes.assignee_peer_id;
  if (changes.occurred_at) {
    assertNotInFuture(changes.occurred_at);
    if (Date.parse(changes.occurred_at) < Date.parse(task.created_at)) {
      throw new HttpError(400, 'A step cannot happen before the task was created.');
    }
  }

  const { error } = await db.from(TABLES.taskEvents).update(changes).eq('id', eventId);
  throwIfDbError(error);
  res.json(await loadTask(db, id));
});

tasksRouter.delete('/:id/events/:eventId', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const eventId = idParam.parse(req.params.eventId);
  const { db } = getAuth(req);
  const { data, error } = await db
    .from(TABLES.taskEvents)
    .delete()
    .eq('id', eventId)
    .eq('task_id', id)
    .select('id');
  throwIfDbError(error);
  if (!data?.length) throw new HttpError(404, 'The step was not found.');
  res.json(await loadTask(db, id));
});
