-- Run in a new Supabase project with the SQL Editor or Supabase CLI.
-- All user-owned data is protected by RLS. Never use a service-role key in this app.

create table if not exists public.furai_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  major text not null default '',
  archetype text not null default 'coder',
  archetype_jp text not null default '自習',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.furai_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sound_enabled boolean not null default true,
  sensitivity text not null default 'medium' check (sensitivity in ('low', 'medium', 'high')),
  potato_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.furai_calibrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  head_shoulder_ratio double precision not null,
  shoulder_width_rel double precision not null,
  shoulder_tilt double precision not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists furai_calibrations_user_idx on public.furai_calibrations(user_id, created_at desc);

create table if not exists public.furai_study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('focus', 'break')),
  status text not null check (status in ('completed', 'skipped')),
  sprint_number integer not null check (sprint_number > 0),
  planned_duration_sec integer not null check (planned_duration_sec between 1 and 14400),
  actual_duration_sec integer not null check (actual_duration_sec >= 0 and actual_duration_sec <= planned_duration_sec),
  upright_seconds integer not null default 0 check (upright_seconds >= 0),
  slouch_seconds integer not null default 0 check (slouch_seconds >= 0),
  upright_score integer check (upright_score between 0 and 100),
  slouch_alert_count integer not null default 0 check (slouch_alert_count >= 0),
  created_at timestamptz not null default now()
);
create index if not exists furai_study_sessions_user_idx on public.furai_study_sessions(user_id, created_at desc);

alter table public.furai_profiles enable row level security;
alter table public.furai_preferences enable row level security;
alter table public.furai_calibrations enable row level security;
alter table public.furai_study_sessions enable row level security;

drop policy if exists "profile owner select" on public.furai_profiles;
create policy "profile owner select" on public.furai_profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "profile owner insert" on public.furai_profiles;
create policy "profile owner insert" on public.furai_profiles for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "profile owner update" on public.furai_profiles;
create policy "profile owner update" on public.furai_profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "preferences owner all" on public.furai_preferences;
create policy "preferences owner all" on public.furai_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "calibrations owner all" on public.furai_calibrations;
create policy "calibrations owner all" on public.furai_calibrations for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "sessions owner all" on public.furai_study_sessions;
create policy "sessions owner all" on public.furai_study_sessions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.furai_profiles to authenticated;
grant select, insert, update, delete on public.furai_preferences, public.furai_calibrations, public.furai_study_sessions to authenticated;
revoke all on public.furai_profiles, public.furai_preferences, public.furai_calibrations, public.furai_study_sessions from anon;

create or replace function public.furai_create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.furai_profiles (id, name, major, archetype, archetype_jp)
  values (
    new.id,
    coalesce(nullif(left(new.raw_user_meta_data ->> 'name', 100), ''), split_part(new.email, '@', 1)),
    coalesce(left(new.raw_user_meta_data ->> 'major', 100), ''),
    coalesce(left(new.raw_user_meta_data ->> 'archetype', 30), 'coder'),
    coalesce(left(new.raw_user_meta_data ->> 'archetype_jp', 30), '自習')
  ) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.furai_create_profile() from public, anon, authenticated;
drop trigger if exists furai_auth_user_created on auth.users;
create trigger furai_auth_user_created after insert on auth.users for each row execute function public.furai_create_profile();

create or replace view public.furai_user_stats with (security_invoker = true) as
select user_id,
  count(*) filter (where mode = 'focus' and status = 'completed' and actual_duration_sec >= planned_duration_sec) as total_sprints,
  round(avg(upright_score)) as avg_score,
  count(distinct created_at::date) filter (where mode = 'focus' and status = 'completed') as active_days
from public.furai_study_sessions group by user_id;
grant select on public.furai_user_stats to authenticated;
revoke all on public.furai_user_stats from anon;

create or replace function public.furai_reset_data()
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.furai_study_sessions where user_id = (select auth.uid());
  delete from public.furai_calibrations where user_id = (select auth.uid());
  delete from public.furai_preferences where user_id = (select auth.uid());
end;
$$;
revoke all on function public.furai_reset_data() from public, anon;
grant execute on function public.furai_reset_data() to authenticated;
