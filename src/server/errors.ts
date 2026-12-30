import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The error shape that supabase-js returns. */
interface DbError {
  code?: string;
  message: string;
}

/** Turn a Supabase error into an HttpError, or return when there is no error. */
export function throwIfDbError(error: DbError | null): void {
  if (!error) return;
  if (error.code === '23505') throw new HttpError(409, 'An item with this name already exists.');
  if (error.code === '23503') throw new HttpError(400, 'A linked item does not exist.');
  if (error.code === '42501') throw new HttpError(403, 'You cannot use this item.');
  console.error('Database error:', error);
  throw new HttpError(500, 'The database request failed.');
}

/** Return the row of a query that must return one row. Throw when the query failed or returned no row. */
export function unwrapOne<T>(result: { data: T; error: DbError | null }): NonNullable<T> {
  throwIfDbError(result.error);
  if (result.data === null || result.data === undefined) throw new HttpError(500, 'The database returned no row.');
  return result.data;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'The request is not valid.', issues: err.issues });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
};
