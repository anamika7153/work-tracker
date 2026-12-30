import type {
  Entry,
  EntryInput,
  EntryUpdate,
  Peer,
  PeerWithStats,
  Project,
  ProjectInput,
  Task,
  TaskEventInput,
  TaskEventUpdate,
  TaskInput,
  TaskUpdate,
} from '../shared/schemas';
import { supabase } from './supabase';

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as T;
  const json = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(json?.error ?? `The request failed (${response.status}).`);
  return json as T;
}

export const api = {
  /** Send one of: date, peer_id or task_id. */
  listEntries: (query: { date?: string; peer_id?: string; task_id?: string }) =>
    request<Entry[]>('GET', `/entries?${new URLSearchParams(query as Record<string, string>)}`),
  createEntry: (input: EntryInput) => request<Entry>('POST', '/entries', input),
  updateEntry: (id: string, changes: EntryUpdate) => request<Entry>('PATCH', `/entries/${id}`, changes),
  deleteEntry: (id: string) => request<void>('DELETE', `/entries/${id}`),

  listProjects: () => request<Project[]>('GET', '/projects'),
  createProject: (input: ProjectInput) => request<Project>('POST', '/projects', input),
  updateProject: (id: string, changes: Partial<ProjectInput>) => request<Project>('PATCH', `/projects/${id}`, changes),
  deleteProject: (id: string) => request<void>('DELETE', `/projects/${id}`),

  listPeers: () => request<PeerWithStats[]>('GET', '/peers'),
  createPeer: (name: string) => request<PeerWithStats>('POST', '/peers', { name }),
  updatePeer: (id: string, name: string) => request<Peer>('PATCH', `/peers/${id}`, { name }),
  deletePeer: (id: string) => request<void>('DELETE', `/peers/${id}`),

  listTasks: () => request<Task[]>('GET', '/tasks'),
  createTask: (input: TaskInput) => request<Task>('POST', '/tasks', input),
  updateTask: (id: string, changes: TaskUpdate) => request<Task>('PATCH', `/tasks/${id}`, changes),
  deleteTask: (id: string) => request<void>('DELETE', `/tasks/${id}`),
  addTaskEvent: (taskId: string, input: TaskEventInput) => request<Task>('POST', `/tasks/${taskId}/events`, input),
  updateTaskEvent: (taskId: string, eventId: string, changes: TaskEventUpdate) =>
    request<Task>('PATCH', `/tasks/${taskId}/events/${eventId}`, changes),
  deleteTaskEvent: (taskId: string, eventId: string) => request<Task>('DELETE', `/tasks/${taskId}/events/${eventId}`),
};
