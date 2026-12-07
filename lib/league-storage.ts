// Shared by the lazy bootstrap, migration script and isolated Postgres tests.
export const leagueSchema = [
  `create table if not exists buzzer.league_players (
    user_id text primary key references public.buzzer_user(id) on delete cascade,
    alias text not null unique,
    listed boolean not null default true
  )`,
  `create table if not exists buzzer.league_days (
    day date primary key,
    questions jsonb not null check (jsonb_array_length(questions) = 5)
  )`,
  `create table if not exists buzzer.league_scores (
    user_id text not null references buzzer.league_players(user_id) on delete cascade,
    day date not null references buzzer.league_days(day),
    correct smallint not null check (correct between 0 and 5),
    primary key (user_id, day)
  )`,
  "create index if not exists league_scores_day on buzzer.league_scores(day)",
  "revoke all on buzzer.league_players, buzzer.league_days, buzzer.league_scores from public",
] as const;

export const leagueJoin = `insert into buzzer.league_players(user_id,alias)
  values ($1,$2) on conflict (user_id) do update set listed = true`;
export const leagueLeave = `update buzzer.league_players set listed=false where user_id=$1`;
export const leagueRecord = `insert into buzzer.league_scores(user_id,day,correct)
  select p.user_id, $2::date, $3 from buzzer.league_players p where p.user_id=$1 and p.listed
  on conflict (user_id,day) do nothing`;

export const leagueBoard = `
  with totals as (
    select p.user_id,p.alias, (sum(s.correct) * $7::int)::int as points
    from buzzer.league_players p join buzzer.league_scores s using(user_id)
    where p.listed and s.day between $1::date and $6::date
    group by p.user_id,p.alias
  ), tiers as (
    select *, case when points >= $5::int then 'Elite' when points >= $4::int then 'Gold'
      when points >= $3::int then 'Silver' else 'Bronze' end as tier
    from totals
  ), ranked as (
    select *, rank() over(partition by tier order by points desc)::int as rank,
      count(*) over(partition by tier)::int as count,
      row_number() over(partition by tier order by points desc,alias)::int as position
    from tiers
  ), selected as (
    select coalesce((select tier from tiers where user_id=$2),'Bronze') as tier
  )
  select r.alias,r.points,r.rank,r.count,r.user_id=$2 as self from ranked r join selected s using(tier)
  where r.position <= 12 or r.user_id=$2
  order by r.position
`;
