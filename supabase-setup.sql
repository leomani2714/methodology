-- Run in the Supabase SQL Editor to create or secure the shared workspace.

create table if not exists public.workspace_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'member' check (role in ('admin', 'manager', 'member', 'viewer')),
  manager text not null default '',
  unit_id text not null default '',
  team_id text not null default '',
  capacity integer not null default 40,
  updated_at timestamptz not null default now()
);

alter table public.workspace_members enable row level security;

create or replace function public.workspace_member_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.workspace_members
  where user_id = auth.uid()
  limit 1
$$;

revoke all on function public.workspace_member_role() from public;
grant execute on function public.workspace_member_role() to authenticated;

drop policy if exists "Authenticated users can read team members" on public.workspace_members;
create policy "Authenticated users can read team members"
  on public.workspace_members for select to authenticated using (true);

drop policy if exists "Users can create their member record" on public.workspace_members;
create policy "Users can create their member record"
  on public.workspace_members for insert to authenticated
  with check (auth.uid() = user_id and role in ('member', 'viewer'));

drop policy if exists "Users can update their member record" on public.workspace_members;
create policy "Users can update their member record"
  on public.workspace_members for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and role = public.workspace_member_role()
  );

drop policy if exists "Managers and admins can manage team members" on public.workspace_members;
create policy "Managers and admins can manage team members"
  on public.workspace_members for all to authenticated
  using (public.workspace_member_role() in ('admin', 'manager'))
  with check (public.workspace_member_role() in ('admin', 'manager'));

revoke all on public.workspace_members from anon;
grant select, insert, update on public.workspace_members to authenticated;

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
  on public.workspace_state for insert to authenticated
  with check (public.workspace_member_role() in ('admin', 'manager', 'member'));

drop policy if exists "Signed-in team members can update workspace" on public.workspace_state;
drop policy if exists "Public app users can update workspace" on public.workspace_state;
drop policy if exists "Authenticated team members can update workspace" on public.workspace_state;
create policy "Authenticated team members can update workspace"
  on public.workspace_state for update to authenticated
  using (public.workspace_member_role() in ('admin', 'manager', 'member'))
  with check (public.workspace_member_role() in ('admin', 'manager', 'member'));

revoke all on public.workspace_state from anon;
grant select, insert, update on public.workspace_state to authenticated;

-- Enable workspace_state in the supabase_realtime publication.
