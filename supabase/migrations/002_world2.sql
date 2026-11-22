-- World 2 (Markus' house), boss fight, World 2 shop.
-- Run after 001_init.sql. Prices, spawn counts and fees must match src/config.ts.

alter table public.players
  add column if not exists has_gun boolean not null default false,
  add column if not exists has_double boolean not null default false,
  add column if not exists world2_unlocked boolean not null default false,
  add column if not exists has_silas_skin boolean not null default false,
  add column if not exists has_markus_skin boolean not null default false,
  add column if not exists best_w2 bigint not null default 0;

create index if not exists players_best_w2_idx on public.players (best_w2 desc);

alter table public.runs drop constraint if exists runs_difficulty_check;
alter table public.runs add constraint runs_difficulty_check check (difficulty in ('easy', 'hard', 'w2'));
alter table public.runs add column if not exists snute boolean not null default false;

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
    when 'w2' then case p_item
      when 'pokemon' then 10000000
      when 'nintendo' then 20000000
      when 'playstation' then 50000000
      when 'gta6' then 100000000
      when 'mac' then 200000000
      when 'pc' then 500000000
      when 'snute' then 1000000000
      when 'bosscard' then 5000000000
    end
  end::bigint
$$;

drop function if exists public.item_spawn_count(text);

create or replace function public.item_spawn_count(p_difficulty text, p_item text)
returns int
language sql
immutable
as $$
  select case when p_difficulty in ('easy', 'hard') then
    case p_item
      when 'diamond' then 30
      when 'brunost' then 16
      when 'ostehovel' then 10
      when 'fiskekaker' then 8
      when 'brus' then 5
      when 'krone' then 3
      when 'pokemon' then 2
    end
  when p_difficulty = 'w2' then
    case p_item
      when 'pokemon' then 8
      when 'nintendo' then 8
      when 'playstation' then 6
      when 'gta6' then 5
      when 'mac' then 4
      when 'pc' then 3
      when 'snute' then 1
      when 'bosscard' then 1
    end
  end
$$;

create or replace function public.shop_price(p_item text)
returns bigint
language sql
immutable
as $$
  select case p_item
    when 'invisibility' then 1000000
    when 'shapeshift' then 1000000
    when 'world2' then 1000000000
    when 'gun' then 1000000000
    when 'double' then 1000000000
    when 'silas_skin' then 5000000000
    when 'markus_skin' then 10000000000
  end::bigint
$$;

-- ---------------------------------------------------------------- game functions

create or replace function public.start_run(p_difficulty text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_fee bigint := case p_difficulty when 'easy' then 0 when 'hard' then 100000 when 'w2' then 0 end;
  v_player public.players;
  v_run_id uuid;
  v_snute boolean := false;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if v_fee is null then raise exception 'invalid_difficulty'; end if;

  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;

  -- Abandon any run left open (closed tab, crash): it simply pays nothing.
  update runs set finished_at = now(), escaped = false, loot = 0
  where player_id = v_uid and finished_at is null;

  if p_difficulty = 'w2' and not v_player.world2_unlocked then raise exception 'locked'; end if;
  if v_player.money < v_fee then raise exception 'not_enough_money'; end if;

  update players set money = money - v_fee, updated_at = now()
  where id = v_uid returning * into v_player;

  -- The rare Snute (1b) shows up in one of ten World 2 runs.
  if p_difficulty = 'w2' then v_snute := random() < 0.1; end if;

  insert into runs (player_id, difficulty, snute) values (v_uid, p_difficulty, v_snute) returning id into v_run_id;

  return json_build_object('run_id', v_run_id, 'player', row_to_json(v_player), 'snute', v_snute);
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
  v_max int;
  v_total_count int := 0;
  v_min_seconds double precision := 4;
  v_loot bigint := 0;
  v_escaped boolean := coalesce(p_escaped, false);
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;

  select * into v_run from runs where id = p_run_id and player_id = v_uid and finished_at is null for update;
  if not found then raise exception 'run_not_found'; end if;

  select * into v_player from players where id = v_uid for update;

  v_elapsed := extract(epoch from now() - v_run.started_at);

  -- A run lasts 180 s; allow some slack for network latency.
  if v_elapsed > 200 then v_escaped := false; end if;

  if jsonb_typeof(coalesce(p_items, '{}'::jsonb)) <> 'object' then raise exception 'invalid_items'; end if;

  for v_key, v_value in select * from jsonb_each(coalesce(p_items, '{}'::jsonb)) loop
    v_max := item_spawn_count(v_run.difficulty, v_key);
    if v_max is null then raise exception 'invalid_items'; end if;
    if v_key = 'snute' and not v_run.snute then v_max := 0; end if;
    if jsonb_typeof(v_value) <> 'number' then raise exception 'invalid_items'; end if;
    v_count := (v_value #>> '{}')::int;
    if v_count < 0 or v_count > v_max then raise exception 'invalid_items'; end if;
    v_total_count := v_total_count + v_count;
    v_loot := v_loot + v_count * item_price(v_run.difficulty, v_key);
    -- Beating Markus takes at least 20 shots.
    if v_key = 'bosscard' and v_count > 0 then
      if not v_player.has_gun then raise exception 'invalid_items'; end if;
      v_min_seconds := v_min_seconds + 8;
    end if;
  end loop;

  -- Each steal takes one second, plus walking to the item and back to the getaway.
  if v_total_count > 0 and v_elapsed < v_total_count * 1.0 + v_min_seconds then v_escaped := false; end if;

  if not v_escaped then v_loot := 0; end if;
  if v_player.has_double then v_loot := v_loot * 2; end if;

  update runs set finished_at = now(), escaped = v_escaped, loot = v_loot where id = v_run.id;

  update players set
    money = money + v_loot,
    best_easy = case when v_run.difficulty = 'easy' then greatest(best_easy, v_loot) else best_easy end,
    best_hard = case when v_run.difficulty = 'hard' then greatest(best_hard, v_loot) else best_hard end,
    best_w2 = case when v_run.difficulty = 'w2' then greatest(best_w2, v_loot) else best_w2 end,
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
  v_price bigint := shop_price(p_ability);
  v_owned boolean;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if v_price is null then raise exception 'invalid_ability'; end if;

  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;

  v_owned := case p_ability
    when 'invisibility' then v_player.has_invisibility
    when 'shapeshift' then v_player.has_shapeshift
    when 'world2' then v_player.world2_unlocked
    when 'gun' then v_player.has_gun
    when 'double' then v_player.has_double
    when 'silas_skin' then v_player.has_silas_skin
    when 'markus_skin' then v_player.has_markus_skin
  end;
  if v_owned then return v_player; end if;

  -- The World 2 shop opens once World 2 is unlocked.
  if p_ability in ('gun', 'double', 'silas_skin', 'markus_skin') and not v_player.world2_unlocked then
    raise exception 'locked';
  end if;

  if v_player.money < v_price then raise exception 'not_enough_money'; end if;

  update players set
    money = money - v_price,
    has_invisibility = has_invisibility or p_ability = 'invisibility',
    has_shapeshift = has_shapeshift or p_ability = 'shapeshift',
    world2_unlocked = world2_unlocked or p_ability = 'world2',
    has_gun = has_gun or p_ability = 'gun',
    has_double = has_double or p_ability = 'double',
    has_silas_skin = has_silas_skin or p_ability = 'silas_skin',
    has_markus_skin = has_markus_skin or p_ability = 'markus_skin',
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return v_player;
end;
$$;

revoke all on function public.start_run(text) from public, anon;
revoke all on function public.finish_run(uuid, boolean, jsonb) from public, anon;
revoke all on function public.buy_ability(text) from public, anon;
grant execute on function public.start_run(text) to authenticated;
grant execute on function public.finish_run(uuid, boolean, jsonb) to authenticated;
grant execute on function public.buy_ability(text) to authenticated;
