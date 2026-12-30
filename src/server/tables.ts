// Every table name starts with work_tracker_ because this Supabase project also holds tables of other apps.
export const TABLES = {
  projects: 'work_tracker_projects',
  entries: 'work_tracker_entries',
  peers: 'work_tracker_peers',
  tasks: 'work_tracker_tasks',
  taskEvents: 'work_tracker_task_events',
} as const;
