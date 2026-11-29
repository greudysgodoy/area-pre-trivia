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
      delete from public.answers where question_id = p_question_id;
    end if;
  end if;

  if p_to_phase = 'VOTING_CLOSED' then
    insert into public.answers (question_id, player_id, table_id, choice, is_present_at_close)
    select v_state.current_question_id, p.id, p.table_id, a.choice, p.is_present
    from public.players p
    left join public.answers a
      on a.question_id = v_state.current_question_id and a.player_id = p.id
    on conflict (question_id, player_id) do update
      set table_id = excluded.table_id,
          is_present_at_close = excluded.is_present_at_close,
          updated_at = now();

    select jsonb_build_object(
      'A', count(*) filter (where choice = 'A'),
      'B', count(*) filter (where choice = 'B'),
      'C', count(*) filter (where choice = 'C'),
      'D', count(*) filter (where choice = 'D')
    ) into v_distribution
    from public.answers
    where question_id = v_state.current_question_id and is_present_at_close is true;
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
