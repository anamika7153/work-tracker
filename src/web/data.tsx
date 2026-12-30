import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { PeerWithStats, Project, Task } from '../shared/schemas';
import { api } from './api';

// Projects, peers and tasks are used on several pages, so they load once here after sign-in.

interface DataValue {
  projects: Project[];
  peers: PeerWithStats[];
  tasks: Task[];
  /** The last error from loading. It is empty when all loads worked. */
  loadError: string;
  reloadProjects: () => Promise<void>;
  /** Reload the peers. Call this after a change to a call, because the peers carry call counts. */
  reloadPeers: () => Promise<void>;
  reloadTasks: () => Promise<void>;
  /** Put a task that the server returned into the list. It replaces the task with the same id. */
  upsertTask: (task: Task) => void;
  removeTask: (id: string) => void;
}

const DataContext = createContext<DataValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [peers, setPeers] = useState<PeerWithStats[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadError, setLoadError] = useState('');

  /** Run a load. Show the error if it fails. */
  const load = useCallback(async <T,>(request: () => Promise<T>, apply: (value: T) => void) => {
    try {
      apply(await request());
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load data.');
    }
  }, []);

  const reloadProjects = useCallback(() => load(api.listProjects, setProjects), [load]);
  const reloadPeers = useCallback(() => load(api.listPeers, setPeers), [load]);
  const reloadTasks = useCallback(() => load(api.listTasks, setTasks), [load]);

  useEffect(() => {
    void Promise.all([reloadProjects(), reloadPeers(), reloadTasks()]);
  }, [reloadProjects, reloadPeers, reloadTasks]);

  const upsertTask = useCallback((task: Task) => {
    setTasks((current) =>
      current.some((item) => item.id === task.id)
        ? current.map((item) => (item.id === task.id ? task : item))
        : [task, ...current],
    );
  }, []);

  const removeTask = useCallback((id: string) => {
    setTasks((current) => current.filter((task) => task.id !== id));
  }, []);

  const value = useMemo(
    () => ({
      projects,
      peers,
      tasks,
      loadError,
      reloadProjects,
      reloadPeers,
      reloadTasks,
      upsertTask,
      removeTask,
    }),
    [projects, peers, tasks, loadError, reloadProjects, reloadPeers, reloadTasks, upsertTask, removeTask],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataValue {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData must be used inside DataProvider');
  return value;
}
