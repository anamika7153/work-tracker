import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';

export interface AuthContext {
  userId: string;
  /** A Supabase client that acts as the user. RLS limits it to the user's own rows. */
  db: SupabaseClient;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** Return the auth context that requireUser set. */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new Error('requireUser must run before this handler');
  return req.auth;
}

/**
 * Check the Supabase access token in the Authorization header.
 * Then attach a client that uses the same token, so RLS applies to every query.
 */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    res.status(500).json({ error: 'The server is missing SUPABASE_URL or SUPABASE_ANON_KEY.' });
    return;
  }

  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Sign in first.' });
    return;
  }

  const db = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({ error: 'The session is not valid. Sign in again.' });
    return;
  }

  req.auth = { userId: data.user.id, db };
  next();
}
