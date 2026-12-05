create table public.table_votes (
  question_id text not null,
  table_id text not null references public.tables(id) on delete cascade,
  choice text not null check (choice in ('A', 'B', 'C', 'D')),
  updated_at timestamptz not null default now(),
  primary key (question_id, table_id)
);

-- The event is switching from individual answers to table consensus votes.
delete from public.answers;

alter table public.table_votes enable row level security;
revoke all on public.table_votes from public, anon, authenticated;
grant all on public.table_votes to service_role;

alter table public.tables
  drop constraint if exists tables_answered_within_present;
update public.tables set answered_count = 0;
alter table public.tables
  add constraint tables_answered_at_most_one check (answered_count <= 1);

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
  set participant_count = (
        select count(*)::integer from public.players p where p.table_id = p_table_id
      ),
      present_count = (
        select count(*)::integer from public.players p where p.table_id = p_table_id and p.is_present
      ),
      answered_count = case when v_question_id is null then 0 else (
        select count(*)::integer
        from public.table_votes v
        where v.table_id = p_table_id and v.question_id = v_question_id
      ) end
  where t.id = p_table_id;
end;
$$;

create function public.refresh_table_progress_from_table_vote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_table_progress(old.table_id);
    return old;
  end if;
  if tg_op = 'UPDATE' and old.table_id is distinct from new.table_id then
    perform public.refresh_table_progress(old.table_id);
  end if;
  perform public.refresh_table_progress(new.table_id);
  return new;
end;
$$;

create trigger table_votes_refresh_table_progress
after insert or update or delete on public.table_votes
for each row execute function public.refresh_table_progress_from_table_vote();

create function public.submit_table_vote(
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
  v_present_count integer;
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

  select count(*)::integer into v_present_count
  from public.players
  where table_id = p_table_id and is_present;

  if v_present_count = 0 then
    raise exception 'NO_PRESENT_PLAYERS' using errcode = '55000';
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

create or replace function public.transition_game_state(
  p_to_phase text,
  p_question_id text default null,
  p_question_index integer default null
)
returns public.game_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
  v_distribution jsonb;
begin
  select * into v_state from public.game_state where id = true for update;

  if not (
    (p_to_phase = 'LOBBY')
    or (v_state.phase = 'LOBBY' and p_to_phase = 'QUESTION')
    or (v_state.phase = 'QUESTION' and p_to_phase in ('QUESTION', 'VOTING_CLOSED'))
    or (v_state.phase = 'VOTING_CLOSED' and p_to_phase in ('QUESTION', 'REVEALED'))
    or (v_state.phase = 'REVEALED' and p_to_phase in ('QUESTION', 'FINISHED'))
  ) then
    raise exception 'INVALID_TRANSITION' using errcode = '55000';
  end if;

  if p_to_phase = 'QUESTION' then
    if p_question_id is null or p_question_index is null or p_question_index < 0 then
      raise exception 'QUESTION_REQUIRED' using errcode = '22023';
    end if;
    if v_state.phase <> 'LOBBY' and v_state.current_question_id = p_question_id then
      delete from public.table_votes where question_id = p_question_id;
    end if;
  end if;

  if p_to_phase = 'VOTING_CLOSED' then
    select jsonb_build_object(
      'A', count(*) filter (where choice = 'A'),
      'B', count(*) filter (where choice = 'B'),
      'C', count(*) filter (where choice = 'C'),
      'D', count(*) filter (where choice = 'D')
    ) into v_distribution
    from public.table_votes
    where question_id = v_state.current_question_id;
  end if;

  update public.game_state
  set phase = p_to_phase,
      current_question_id = case when p_to_phase = 'LOBBY' then null else coalesce(p_question_id, current_question_id) end,
      question_index = case when p_to_phase = 'LOBBY' then -1 else coalesce(p_question_index, question_index) end,
      media_playing = false,
      vote_distribution = case
        when p_to_phase = 'QUESTION' or p_to_phase = 'LOBBY' then null
        when p_to_phase = 'VOTING_CLOSED' then v_distribution
        else vote_distribution
      end,
      updated_at = now()
  where id = true
  returning * into v_state;

  return v_state;
end;
$$;

revoke all on function public.refresh_table_progress(text) from public, anon, authenticated;
revoke all on function public.refresh_table_progress_from_table_vote() from public, anon, authenticated;
revoke all on function public.submit_table_vote(text, text, text) from public, anon, authenticated;
revoke all on function public.transition_game_state(text, text, integer) from public, anon, authenticated;
grant execute on function public.submit_table_vote(text, text, text) to service_role;
grant execute on function public.transition_game_state(text, text, integer) to service_role;

do $$
declare
  v_table_id text;
begin
  for v_table_id in select id from public.tables loop
    perform public.refresh_table_progress(v_table_id);
  end loop;
end;
$$;
