-- World 3 (Silas' house + the secret village), Vivaan and angry Snute boss fights,
-- World 3 shop and the admin panel.
-- Run after 002_world2.sql. Prices, spawn counts and fees must match src/config.ts.
--
-- The admin password is NOT in this file (the repo is public). Set it once in the
-- SQL editor, replacing the placeholder:
--   insert into public.admin_config (id, password_hash)
--   values (1, extensions.crypt('<password>', extensions.gen_salt('bf')))
--   on conflict (id) do update set password_hash = excluded.password_hash;

create extension if not exists pgcrypto with schema extensions;

alter table public.players
  add column if not exists world3_unlocked boolean not null default false,
  add column if not exists has_flamethrower boolean not null default false,
  add column if not exists has_energy boolean not null default false,
  add column if not exists has_vivaan_skin boolean not null default false,
  add column if not exists snute_beaten boolean not null default false,
  add column if not exists is_admin boolean not null default false,
  add column if not exists best_w3 bigint not null default 0;

create index if not exists players_best_w3_idx on public.players (best_w3 desc);

alter table public.runs drop constraint if exists runs_difficulty_check;
alter table public.runs add constraint runs_difficulty_check check (difficulty in ('easy', 'hard', 'w2', 'w3'));

-- Only the security definer functions can read these (RLS on, no policies).
create table if not exists public.admin_config (
  id int primary key check (id = 1),
  password_hash text not null
);
alter table public.admin_config enable row level security;
revoke all on public.admin_config from anon, authenticated;

create table if not exists public.admin_attempts (
  player_id uuid not null references public.players (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists admin_attempts_idx on public.admin_attempts (player_id, at);
alter table public.admin_attempts enable row level security;
revoke all on public.admin_attempts from anon, authenticated;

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
    when 'w3' then case p_item
      when 'cash' then 1000000000
      when 'pc' then 5000000000
      when 'backpack' then 10000000000
      when 'watch' then 10000000000
      when 'ipad' then 20000000000
      when 'goldbar' then 50000000000
      when 'phone' then 100000000000
      when 'snute' then 100000000000
      when 'sushi' then 200000000000
      when 'gomu' then 500000000000
      when 'strawhat' then 1000000000000
      when 'vivaanchest' then 1000000000000
      when 'trophy' then 100000000000000
    end
  end::bigint
$$;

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
  when p_difficulty = 'w3' then
    case p_item
      when 'cash' then 6
      when 'pc' then 8
      when 'backpack' then 7
      when 'watch' then 3
      when 'ipad' then 6
      when 'goldbar' then 2
      when 'phone' then 4
      when 'snute' then 1
      when 'sushi' then 3
      when 'gomu' then 2
      when 'strawhat' then 1
      when 'vivaanchest' then 1
      when 'trophy' then 1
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
    when 'world3' then 1000000000000
    when 'flamethrower' then 2000000000000
    when 'energy' then 5000000000000
    when 'vivaan_skin' then 20000000000000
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
  v_fee bigint := case p_difficulty when 'easy' then 0 when 'hard' then 100000 when 'w2' then 0 when 'w3' then 0 end;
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
  if p_difficulty = 'w3' and not v_player.world3_unlocked then raise exception 'locked'; end if;
  if v_player.money < v_fee then raise exception 'not_enough_money'; end if;

  update players set money = money - v_fee, updated_at = now()
  where id = v_uid returning * into v_player;

  -- The rare Snute shows up in one of ten World 2 and World 3 runs.
  if p_difficulty in ('w2', 'w3') then v_snute := random() < 0.1; end if;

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
  v_trophy boolean := false;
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
    if v_count > 0 then
      -- Beating Markus (200 HP) takes a weapon and some time.
      if v_key = 'bosscard' then
        if not (v_player.has_gun or v_player.has_flamethrower) then raise exception 'invalid_items'; end if;
        v_min_seconds := v_min_seconds + case when v_player.has_flamethrower then 3 else 8 end;
      end if;
      -- Only the flamethrower wakes Vivaan (500 HP).
      if v_key = 'vivaanchest' then
        if not v_player.has_flamethrower then raise exception 'invalid_items'; end if;
        v_min_seconds := v_min_seconds + 6;
      end if;
      -- The angry Snute (500 HP) can be beaten once per player.
      if v_key = 'trophy' then
        if v_player.snute_beaten or not (v_player.has_gun or v_player.has_flamethrower) then raise exception 'invalid_items'; end if;
        v_min_seconds := v_min_seconds + case when v_player.has_flamethrower then 6 else 17 end;
        v_trophy := true;
      end if;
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
    best_w3 = case when v_run.difficulty = 'w3' then greatest(best_w3, v_loot) else best_w3 end,
    snute_beaten = snute_beaten or (v_trophy and v_escaped),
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
    when 'world3' then v_player.world3_unlocked
    when 'flamethrower' then v_player.has_flamethrower
    when 'energy' then v_player.has_energy
    when 'vivaan_skin' then v_player.has_vivaan_skin
  end;
  if v_owned then return v_player; end if;

  -- Each world's shop opens once that world is unlocked.
  if p_ability in ('gun', 'double', 'silas_skin', 'markus_skin') and not v_player.world2_unlocked then
    raise exception 'locked';
  end if;
  if p_ability in ('flamethrower', 'energy', 'vivaan_skin') and not v_player.world3_unlocked then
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
    world3_unlocked = world3_unlocked or p_ability = 'world3',
    has_flamethrower = has_flamethrower or p_ability = 'flamethrower',
    has_energy = has_energy or p_ability = 'energy',
    has_vivaan_skin = has_vivaan_skin or p_ability = 'vivaan_skin',
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return v_player;
end;
$$;

-- ---------------------------------------------------------------- admin panel (the green house)

-- Returns {ok, player}. A wrong password returns ok = false instead of raising, so the
-- attempt is still recorded (an exception would roll it back).
create or replace function public.admin_login(p_password text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players;
  v_hash text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  if v_player.is_admin then return json_build_object('ok', true, 'player', row_to_json(v_player)); end if;

  -- At most 10 guesses per hour.
  if (select count(*) from admin_attempts where player_id = v_uid and at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many';
  end if;
  insert into admin_attempts (player_id) values (v_uid);

  select password_hash into v_hash from admin_config where id = 1;
  if v_hash is null or extensions.crypt(coalesce(p_password, ''), v_hash) <> v_hash then
    return json_build_object('ok', false);
  end if;

  update players set is_admin = true, updated_at = now() where id = v_uid returning * into v_player;
  return json_build_object('ok', true, 'player', row_to_json(v_player));
end;
$$;

create or replace function public.admin_grant(p_kind text, p_amount bigint)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found or not v_player.is_admin then raise exception 'not_admin'; end if;

  if p_kind = 'money' then
    -- Stay well inside what the browser can count exactly (2^53).
    update players set money = least(money + greatest(0, least(coalesce(p_amount, 0), 1000000000000000)), 9000000000000000),
      updated_at = now()
    where id = v_uid returning * into v_player;
  elsif p_kind = 'unlock_all' then
    update players set
      has_invisibility = true, has_shapeshift = true, world2_unlocked = true, has_gun = true, has_double = true,
      has_silas_skin = true, has_markus_skin = true, world3_unlocked = true, has_flamethrower = true,
      has_energy = true, has_vivaan_skin = true, updated_at = now()
    where id = v_uid returning * into v_player;
  elsif p_kind = 'reset_snute' then
    update players set snute_beaten = false, updated_at = now() where id = v_uid returning * into v_player;
  else
    raise exception 'invalid_grant';
  end if;
  return v_player;
end;
$$;

revoke all on function public.admin_login(text) from public, anon;
revoke all on function public.admin_grant(text, bigint) from public, anon;
grant execute on function public.admin_login(text) to authenticated;
grant execute on function public.admin_grant(text, bigint) to authenticated;
