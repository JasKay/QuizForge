create table if not exists buzzer.user_preferences (
  user_id text primary key references public.buzzer_user(id) on delete cascade,
  goal text not null check (goal in ('curiosity','competition','team','host')),
  focus text[] not null default '{}',
  updated_at timestamptz not null default now(),
  check (cardinality(focus) <= 3)
);
revoke all on buzzer.user_preferences from public;
