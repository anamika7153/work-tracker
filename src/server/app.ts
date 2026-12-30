import express from 'express';
import { requireUser } from './auth';
import { errorHandler } from './errors';
import { entriesRouter } from './routes/entries';
import { peersRouter } from './routes/peers';
import { projectsRouter } from './routes/projects';
import { tasksRouter } from './routes/tasks';

/**
 * Build the Express app. This file does not know where it runs.
 * src/server/dev.ts runs it on a port. netlify/functions/api.ts runs it inside a function.
 */
export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use(requireUser);
  api.use('/entries', entriesRouter);
  api.use('/projects', projectsRouter);
  api.use('/peers', peersRouter);
  api.use('/tasks', tasksRouter);

  // Netlify may pass either path to the function, so the API answers on both.
  app.use('/api', api);
  app.use('/.netlify/functions/api', api);

  app.use(errorHandler);
  return app;
}
