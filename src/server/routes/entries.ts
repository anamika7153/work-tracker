import { Router } from 'express';
import { z } from 'zod';
import { dateString, entryInputSchema, entryUpdateSchema } from '../../shared/schemas';
import { getAuth } from '../auth';
import { HttpError, throwIfDbError } from '../errors';
import { TABLES } from '../tables';

export const entriesRouter = Router();

const idParam = z.uuid();

/** List the entries of one day, or the entries linked to one peer or one task. */
const listQuery = z
  .object({ date: dateString, peer_id: z.uuid(), task_id: z.uuid() })
  .partial()
  .refine((query) => query.date || query.peer_id || query.task_id, 'Send date, peer_id or task_id.');

entriesRouter.get('/', async (req, res) => {
  const { date, peer_id, task_id } = listQuery.parse(req.query);
  const { db } = getAuth(req);

  let query = db.from(TABLES.entries).select('*');
  if (date) query = query.eq('entry_date', date);
  if (peer_id) query = query.eq('peer_id', peer_id);
  if (task_id) query = query.eq('task_id', task_id);

  // A day shows entries in the order you added them. A peer or a task shows the newest first.
  const ordered = date
    ? query.order('created_at', { ascending: true })
    : query.order('entry_date', { ascending: false }).order('created_at', { ascending: false }).limit(200);
  const { data, error } = await ordered;
  throwIfDbError(error);
  res.json(data);
});

entriesRouter.post('/', async (req, res) => {
  const input = entryInputSchema.parse(req.body);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.entries).insert(input).select().single();
  throwIfDbError(error);
  res.status(201).json(data);
});

entriesRouter.patch('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const changes = entryUpdateSchema.parse(req.body);
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'Send at least one field to change.');
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.entries).update(changes).eq('id', id).select().maybeSingle();
  throwIfDbError(error);
  if (!data) throw new HttpError(404, 'The entry was not found.');
  res.json(data);
});

entriesRouter.delete('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.entries).delete().eq('id', id).select('id');
  throwIfDbError(error);
  if (!data?.length) throw new HttpError(404, 'The entry was not found.');
  res.status(204).end();
});
