-- Steal from the President: schema, RLS and server-side validated game functions.
-- Run this once in the Supabase SQL editor (or via `supabase db push`).
-- Prices, spawn counts, fees and timings must match src/config.ts.

create table if not exists public.players (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 16),
  money bigint not null default 0 check (money >= 0),
  has_invisibility boolean not null default false,
  has_shapeshift boolean not null default false,
  best_easy bigint not null default 0,
  best_hard bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists players_nickname_unique on public.players (lower(nickname));
create index if not exists players_money_idx on public.players (money desc);
create index if not exists players_best_easy_idx on public.players (best_easy desc);
create index if not exists players_best_hard_idx on public.players (best_hard desc);

create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  difficulty text not null check (difficulty in ('easy', 'hard')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  escaped boolean,
  loot bigint
);

create index if not exists runs_player_open_idx on public.runs (player_id) where finished_at is null;

alter table public.players enable row level security;
alter table public.runs enable row level security;

-- Everyone may read the leaderboard. Nobody may write directly; all writes go
-- through the security definer functions below.
drop policy if exists "players are public" on public.players;
create policy "players are public" on public.players for select using (true);

drop policy if exists "own runs" on public.runs;
create policy "own runs" on public.runs for select using (auth.uid() = player_id);

revoke insert, update, delete on public.players from anon, authenticated;
revoke insert, update, delete on public.runs from anon, authenticated;

-- ---------------------------------------------------------------- helpers

create or replace function public.item_price(p_difficulty text, p_item text)
returns bigint
language sql
immutable
as $$
  select case p_difficulty
    when 'easy' then case p_item
      when 'diamond' then 1000
      when 'brunost' then 5000
      when 'ostehovel' then 10000
      when 'fiskekaker' then 20000
      when 'brus' then 50000
      when 'krone' then 100000
      when 'pokemon' then 1000000
    end
    when 'hard' then case p_item
      when 'diamond' then 10000
      when 'brunost' then 20000
      when 'ostehovel' then 50000
      when 'fiskekaker' then 100000
      when 'brus' then 1000000
      when 'krone' then 5000000
      when 'pokemon' then 10000000
    end
  end::bigint
$$;

create or replace function public.item_spawn_count(p_item text)
returns int
language sql
immutable
as $$
  select case p_item
    when 'diamond' then 30
    when 'brunost' then 16
    when 'ostehovel' then 10
    when 'fiskekaker' then 8
    when 'brus' then 5
    when 'krone' then 3
    when 'pokemon' then 2
  end
$$;

-- ---------------------------------------------------------------- game functions

create or replace function public.set_nickname(p_nickname text)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(p_nickname);
  v_row public.players;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if v_name is null or char_length(v_name) not between 2 and 16 or v_name ~ '[<>]' then
    raise exception 'nickname_invalid';
  end if;
  if exists (select 1 from players where lower(nickname) = lower(v_name) and id <> v_uid) then
    raise exception 'nickname_taken';
  end if;

  insert into players (id, nickname) values (v_uid, v_name)
  on conflict (id) do update set nickname = excluded.nickname, updated_at = now()
  returning * into v_row;
  return v_row;
exception
  when unique_violation then raise exception 'nickname_taken';
end;
$$;

create or replace function public.start_run(p_difficulty text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_fee bigint := case p_difficulty when 'easy' then 0 when 'hard' then 100000 end;
  v_player public.players;
  v_run_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if v_fee is null then raise exception 'invalid_difficulty'; end if;

  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;

  -- Abandon any run left open (closed tab, crash): it simply pays nothing.
  update runs set finished_at = now(), escaped = false, loot = 0
  where player_id = v_uid and finished_at is null;

  if v_player.money < v_fee then raise exception 'not_enough_money'; end if;

  update players set money = money - v_fee, updated_at = now()
  where id = v_uid returning * into v_player;

  insert into runs (player_id, difficulty) values (v_uid, p_difficulty) returning id into v_run_id;

  return json_build_object('run_id', v_run_id, 'player', row_to_json(v_player));
end;
$$;

create or replace function public.finish_run(p_run_id uuid, p_escaped boolean, p_items jsonb)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_run public.runs;
  v_player public.players;
  v_elapsed double precision;
  v_key text;
  v_value jsonb;
  v_count int;
  v_total_count int := 0;
  v_loot bigint := 0;
  v_escaped boolean := coalesce(p_escaped, false);
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;

  select * into v_run from runs where id = p_run_id and player_id = v_uid and finished_at is null for update;
  if not found then raise exception 'run_not_found'; end if;

  v_elapsed := extract(epoch from now() - v_run.started_at);

  -- A run lasts 180 s; allow some slack for network latency.
  if v_elapsed > 200 then v_escaped := false; end if;

  if jsonb_typeof(coalesce(p_items, '{}'::jsonb)) <> 'object' then raise exception 'invalid_items'; end if;

  for v_key, v_value in select * from jsonb_each(coalesce(p_items, '{}'::jsonb)) loop
    if item_spawn_count(v_key) is null then raise exception 'invalid_items'; end if;
    if jsonb_typeof(v_value) <> 'number' then raise exception 'invalid_items'; end if;
    v_count := (v_value #>> '{}')::int;
    if v_count < 0 or v_count > item_spawn_count(v_key) then raise exception 'invalid_items'; end if;
    v_total_count := v_total_count + v_count;
    v_loot := v_loot + v_count * item_price(v_run.difficulty, v_key);
  end loop;

  -- Each steal takes one second, plus walking to the item and back to the cart.
  if v_total_count > 0 and v_elapsed < v_total_count * 1.0 + 4 then v_escaped := false; end if;

  if not v_escaped then v_loot := 0; end if;

  update runs set finished_at = now(), escaped = v_escaped, loot = v_loot where id = v_run.id;

  update players set
    money = money + v_loot,
    best_easy = case when v_run.difficulty = 'easy' then greatest(best_easy, v_loot) else best_easy end,
    best_hard = case when v_run.difficulty = 'hard' then greatest(best_hard, v_loot) else best_hard end,
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return v_player;
end;
$$;

create or replace function public.buy_ability(p_ability text)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players;
  v_price bigint := 1000000;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_ability not in ('invisibility', 'shapeshift') then raise exception 'invalid_ability'; end if;

  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;

  if (p_ability = 'invisibility' and v_player.has_invisibility)
     or (p_ability = 'shapeshift' and v_player.has_shapeshift) then
    return v_player;
  end if;

  if v_player.money < v_price then raise exception 'not_enough_money'; end if;

  update players set
    money = money - v_price,
    has_invisibility = has_invisibility or p_ability = 'invisibility',
    has_shapeshift = has_shapeshift or p_ability = 'shapeshift',
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return v_player;
end;
$$;

revoke all on function public.set_nickname(text) from public, anon;
revoke all on function public.start_run(text) from public, anon;
revoke all on function public.finish_run(uuid, boolean, jsonb) from public, anon;
revoke all on function public.buy_ability(text) from public, anon;
grant execute on function public.set_nickname(text) to authenticated;
grant execute on function public.start_run(text) to authenticated;
grant execute on function public.finish_run(uuid, boolean, jsonb) to authenticated;
grant execute on function public.buy_ability(text) to authenticated;
