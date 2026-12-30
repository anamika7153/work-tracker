import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = Boolean(url && anonKey);

// createClient throws on an empty value, so use a placeholder when the setup is missing.
// main.tsx shows a setup message in that case and never calls Supabase.
export const supabase = createClient(url || 'http://localhost', anonKey || 'missing');
