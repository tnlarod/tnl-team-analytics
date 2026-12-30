create extension if not exists pgcrypto;

create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text, created_at timestamptz not null default now());
create table if not exists public.organizations (id uuid primary key default gen_random_uuid(), name text not null, owner_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create table if not exists public.organization_members (organization_id uuid not null references public.organizations(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, role text not null check (role in ('owner','coach','analyst','player')), primary key (organization_id,user_id));
create table if not exists public.team_workspaces (id uuid primary key default gen_random_uuid(), organization_id uuid references public.organizations(id) on delete cascade, owner_id uuid references auth.users(id) on delete cascade, name text, data jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.riot_matches (match_id text primary key, region text not null, queue_id integer, played_at timestamptz, payload jsonb not null, imported_at timestamptz not null default now());
create table if not exists public.sync_jobs (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.team_workspaces(id) on delete cascade, status text not null check (status in ('queued','running','cooldown','complete','failed')), cursor jsonb not null default '{}'::jsonb, error text, updated_at timestamptz not null default now());

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.team_workspaces enable row level security;
alter table public.riot_matches enable row level security;
alter table public.sync_jobs enable row level security;

create policy "users read own profile" on public.profiles for select using (auth.uid()=id);
create policy "users update own profile" on public.profiles for update using (auth.uid()=id);
create policy "members read organizations" on public.organizations for select using (owner_id=auth.uid() or exists(select 1 from public.organization_members m where m.organization_id=id and m.user_id=auth.uid()));
create policy "owners manage organizations" on public.organizations for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());
create policy "members read memberships" on public.organization_members for select using (user_id=auth.uid());
create policy "workspace members read" on public.team_workspaces for select using (owner_id=auth.uid() or exists(select 1 from public.organization_members m where m.organization_id=team_workspaces.organization_id and m.user_id=auth.uid()));
create policy "workspace owners write" on public.team_workspaces for all using (owner_id=auth.uid()) with check (owner_id=auth.uid());

create index if not exists team_workspaces_owner_idx on public.team_workspaces(owner_id);
create index if not exists team_workspaces_organization_idx on public.team_workspaces(organization_id);
create index if not exists riot_matches_played_at_idx on public.riot_matches(played_at desc);
create index if not exists sync_jobs_workspace_idx on public.sync_jobs(workspace_id);
