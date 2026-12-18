
export const guestDuelSchema = [
  `create table if not exists buzzer.guest_duel_rooms (
    id uuid primary key,
    host_key text not null,
    guest_key text,
    deck jsonb not null check (jsonb_array_length(deck) = 10),
    host_picks jsonb not null default '{}'::jsonb,
    guest_picks jsonb not null default '{}'::jsonb,
    created timestamptz not null default clock_timestamp(),
    expires timestamptz not null default clock_timestamp() + interval '10 minutes',
    opens timestamptz
  )`,
  "create index if not exists guest_duel_rooms_expires on buzzer.guest_duel_rooms(expires)",
  "revoke all on buzzer.guest_duel_rooms from public",
  `create or replace function buzzer.guest_duel_action(
    p_id uuid, p_key text, p_action text, p_deck jsonb, p_turn int, p_choice int
  ) returns jsonb language plpgsql set search_path = pg_catalog as $duel$
  declare
    r buzzer.guest_duel_rooms%rowtype;
    now_at timestamptz;
    host boolean;
    elapsed integer := 0;
    turn integer := 0;
    used_turns integer := 0;
    phase text;
    remaining integer := 0;
    answer integer;
    q jsonb;
    pts integer;
    you integer;
    other integer;
    own_picks jsonb;
    rival_picks jsonb;
  begin
    if p_action not in ('create','join','pulse','answer') or p_key is null or p_key !~ '^[a-f0-9]{64}$' then
      return jsonb_build_object('state','invalid');
    end if;
    if p_action = 'create' then
      -- Limit anonymous storage; never key limits to a player's identity.
      perform pg_advisory_xact_lock(761544214);
      delete from buzzer.guest_duel_rooms where expires <= clock_timestamp();
      if (select count(*) from buzzer.guest_duel_rooms) >= 200 then
        return jsonb_build_object('state','busy');
      end if;
      insert into buzzer.guest_duel_rooms(id, host_key, deck) values(p_id,p_key,p_deck)
        returning * into r;
    elsif p_action = 'pulse' then
      select * into r from buzzer.guest_duel_rooms where id = p_id;
    else
      select * into r from buzzer.guest_duel_rooms where id = p_id for update;
    end if;
    now_at := clock_timestamp();
    if r.id is null or r.expires <= now_at then
      return jsonb_build_object('state','missing');
    end if;
    if p_action = 'join' then
      if r.guest_key is not null or p_key = r.host_key then
        return jsonb_build_object('state','full');
      end if;
      update buzzer.guest_duel_rooms
        set guest_key = p_key, opens = now_at + interval '4 seconds',
            expires = now_at + interval '10 minutes'
        where id = r.id returning * into r;
    end if;
    if p_key = r.host_key then
      host := true;
    elsif p_key = r.guest_key then
      host := false;
    else
      return jsonb_build_object('state','missing');
    end if;
    if r.opens is null then
      return jsonb_build_object('state','waiting');
    end if;

    elapsed := floor(extract(epoch from (now_at-r.opens))*1000)::integer;
    if elapsed < 0 then
      phase := 'countdown';
      remaining := -elapsed;
    elsif elapsed >= 150000 then
      phase := 'finished';
      turn := 9;
      used_turns := 10;
    else
      turn := elapsed / 15000;
      if elapsed % 15000 < 12000 then
        phase := 'question';
        used_turns := turn;
        remaining := 12000 - elapsed % 15000;
        q := r.deck->turn;
      else
        phase := 'reveal';
        used_turns := turn+1;
        remaining := 15000 - elapsed % 15000;
        q := r.deck->turn;
        answer := (q->>'answerIndex')::integer;
      end if;
    end if;

    if p_action = 'answer' then
      if phase <> 'question' or p_turn is distinct from turn or p_choice is null or p_choice not between 0 and 3 then
        return jsonb_build_object('state','late');
      end if;
      pts := case when p_choice = (q->>'answerIndex')::integer
        then 100 + (remaining * 50 / 12000) else 0 end;
      if host and not (r.host_picks ? turn::text) then
        update buzzer.guest_duel_rooms set host_picks = host_picks ||
          jsonb_build_object(turn::text,jsonb_build_object('pick',p_choice,'points',pts))
          where id=r.id returning * into r;
      elsif not host and not (r.guest_picks ? turn::text) then
        update buzzer.guest_duel_rooms set guest_picks = guest_picks ||
          jsonb_build_object(turn::text,jsonb_build_object('pick',p_choice,'points',pts))
          where id=r.id returning * into r;
      end if;
    end if;
    own_picks := case when host then r.host_picks else r.guest_picks end;
    rival_picks := case when host then r.guest_picks else r.host_picks end;
    select coalesce(sum((value->>'points')::integer),0)::integer into you
      from jsonb_each(own_picks) where key::integer < used_turns;
    select coalesce(sum((value->>'points')::integer),0)::integer into other
      from jsonb_each(rival_picks) where key::integer < used_turns;

    return jsonb_build_object(
      'state', phase,
      'index', turn,
      'remaining', remaining,
      'question', case when q is not null then q - 'answerIndex' else null end,
      'selected', (own_picks->turn::text->>'pick')::integer,
      'answer', answer,
      'you', you,
      'other', other
    );
  end;
  $duel$`,
  "revoke execute on function buzzer.guest_duel_action(uuid,text,text,jsonb,int,int) from public",
] as const;
