alter table public.answers
  drop constraint if exists answers_player_id_fkey;

create or replace function public.remove_player(p_table_id text, p_player_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
  v_deleted_id uuid;
begin
  select * into v_state from public.game_state where id = true for update;

  delete from public.answers
  where player_id = p_player_id
    and is_present_at_close is null;

  delete from public.players
  where id = p_player_id and table_id = p_table_id
  returning id into v_deleted_id;

  if not found then
    raise exception 'PLAYER_NOT_FOUND' using errcode = 'P0002';
  end if;

  return true;
end;
$$;
