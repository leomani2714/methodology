-- Run in the Supabase SQL Editor to create or secure the shared workspace.
create table if not exists public.workspace_state (
  id text primary key check (id = 'main'),
  content jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.workspace_state enable row level security;

drop policy if exists "Signed-in team members can read workspace" on public.workspace_state;
drop policy if exists "Public app users can read workspace" on public.workspace_state;
drop policy if exists "Authenticated team members can read workspace" on public.workspace_state;
create policy "Authenticated team members can read workspace"
  on public.workspace_state for select to authenticated using (true);

drop policy if exists "Signed-in team members can create workspace" on public.workspace_state;
drop policy if exists "Public app users can create workspace" on public.workspace_state;
drop policy if exists "Authenticated team members can create workspace" on public.workspace_state;
create policy "Authenticated team members can create workspace"
  on public.workspace_state for insert to authenticated with check (true);

drop policy if exists "Signed-in team members can update workspace" on public.workspace_state;
drop policy if exists "Public app users can update workspace" on public.workspace_state;
drop policy if exists "Authenticated team members can update workspace" on public.workspace_state;
create policy "Authenticated team members can update workspace"
  on public.workspace_state for update to authenticated using (true) with check (true);

revoke all on public.workspace_state from anon;
grant select, insert, update on public.workspace_state to authenticated;

-- Enable workspace_state in the supabase_realtime publication.
