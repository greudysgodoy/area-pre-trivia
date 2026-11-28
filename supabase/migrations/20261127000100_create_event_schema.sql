create table public.tables (
  id text primary key,
  name text not null,
  participant_count integer not null default 0 check (participant_count >= 0),
  present_count integer not null default 0 check (present_count >= 0),
  answered_count integer not null default 0 check (answered_count >= 0),
  is_connected boolean not null default false,
  last_seen_at timestamptz,
  constraint tables_present_within_roster check (present_count <= participant_count),
  constraint tables_answered_within_present check (answered_count <= present_count)
);

create table public.game_state (
  id boolean primary key default true check (id),
  phase text not null default 'LOBBY'
    check (phase in ('LOBBY', 'QUESTION', 'VOTING_CLOSED', 'REVEALED', 'FINISHED')),
  current_question_id text,
  question_index integer not null default -1 check (question_index >= -1),
  media_playing boolean not null default false,
  vote_distribution jsonb,
  updated_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  table_id text not null references public.tables(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  is_present boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index players_table_id_idx on public.players(table_id);

create table public.answers (
  question_id text not null,
  player_id uuid not null references public.players(id) on delete cascade,
  table_id text not null references public.tables(id) on delete cascade,
  choice text check (choice in ('A', 'B', 'C', 'D') or choice is null),
  is_present_at_close boolean,
  is_correct boolean,
  updated_at timestamptz not null default now(),
  primary key (question_id, player_id)
);

create index answers_question_table_idx on public.answers(question_id, table_id);

insert into public.tables (id, name) values
  ('48-chicas-10', 'Sede 48 · Chicas 10'),
  ('52-chicos-10', 'Sede 52 · Chicos 10'),
  ('48-chicas-11', 'Sede 48 · Chicas 11'),
  ('52-chicos-11', 'Sede 52 · Chicos 11'),
  ('48-chicas-12', 'Sede 48 · Chicas 12'),
  ('52-chicos-12', 'Sede 52 · Chicos 12'),
  ('este-chicas', 'Sede Este · Chicas'),
  ('este-chicos', 'Sede Este · Chicos')
on conflict (id) do update set name = excluded.name;

insert into public.game_state (id, phase) values (true, 'LOBBY')
on conflict (id) do nothing;

alter table public.tables enable row level security;
alter table public.game_state enable row level security;
alter table public.players enable row level security;
alter table public.answers enable row level security;

grant select on public.tables, public.game_state to anon, authenticated;
revoke all on public.players, public.answers from anon, authenticated;
grant all on public.tables, public.game_state, public.players, public.answers to service_role;

create policy "Public can read table progress"
  on public.tables for select to anon, authenticated using (true);

create policy "Public can read game state"
  on public.game_state for select to anon, authenticated using (true);

alter publication supabase_realtime add table public.tables;
alter publication supabase_realtime add table public.game_state;

create function public.refresh_table_progress(p_table_id text)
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
        from public.answers a
        join public.players p on p.id = a.player_id
        where a.table_id = p_table_id
          and a.question_id = v_question_id
          and p.is_present
          and a.choice is not null
      ) end
  where t.id = p_table_id;
end;
$$;

create function public.refresh_table_progress_from_player()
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

create trigger players_refresh_table_progress
after insert or update or delete on public.players
for each row execute function public.refresh_table_progress_from_player();

create function public.refresh_table_progress_from_answer()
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
  perform public.refresh_table_progress(new.table_id);
  return new;
end;
$$;

create trigger answers_refresh_table_progress
after insert or update or delete on public.answers
for each row execute function public.refresh_table_progress_from_answer();

create function public.refresh_all_table_progress()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_table_id text;
begin
  for v_table_id in select id from public.tables loop
    perform public.refresh_table_progress(v_table_id);
  end loop;
  return new;
end;
$$;

create trigger game_state_refresh_table_progress
after update of current_question_id, phase on public.game_state
for each row execute function public.refresh_all_table_progress();

create function public.submit_answer(
  p_table_id text,
  p_player_id uuid,
  p_question_id text,
  p_choice text
)
returns public.answers
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
  v_player public.players;
  v_answer public.answers;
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

  select * into v_player
  from public.players
  where id = p_player_id and table_id = p_table_id
  for update;

  if not found or not v_player.is_present then
    raise exception 'PLAYER_NOT_PRESENT' using errcode = '55000';
  end if;

  insert into public.answers (question_id, player_id, table_id, choice)
  values (p_question_id, p_player_id, p_table_id, p_choice)
  on conflict (question_id, player_id) do update
    set table_id = excluded.table_id,
        choice = excluded.choice,
        is_present_at_close = null,
        is_correct = null,
        updated_at = now()
  returning * into v_answer;

  return v_answer;
end;
$$;

create function public.add_player(p_table_id text, p_display_name text)
returns public.players
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
  v_player public.players;
begin
  select * into v_state from public.game_state where id = true for update;
  insert into public.players (table_id, display_name, is_present)
  values (p_table_id, btrim(p_display_name), true)
  returning * into v_player;
  return v_player;
end;
$$;

create function public.set_player_presence(p_table_id text, p_player_id uuid, p_is_present boolean)
returns public.players
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
  v_player public.players;
begin
  select * into v_state from public.game_state where id = true for update;
  update public.players
  set is_present = p_is_present, updated_at = now()
  where id = p_player_id and table_id = p_table_id
  returning * into v_player;
  if not found then
    raise exception 'PLAYER_NOT_FOUND' using errcode = 'P0002';
  end if;
  return v_player;
end;
$$;

create function public.remove_player(p_table_id text, p_player_id uuid)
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
  delete from public.players where id = p_player_id and table_id = p_table_id
  returning id into v_deleted_id;
  if not found then
    raise exception 'PLAYER_NOT_FOUND' using errcode = 'P0002';
  end if;
  return true;
end;
$$;

create function public.transition_game_state(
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
    (v_state.phase = 'LOBBY' and p_to_phase = 'QUESTION')
    or (v_state.phase = 'QUESTION' and p_to_phase in ('QUESTION', 'VOTING_CLOSED'))
    or (v_state.phase = 'VOTING_CLOSED' and p_to_phase in ('QUESTION', 'REVEALED'))
    or (v_state.phase = 'REVEALED' and p_to_phase in ('QUESTION', 'FINISHED'))
    or (v_state.phase = 'FINISHED' and p_to_phase = 'LOBBY')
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

create function public.set_media_playing(p_is_playing boolean)
returns public.game_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.game_state;
begin
  select * into v_state from public.game_state where id = true for update;
  if v_state.phase <> 'QUESTION' then
    raise exception 'QUESTION_NOT_OPEN' using errcode = '55000';
  end if;
  update public.game_state
  set media_playing = p_is_playing, updated_at = now()
  where id = true
  returning * into v_state;
  return v_state;
end;
$$;

revoke all on function public.refresh_table_progress(text) from public, anon, authenticated;
revoke all on function public.refresh_table_progress_from_player() from public, anon, authenticated;
revoke all on function public.refresh_table_progress_from_answer() from public, anon, authenticated;
revoke all on function public.refresh_all_table_progress() from public, anon, authenticated;
revoke all on function public.submit_answer(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.add_player(text, text) from public, anon, authenticated;
revoke all on function public.set_player_presence(text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.remove_player(text, uuid) from public, anon, authenticated;
revoke all on function public.transition_game_state(text, text, integer) from public, anon, authenticated;
revoke all on function public.set_media_playing(boolean) from public, anon, authenticated;
grant execute on function public.submit_answer(text, uuid, text, text) to service_role;
grant execute on function public.add_player(text, text) to service_role;
grant execute on function public.set_player_presence(text, uuid, boolean) to service_role;
grant execute on function public.remove_player(text, uuid) to service_role;
grant execute on function public.transition_game_state(text, text, integer) to service_role;
grant execute on function public.set_media_playing(boolean) to service_role;
