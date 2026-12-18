alter table public.furai_study_sessions
  add column if not exists topic text check (length(topic) <= 120),
  add column if not exists reflection text check (length(reflection) <= 2000),
  add column if not exists milestone text check (length(milestone) <= 240);
notify pgrst, 'reload schema';
