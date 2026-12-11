
export const discordAutoSchema = [
  `create or replace function buzzer.discord_duel_attach(p_room uuid,p_seat text,p_deck jsonb)
      returns jsonb language plpgsql set search_path = pg_catalog as $auto$
    declare r buzzer.guest_duel_rooms%rowtype;
    begin
      perform pg_advisory_xact_lock(hashtextextended('discord-auto-duel:' || p_room::text, 0));
      select * into r from buzzer.guest_duel_rooms where id=p_room;
      if r.id is null or r.expires <= clock_timestamp() then
        return buzzer.guest_duel_action(p_room,p_seat,'create',p_deck,null,null);
      elsif p_seat=r.host_key or p_seat=r.guest_key then
        return buzzer.guest_duel_action(p_room,p_seat,'pulse',null,null,null);
      else
        return buzzer.guest_duel_action(p_room,p_seat,'join',null,null,null);
      end if;
    end;
    $auto$`,
  "revoke execute on function buzzer.discord_duel_attach(uuid,text,jsonb) from public",
] as const;
