import { Router } from 'express';
import { z } from 'zod';
import { projectInputSchema, projectUpdateSchema } from '../../shared/schemas';
import { getAuth } from '../auth';
import { HttpError, throwIfDbError } from '../errors';
import { TABLES } from '../tables';

export const projectsRouter = Router();

const idParam = z.uuid();

projectsRouter.get('/', async (req, res) => {
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.projects).select('id, name, color').order('name');
  throwIfDbError(error);
  res.json(data);
});

projectsRouter.post('/', async (req, res) => {
  const input = projectInputSchema.parse(req.body);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.projects).insert(input).select('id, name, color').single();
  throwIfDbError(error);
  res.status(201).json(data);
});

projectsRouter.patch('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const changes = projectUpdateSchema.parse(req.body);
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'Send at least one field to change.');
  const { db } = getAuth(req);
  const { data, error } = await db
    .from(TABLES.projects)
    .update(changes)
    .eq('id', id)
    .select('id, name, color')
    .maybeSingle();
  throwIfDbError(error);
  if (!data) throw new HttpError(404, 'The project was not found.');
  res.json(data);
});

projectsRouter.delete('/:id', async (req, res) => {
  const id = idParam.parse(req.params.id);
  const { db } = getAuth(req);
  const { data, error } = await db.from(TABLES.projects).delete().eq('id', id).select('id');
  throwIfDbError(error);
  if (!data?.length) throw new HttpError(404, 'The project was not found.');
  res.status(204).end();
});
