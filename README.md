# Work Tracker

A web app to log your daily work: tasks, research, plans, and discussions with peers.

**Status:** Phase 2. You can log your day, track peers and calls, and follow each task from creation to completion.

- **Day:** entries for one day. A discussion can name a peer and can start a follow-up task.
- **Tasks:** a task has a timeline. Each step (assigned, picked up, blocked, unblocked, completed, reopened, cancelled) has a person and a time. You can edit a time later. The app keeps the original time.
- **Peers:** call count and time for each peer, plus the tasks you share with them.
- **Projects:** a name and a color badge.

## Stack

- React, Vite and Chakra UI v3 (in `src/web`). Dark mode follows the system setting.
- Express (in `src/server`). It runs inside a Netlify function in production.
- Supabase for the database (Postgres) and login. Row Level Security (RLS) keeps each user's data private.

## Set up

1. Create a project at [supabase.com](https://supabase.com).
2. Open the SQL editor. Run these files **in this order**, one at a time:
   1. `supabase/migrations/0001_init.sql`
   2. `supabase/migrations/0002_peers_tasks.sql`

   Every table starts with `work_tracker_`, so they do not clash with other tables in the same Supabase project.
3. For development, open **Authentication > Providers > Email**. Turn off **Confirm email**. This lets you sign up without an email link.
4. Copy `.env.example` to `.env`. Fill in the values from **Project Settings > API**.
5. Run `npm install`.
6. Run `npm run dev`. Open http://localhost:5173.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API on port 3001 and the web app on port 5173 |
| `npm run build` | Builds the web app into `dist` |
| `npm run typecheck` | Checks the TypeScript types |

## Deploy to Netlify

1. Push this folder to a Git repository.
2. In Netlify, create a site from that repository. `netlify.toml` sets the build command and the function folder.
3. In **Site configuration > Environment variables**, add the four values from `.env.example`.
4. Deploy.

**Caution:** The free Netlify plan has a hard limit of 300 credits per month. When the credits run out, Netlify pauses all your projects. Watch the credit counter.

**Caution:** Anyone can sign up while the Supabase email provider allows sign-ups. When your peers have accounts, turn off sign-ups in **Authentication > Sign In / Providers**.

## How the code is arranged

- `src/shared` holds the types and the validation rules. The server and the web app both use them.
- `src/server/app.ts` builds the Express app. It does not know where it runs.
- `src/server/dev.ts` runs the app on a port. `netlify/functions/api.ts` runs it inside a function. To move to another host, change only these two files.
- `src/server/auth.ts` checks the Supabase token. Each request then uses a Supabase client with the user's token, so RLS limits every query.

## Task states

A task has no stored status. The app replays the steps in time order. Each step is allowed only from some states:

| State | Steps that you can add |
|---|---|
| Not assigned | assign, pick up, complete, cancel |
| Waiting for pickup | assign again, pick up, complete, cancel |
| In progress | assign again, block, complete, cancel |
| Blocked | unblock, complete, cancel |
| Done or cancelled | reopen |

The code is in `src/shared/taskState.ts`.

## Planned phases

3. Dashboard: board, tasks that need attention, activity feed, numbers.
4. MCP server and draft entries that you review.
5. Standup text, weekly summary, search.
6. GitHub commits and PRs.
7. Linear progress and history.
8. Sharing with peers.
9. claude.ai connection.
