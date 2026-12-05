-- Participant rosters and individual answers are no longer part of the event model.
delete from public.answers;
delete from public.players;

drop trigger if exists players_refresh_table_progress on public.players;
drop trigger if exists answers_refresh_table_progress on public.answers;

drop function if exists public.submit_answer(text, uuid, text, text);
drop function if exists public.add_player(text, text);
drop function if exists public.set_player_presence(text, uuid, boolean);
drop function if exists public.remove_player(text, uuid);
drop function if exists public.refresh_table_progress_from_player();
drop function if exists public.refresh_table_progress_from_answer();

drop table public.answers;
drop table public.players;

alter table public.tables
  drop constraint if exists tables_present_within_roster,
  drop column if exists participant_count,
  drop column if exists present_count;

create or replace function public.refresh_table_progress(p_table_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_question_id text;
begin
  select current_question_id into v_question_id
  from public.game_state
  where id = true;

  update public.tables t
  set answered_count = case when v_question_id is null then 0 else (
        select count(*)::integer
        from public.table_votes v
        where v.table_id = p_table_id and v.question_id = v_question_id
      ) end
  where t.id = p_table_id;
end;
$$;

create or replace function public.submit_table_vote(
  p_table_id text,
  p_question_id text,
  p_choice text
)
returns public.table_votes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
  v_vote public.table_votes;
begin
  if p_choice not in ('A', 'B', 'C', 'D') then
    raise exception 'INVALID_CHOICE' using errcode = '22023';
  end if;

  select * into v_state
  from public.game_state
  where id = true
  for update;

  if v_state.phase <> 'QUESTION' or v_state.current_question_id is distinct from p_question_id then
    raise exception 'VOTING_CLOSED' using errcode = '55000';
  end if;

  insert into public.table_votes (question_id, table_id, choice)
  values (p_question_id, p_table_id, p_choice)
  on conflict (question_id, table_id) do update
    set choice = excluded.choice,
        updated_at = now()
  returning * into v_vote;

  return v_vote;
end;
$$;

do $$
declare
  v_table_id text;
begin
  for v_table_id in select id from public.tables loop
    perform public.refresh_table_progress(v_table_id);
  end loop;
end;
$$;
