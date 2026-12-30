-- Phase 1: projects and entries.
-- Run this file once in the Supabase SQL editor.
-- Row Level Security (RLS) makes sure each user can read and change only their own rows.

create table public.work_tracker_projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  color      text not null default '#6366f1' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.work_tracker_entries (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id       uuid references public.work_tracker_projects (id) on delete set null,
  entry_date       date not null,
  type             text not null check (type in ('discussion', 'task', 'research', 'plan', 'followup')),
  status           text not null check (status in ('discussed', 'researching', 'planned', 'in_progress', 'done', 'blocked')),
  title            text not null check (char_length(title) between 1 and 200),
  notes            text not null default '' check (char_length(notes) <= 10000),
  duration_minutes integer check (duration_minutes between 0 and 1440),
  tags             text[] not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index work_tracker_entries_user_date_idx on public.work_tracker_entries (user_id, entry_date);

create function public.work_tracker_set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger work_tracker_entries_set_updated_at
  before update on public.work_tracker_entries
  for each row execute function public.work_tracker_set_updated_at();

alter table public.work_tracker_projects enable row level security;
alter table public.work_tracker_entries enable row level security;

grant select, insert, update, delete on public.work_tracker_projects, public.work_tracker_entries to authenticated;

create policy projects_select on public.work_tracker_projects for select to authenticated
  using (user_id = auth.uid());
create policy projects_insert on public.work_tracker_projects for insert to authenticated
  with check (user_id = auth.uid());
create policy projects_update on public.work_tracker_projects for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy projects_delete on public.work_tracker_projects for delete to authenticated
  using (user_id = auth.uid());

-- An entry can link only to a project of the same user.
-- The subquery below runs with RLS, so it cannot see projects of other users.
create policy entries_select on public.work_tracker_entries for select to authenticated
  using (user_id = auth.uid());
create policy entries_insert on public.work_tracker_entries for insert to authenticated
  with check (
    user_id = auth.uid()
    and (project_id is null or exists (select 1 from public.work_tracker_projects p where p.id = project_id))
  );
create policy entries_update on public.work_tracker_entries for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (project_id is null or exists (select 1 from public.work_tracker_projects p where p.id = project_id))
  );
create policy entries_delete on public.work_tracker_entries for delete to authenticated
  using (user_id = auth.uid());
