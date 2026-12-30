import { Router } from 'express';
import { z } from 'zod';
import type { PeerWithStats } from '../../shared/schemas';
import { peerInputSchema } from '../../shared/schemas';
import { getAuth } from '../auth';
import { HttpError, throwIfDbError } from '../errors';
import { TABLES } from '../tables';

export const peersRouter = Router();

const idParam = z.uuid();
const PAGE_SIZE = 1000;

// Each peer comes with the number of calls, the total minutes and the date of the last call.
peersRouter.get('/', async (req, res) => {
  const { db } = getAuth(req);

  const { data: peers, error: peersError } = await db.from(TABLES.peers).select('id, name').order('name');
  throwIfDbError(peersError);

  // Supabase returns at most 1000 rows for each request, so read the entries page by page.
  const stats = new Map<string, Omit<PeerWithStats, 'id' | 'name'>>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await db
      .from(TABLES.entries)
      .select('peer_id, duration_minutes, entry_date')
      .not('peer_id', 'is', null)
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    throwIfDbError(error);
    for (const row of data ?? []) {
      const stat = stats.get(row.peer_id) ?? { call_count: 0, total_minutes: 0, last_call_date: null };
      stat.call_count += 1;
      stat.total_minutes += row.duration_minutes ?? 0;
      if (!stat.last_call_date || row.entry_date > stat.last_call_date) stat.last_call_date = row.entry_date;
      stats.set(row.peer_id, stat);
    }
    if ((data?.length ?? 0) < PAGE_SIZE) break;
  }

  const result: PeerWithStats[] = (peers ?? []).map((peer) => ({
    ...peer,
    ...(stats.get(peer.id) ?? { call_count: 0, total_minutes: 0, last_call_date: null }),
  }));
  res.json(result);
});

peersRouter.post('/', async (req, res) => {
  const input = peerInputSchema.parse(req.body);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.peers).insert(input).select('id, name').single();
  throwIfDbError(error);
  res.status(201).json({ ...data, call_count: 0, total_minutes: 0, last_call_date: null });
});

peersRouter.patch('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const input = peerInputSchema.parse(req.body);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.peers).update(input).eq('id', id).select('id, name').maybeSingle();
  throwIfDbError(error);
  if (!data) throw new HttpError(404, 'The peer was not found.');
  res.json(data);
});

peersRouter.delete('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.peers).delete().eq('id', id).select('id');
  // The database blocks the delete while a call, task or event uses the peer. This keeps the history true.
  if (error?.code === '23503') {
    throw new HttpError(409, 'This peer is used in a call, a task or a task step. Remove those first.');
  }
  throwIfDbError(error);
  if (!data?.length) throw new HttpError(404, 'The peer was not found.');
  res.status(204).end();
});
