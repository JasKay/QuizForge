// All matchmaking, answer recording, and time decisions run in the database.
export const duelSchema = [
  `create table if not exists buzzer.live_duel_queue (
    user_id text primary key references public.buzzer_user(id) on delete cascade,
    entered timestamptz not null default clock_timestamp(),
    heartbeat timestamptz not null default clock_timestamp()
  )`,
  `create table if not exists buzzer.live_duels (
    id uuid primary key,
    questions jsonb not null check (jsonb_array_length(questions) = 10),
    round smallint not null default 0 check (round between 0 and 9),
    opens timestamptz not null,
    reveal timestamptz not null,
    finished timestamptz,
    forfeit text,
    created timestamptz not null default clock_timestamp()
  )`,
  "alter table buzzer.live_duels add column if not exists bot jsonb",
  `create table if not exists buzzer.live_duel_players (
    user_id text primary key references public.buzzer_user(id) on delete cascade,
    duel_id uuid not null references buzzer.live_duels(id) on delete cascade
  )`,
  `create table if not exists buzzer.live_duel_seats (
    duel_id uuid references buzzer.live_duels(id) on delete cascade,
    user_id text not null,
    alias text not null,
    points integer not null default 0,
    correct smallint not null default 0,
    primary key(duel_id,user_id)
  )`,
  `create table if not exists buzzer.live_duel_answers (
    duel_id uuid not null,
    user_id text not null,
    round smallint not null check (round between 0 and 9),
    pick smallint not null check (pick between 0 and 3),
    points integer not null,
    primary key(duel_id,user_id,round),
    foreign key(duel_id,user_id) references buzzer.live_duel_seats on delete cascade
  )`,
  "create index if not exists live_duels_created on buzzer.live_duels(created)",
  "create index if not exists live_duel_queue_entered on buzzer.live_duel_queue(entered)",
  "revoke all on buzzer.live_duel_queue,buzzer.live_duels,buzzer.live_duel_players,buzzer.live_duel_seats,buzzer.live_duel_answers from public",
  `create or replace function buzzer.live_duel_action(
    actor text, command text, new_id uuid, deck jsonb, expected_duel uuid, expected_round int, choice int
  ) returns jsonb language plpgsql set search_path = pg_catalog as $fn$
  declare
    m buzzer.live_duels%rowtype;
    own buzzer.live_duel_seats%rowtype;
    rival buzzer.live_duel_seats%rowtype;
    opponent text;
    t timestamptz;
    q jsonb;
    pstate text;
    selected int;
    earned int;
    valid boolean;
    other_locked boolean;
    result text;
    moved boolean := false;
    cpu_id text;
    cpu_due timestamptz;
    cpu_pick int;
    cpu_correct boolean;
    cpu_points int;
    duration constant int := 10000;
  begin
    -- Coordinate queue transitions, never lock the queue for ordinary gameplay.
    if command in ('find','bot','cancel') then
      perform pg_advisory_xact_lock(761544219);
    end if;
    select d.* into m from buzzer.live_duel_players p join buzzer.live_duels d on d.id=p.duel_id
      where p.user_id=actor for update of d;
    t := clock_timestamp();
    if m.id is not null and m.finished is null then
      -- Catch up even after both clients disconnect. Opening and cutoff always use server time.
      while m.finished is null loop
        if m.bot is not null then
          cpu_id := 'cpu:' || m.id::text;
          cpu_due := m.opens + ((m.bot->'moves'->m.round->>'delay')::int * interval '1 millisecond');
          if t >= cpu_due and cpu_due < m.reveal then
            cpu_pick := (m.bot->'moves'->m.round->>'pick')::int;
            cpu_correct := cpu_pick=(m.questions->m.round->>'answerIndex')::int;
            cpu_points := case when cpu_correct then 700+greatest(0, floor(300 * extract(epoch from (m.opens+interval '10 seconds'-cpu_due)) / 10)::int) else 0 end;
            insert into buzzer.live_duel_answers(duel_id,user_id,round,pick,points)
              values(m.id,cpu_id,m.round,cpu_pick,cpu_points) on conflict do nothing;
            if found then
              update buzzer.live_duel_seats set points=points+cpu_points,correct=correct+cpu_correct::int where duel_id=m.id and user_id=cpu_id;
              if exists (select from buzzer.live_duel_answers where duel_id=m.id and round=m.round and user_id=actor) then
                m.reveal := cpu_due;
                moved := true;
              end if;
            end if;
          end if;
        end if;
        exit when t < m.reveal + interval '2 seconds';
        moved := true;
        if m.round = 9 then m.finished := m.reveal + interval '2 seconds';
        else
          m.round := m.round + 1;
          m.opens := m.reveal + interval '2 seconds';
          m.reveal := m.opens + interval '10 seconds';
        end if;
      end loop;
      if moved then
        update buzzer.live_duels set round=m.round,opens=m.opens,reveal=m.reveal,finished=m.finished where id=m.id;
      end if;
    end if;

    if command = 'bot' and (m.id is null or m.finished is not null) then
      -- Prefer any human pairing already committed. Otherwise detach from the queue atomically.
      delete from buzzer.live_duel_players where user_id=actor;
      delete from buzzer.live_duel_queue where user_id=actor;
      insert into buzzer.live_duels(id,questions,opens,reveal,bot)
        values(new_id,deck->'questions',t+interval '4 seconds',t+interval '14 seconds',deck->'bot') returning * into m;
      insert into buzzer.live_duel_players(user_id,duel_id) values(actor,m.id);
      insert into buzzer.live_duel_seats(duel_id,user_id,alias)
        values(m.id,actor,'You'),(m.id,'cpu:'||m.id::text,m.bot->>'name');
    end if;

    if command = 'find' and (m.id is null or m.finished is not null) then
      delete from buzzer.live_duel_players where user_id=actor;
      -- Only fresh, explicitly searching players are eligible. No stale queue or self-match.
      delete from buzzer.live_duel_queue where heartbeat < t - interval '12 seconds';
      delete from buzzer.live_duels where created < t - interval '1 hour';
      select user_id into opponent from buzzer.live_duel_queue
        where user_id <> actor and heartbeat >= t - interval '12 seconds'
        order by entered,user_id limit 1 for update;
      if opponent is null then
        insert into buzzer.live_duel_queue(user_id,entered,heartbeat) values(actor,t,t)
        on conflict(user_id) do update set heartbeat=excluded.heartbeat;
        return jsonb_build_object('state','searching','now',floor(extract(epoch from t)*1000));
      end if;
      delete from buzzer.live_duel_queue where user_id in(actor,opponent);
      insert into buzzer.live_duels(id,questions,opens,reveal) values(new_id,deck,t+interval '4 seconds',t+interval '14 seconds') returning * into m;
      insert into buzzer.live_duel_players(user_id,duel_id) values(actor,m.id),(opponent,m.id);
      insert into buzzer.live_duel_seats(duel_id,user_id,alias) values(m.id,actor,'Comet'),(m.id,opponent,'Nova');
    end if;

    if m.id is null then
      if command = 'cancel' then delete from buzzer.live_duel_queue where user_id=actor; end if;
      if command = 'pulse' then
        update buzzer.live_duel_queue set heartbeat=t where user_id=actor and heartbeat >= t-interval '12 seconds';
        if found then
          return jsonb_build_object('state','searching','now',floor(extract(epoch from t)*1000));
        end if;
        -- A pairing can commit while the heartbeat waits for the queue row.
        select d.* into m from buzzer.live_duel_players p join buzzer.live_duels d on d.id=p.duel_id
          where p.user_id=actor for update of d;
        t := clock_timestamp();
      end if;
      if m.id is null then return jsonb_build_object('state','idle','now',floor(extract(epoch from t)*1000)); end if;
    end if;

    q := m.questions -> m.round;
    if command = 'forfeit' and m.finished is null and expected_duel = m.id then
      m.finished := t; m.forfeit := actor;
      update buzzer.live_duels set finished=t,forfeit=actor where id=m.id;
    elsif command = 'answer' and m.finished is null and expected_duel=m.id and expected_round=m.round
       and choice between 0 and 3 and t >= m.opens and t < m.reveal then
      valid := choice=(q->>'answerIndex')::int;
      earned := case when valid then 700+greatest(0, floor(300 * extract(epoch from (m.opens+interval '10 seconds'-t)) / 10)::int) else 0 end;
      insert into buzzer.live_duel_answers(duel_id,user_id,round,pick,points) values(m.id,actor,m.round,choice,earned)
        on conflict do nothing;
      if found then
        update buzzer.live_duel_seats set points=points+earned,correct=correct+valid::int where duel_id=m.id and user_id=actor;
        if (select count(*) from buzzer.live_duel_answers where duel_id=m.id and round=m.round)=2 then
          m.reveal := t;
          update buzzer.live_duels set reveal=t where id=m.id;
        end if;
      end if;
    end if;

    select * into own from buzzer.live_duel_seats where duel_id=m.id and user_id=actor;
    select * into rival from buzzer.live_duel_seats where duel_id=m.id and user_id<>actor;
    select pick,points into selected,earned from buzzer.live_duel_answers where duel_id=m.id and user_id=actor and round=m.round;
    select exists(select 1 from buzzer.live_duel_answers where duel_id=m.id and user_id=rival.user_id and round=m.round) into other_locked;
    pstate := case when m.finished is not null then 'finished' when t<m.opens then 'ready' when t<m.reveal then 'question' else 'reveal' end;
    result := case when pstate <> 'finished' then null when m.forfeit=actor then 'loss' when m.forfeit=rival.user_id then 'win'
       when own.points>rival.points then 'win' when own.points<rival.points then 'loss' else 'draw' end;
    return jsonb_build_object(
      'state',pstate,'duel',m.id,'now',floor(extract(epoch from t)*1000),
      'index',m.round,'duration',duration,
      'remainingUntil',case when pstate<>'finished' then floor(extract(epoch from
        (case when pstate='ready' then m.opens when pstate='question' then m.reveal else m.reveal+interval '2 seconds' end))*1000) else null end,
      'player',jsonb_build_object('name',own.alias,'points',own.points-case when pstate='question' then coalesce(earned,0) else 0 end,
        'correct',case when pstate<>'question' then own.correct else 0 end,'locked',selected is not null),
      'opponent',jsonb_build_object('name',rival.alias,'cpu',m.bot->>'difficulty','points',rival.points-case when pstate='question' then coalesce(
        (select points from buzzer.live_duel_answers where duel_id=m.id and user_id=rival.user_id and round=m.round),0) else 0 end,
        'correct',case when pstate<>'question' then rival.correct else 0 end,'locked',other_locked),
      'question',case when pstate in('question','reveal') then q-'answerIndex' else null end,
      'selected',selected,'answer',case when pstate='reveal' then (q->>'answerIndex')::int else null end,
      'earned',case when pstate='reveal' then earned else null end,'outcome',result,'forfeited',m.forfeit is not null
    );
  end
  $fn$`,
  "revoke all on function buzzer.live_duel_action(text,text,uuid,jsonb,uuid,int,int) from public",
] as const;
