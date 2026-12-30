-- Phase 2: peers, tasks and task events.
-- Run this file after 0001_init.sql.
--
-- "Me" is stored as a null peer id. A peer is a contact for now.
-- A task has its own creation time. Every other step (assigned, picked up, and so on) is a row in task_events.
-- Times can be edited. The original time is kept in a column that the database does not let anyone change.

-- 1. Remove the old follow-up entry type. A follow-up is now a task.
update public.work_tracker_entries set type = 'task' where type = 'followup';
alter table public.work_tracker_entries drop constraint work_tracker_entries_type_check;
alter table public.work_tracker_entries
  add constraint work_tracker_entries_type_check check (type in ('discussion', 'task', 'research', 'plan'));

-- 2. Peers.
create table public.work_tracker_peers (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 3. Tasks. A peer cannot be deleted while a task or event uses the peer. This keeps the history true.
create table public.work_tracker_tasks (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id          uuid references public.work_tracker_projects (id) on delete set null,
  origin_entry_id     uuid references public.work_tracker_entries (id) on delete set null,
  created_by_peer_id  uuid references public.work_tracker_peers (id) on delete restrict,
  title               text not null check (char_length(title) between 1 and 200),
  kind                text not null default 'task' check (kind in ('task', 'bug', 'requirement')),
  description         text not null default '' check (char_length(description) <= 10000),
  findings            text not null default '' check (char_length(findings) <= 10000),
  created_at          timestamptz not null default now(),
  original_created_at timestamptz not null default now(),
  logged_at           timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index work_tracker_tasks_user_created_idx on public.work_tracker_tasks (user_id, created_at desc);

-- 4. Task events.
create table public.work_tracker_task_events (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id              uuid not null references public.work_tracker_tasks (id) on delete cascade,
  type                 text not null check (type in
                         ('assigned', 'picked_up', 'blocked', 'unblocked', 'completed', 'reopened', 'cancelled')),
  actor_peer_id        uuid references public.work_tracker_peers (id) on delete restrict,
  assignee_peer_id     uuid references public.work_tracker_peers (id) on delete restrict,
  note                 text not null default '' check (char_length(note) <= 2000),
  occurred_at          timestamptz not null default now(),
  original_occurred_at timestamptz not null default now(),
  logged_at            timestamptz not null default now()
);

create index work_tracker_task_events_task_idx on public.work_tracker_task_events (task_id, occurred_at);

-- 5. Link entries to peers and tasks.
alter table public.work_tracker_entries
  add column peer_id uuid references public.work_tracker_peers (id) on delete restrict,
  add column task_id uuid references public.work_tracker_tasks (id) on delete set null;

create index work_tracker_entries_user_peer_idx on public.work_tracker_entries (user_id, peer_id);
create index work_tracker_entries_task_idx on public.work_tracker_entries (task_id);

-- 6. Keep the original times. The database sets them on insert and blocks any change.
create function public.work_tracker_tasks_keep_original() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.original_created_at := new.created_at;
  else
    new.original_created_at := old.original_created_at;
    new.logged_at := old.logged_at;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create function public.work_tracker_task_events_keep_original() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.original_occurred_at := new.occurred_at;
  else
    new.original_occurred_at := old.original_occurred_at;
    new.logged_at := old.logged_at;
  end if;
  return new;
end;
$$;

create trigger work_tracker_tasks_keep_original
  before insert or update on public.work_tracker_tasks
  for each row execute function public.work_tracker_tasks_keep_original();

create trigger work_tracker_task_events_keep_original
  before insert or update on public.work_tracker_task_events
  for each row execute function public.work_tracker_task_events_keep_original();

-- 7. Row Level Security.
alter table public.work_tracker_peers enable row level security;
alter table public.work_tracker_tasks enable row level security;
alter table public.work_tracker_task_events enable row level security;

grant select, insert, update, delete on public.work_tracker_peers, public.work_tracker_tasks, public.work_tracker_task_events to authenticated;

create policy peers_select on public.work_tracker_peers for select to authenticated using (user_id = auth.uid());
create policy peers_insert on public.work_tracker_peers for insert to authenticated with check (user_id = auth.uid());
create policy peers_update on public.work_tracker_peers for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy peers_delete on public.work_tracker_peers for delete to authenticated using (user_id = auth.uid());

-- In the checks below, each subquery runs with RLS. It can see only rows of the same user.
create policy tasks_select on public.work_tracker_tasks for select to authenticated using (user_id = auth.uid());
create policy tasks_insert on public.work_tracker_tasks for insert to authenticated
  with check (
    user_id = auth.uid()
    and (project_id is null or exists (select 1 from public.work_tracker_projects p where p.id = project_id))
    and (origin_entry_id is null or exists (select 1 from public.work_tracker_entries e where e.id = origin_entry_id))
    and (created_by_peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = created_by_peer_id))
  );
create policy tasks_update on public.work_tracker_tasks for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (project_id is null or exists (select 1 from public.work_tracker_projects p where p.id = project_id))
    and (origin_entry_id is null or exists (select 1 from public.work_tracker_entries e where e.id = origin_entry_id))
    and (created_by_peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = created_by_peer_id))
  );
create policy tasks_delete on public.work_tracker_tasks for delete to authenticated using (user_id = auth.uid());

create policy task_events_select on public.work_tracker_task_events for select to authenticated using (user_id = auth.uid());
create policy task_events_insert on public.work_tracker_task_events for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.work_tracker_tasks t where t.id = task_id)
    and (actor_peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = actor_peer_id))
    and (assignee_peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = assignee_peer_id))
  );
create policy task_events_update on public.work_tracker_task_events for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.work_tracker_tasks t where t.id = task_id)
    and (actor_peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = actor_peer_id))
    and (assignee_peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = assignee_peer_id))
  );
create policy task_events_delete on public.work_tracker_task_events for delete to authenticated using (user_id = auth.uid());

-- 8. Entries can now link to a peer and a task of the same user only.
drop policy entries_insert on public.work_tracker_entries;
drop policy entries_update on public.work_tracker_entries;

create policy entries_insert on public.work_tracker_entries for insert to authenticated
  with check (
    user_id = auth.uid()
    and (project_id is null or exists (select 1 from public.work_tracker_projects p where p.id = project_id))
    and (peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = peer_id))
    and (task_id is null or exists (select 1 from public.work_tracker_tasks t where t.id = task_id))
  );
create policy entries_update on public.work_tracker_entries for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (project_id is null or exists (select 1 from public.work_tracker_projects p where p.id = project_id))
    and (peer_id is null or exists (select 1 from public.work_tracker_peers p where p.id = peer_id))
    and (task_id is null or exists (select 1 from public.work_tracker_tasks t where t.id = task_id))
  );
