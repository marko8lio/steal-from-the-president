-- Christmas update: the North Pole mode, Christmas tokens and the skin lottery, the advent
-- calendar, the daily streak, and a fortune leaderboard without admin money.
-- Run after 003_world3.sql. Prices, spawn counts and odds must match src/config.ts.

alter table public.players
  add column if not exists admin_money bigint not null default 0,
  add column if not exists has_snowman_skin boolean not null default false,
  add column if not exists has_present_skin boolean not null default false,
  add column if not exists has_santa_skin boolean not null default false,
  add column if not exists has_elf_skin boolean not null default false,
  add column if not exists xmas_tokens int not null default 0 check (xmas_tokens >= 0),
  add column if not exists streak int not null default 0,
  add column if not exists best_streak int not null default 0,
  add column if not exists last_streak_date date;

-- Everyone is on the leaderboard again, but the fortune board leaves out admin money.
alter table public.players
  add column if not exists fortune_clean bigint generated always as (greatest(money - admin_money, 0)) stored;

create index if not exists players_fortune_clean_idx on public.players (fortune_clean desc);
create index if not exists players_best_streak_idx on public.players (best_streak desc);

alter table public.runs drop constraint if exists runs_difficulty_check;
alter table public.runs add constraint runs_difficulty_check check (difficulty in ('easy', 'hard', 'w2', 'w3', 'xmas'));

create table if not exists public.advent_claims (
  player_id uuid not null references public.players (id) on delete cascade,
  day int not null check (day between 1 and 24),
  kind text not null check (kind in ('money', 'token')),
  amount bigint not null,
  at timestamptz not null default now(),
  primary key (player_id, day)
);
alter table public.advent_claims enable row level security;
drop policy if exists "own advent" on public.advent_claims;
create policy "own advent" on public.advent_claims for select using (auth.uid() = player_id);
revoke insert, update, delete on public.advent_claims from anon, authenticated;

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
    when 'xmas' then case p_item
      when 'candycane' then 10000000
      when 'gingerbread' then 50000000
      when 'gift' then 200000000
      when 'goldgift' then 1000000000
      when 'token' then 0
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
  when p_difficulty = 'xmas' then
    case p_item
      when 'candycane' then 12
      when 'gingerbread' then 8
      when 'gift' then 5
      when 'goldgift' then 2
      when 'token' then 3
    end
  end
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
  v_fee bigint := case p_difficulty when 'easy' then 0 when 'hard' then 100000 when 'w2' then 0 when 'w3' then 0 when 'xmas' then 0 end;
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

  -- The North Pole is free once you have made it to Markus' house.
  if p_difficulty in ('w2', 'xmas') and not v_player.world2_unlocked then raise exception 'locked'; end if;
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
  v_tokens int := 0;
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
    if v_key = 'token' then v_tokens := v_count; end if;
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

  if not v_escaped then
    v_loot := 0;
    v_tokens := 0;
  end if;
  -- Double money doubles money, not Christmas tokens.
  if v_player.has_double then v_loot := v_loot * 2; end if;

  update runs set finished_at = now(), escaped = v_escaped, loot = v_loot where id = v_run.id;

  update players set
    money = money + v_loot,
    xmas_tokens = xmas_tokens + v_tokens,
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

-- ---------------------------------------------------------------- Christmas lottery

-- One token per spin, no refund for duplicates. Snowman 50 %, present 35 %, Santa 14.5 %, Elf 0.5 %.
create or replace function public.spin_lottery()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players;
  v_roll double precision := random() * 100;
  v_skin text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  if v_player.xmas_tokens < 1 then raise exception 'no_tokens'; end if;

  v_skin := case
    when v_roll < 50 then 'snowman'
    when v_roll < 85 then 'present'
    when v_roll < 99.5 then 'santa'
    else 'elf'
  end;

  update players set
    xmas_tokens = xmas_tokens - 1,
    has_snowman_skin = has_snowman_skin or v_skin = 'snowman',
    has_present_skin = has_present_skin or v_skin = 'present',
    has_santa_skin = has_santa_skin or v_skin = 'santa',
    has_elf_skin = has_elf_skin or v_skin = 'elf',
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return json_build_object('skin', v_skin, 'player', row_to_json(v_player));
end;
$$;

-- ---------------------------------------------------------------- advent calendar

-- One door per day, 1–24 December (Norwegian time). 30 % one token, otherwise money:
-- always at least 100m, 50 % at least 500m, 10 % at least 1b, 2 % at least 10b, 1 % 100b.
create or replace function public.open_advent()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Oslo')::date;
  v_day int := extract(day from v_today);
  v_player public.players;
  v_kind text;
  v_amount bigint;
  v_roll double precision;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  if extract(month from v_today) <> 12 or v_day > 24 then raise exception 'closed'; end if;
  if exists (select 1 from advent_claims where player_id = v_uid and day = v_day) then raise exception 'already'; end if;

  if random() < 0.3 then
    v_kind := 'token';
    v_amount := 1;
  else
    v_kind := 'money';
    v_roll := random();
    v_amount := case
      when v_roll < 0.01 then 100000000000
      when v_roll < 0.02 then 10000000000
      when v_roll < 0.1 then 1000000000
      when v_roll < 0.5 then 500000000
      else 100000000
    end;
  end if;

  insert into advent_claims (player_id, day, kind, amount) values (v_uid, v_day, v_kind, v_amount);
  update players set
    money = money + case when v_kind = 'money' then v_amount else 0 end,
    xmas_tokens = xmas_tokens + case when v_kind = 'token' then 1 else 0 end,
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return json_build_object('day', v_day, 'kind', v_kind, 'amount', v_amount, 'player', row_to_json(v_player));
end;
$$;

-- ---------------------------------------------------------------- daily streak

-- Once a day (Norwegian time). Missing a day starts over at 1. Day n pays n × 10m, at most 1b.
create or replace function public.claim_streak()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Oslo')::date;
  v_player public.players;
  v_streak int;
  v_reward bigint;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  if v_player.last_streak_date = v_today then
    return json_build_object('claimed', false, 'reward', 0, 'player', row_to_json(v_player));
  end if;

  v_streak := case when v_player.last_streak_date = v_today - 1 then v_player.streak + 1 else 1 end;
  v_reward := least(v_streak * 10000000::bigint, 1000000000);

  update players set
    streak = v_streak,
    best_streak = greatest(best_streak, v_streak),
    last_streak_date = v_today,
    money = money + v_reward,
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return json_build_object('claimed', true, 'reward', v_reward, 'player', row_to_json(v_player));
end;
$$;

-- ---------------------------------------------------------------- admin panel

create or replace function public.admin_grant(p_kind text, p_amount bigint)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_player public.players;
  v_add bigint;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found or not v_player.is_admin then raise exception 'not_admin'; end if;

  if p_kind = 'money' then
    -- Stay well inside what the browser can count exactly (2^53), and remember how much
    -- came from the admin panel so the fortune leaderboard can leave it out.
    v_add := least(greatest(0, least(coalesce(p_amount, 0), 1000000000000000)), 9000000000000000 - v_player.money);
    update players set money = money + v_add, admin_money = admin_money + v_add, updated_at = now()
    where id = v_uid returning * into v_player;
  elsif p_kind = 'unlock_all' then
    update players set
      has_invisibility = true, has_shapeshift = true, world2_unlocked = true, has_gun = true, has_double = true,
      has_silas_skin = true, has_markus_skin = true, world3_unlocked = true, has_flamethrower = true,
      has_energy = true, has_vivaan_skin = true, has_snowman_skin = true, has_present_skin = true,
      has_santa_skin = true, has_elf_skin = true, updated_at = now()
    where id = v_uid returning * into v_player;
  elsif p_kind = 'tokens' then
    update players set xmas_tokens = least(xmas_tokens + 10, 100000), updated_at = now()
    where id = v_uid returning * into v_player;
  elsif p_kind = 'reset_snute' then
    update players set snute_beaten = false, updated_at = now() where id = v_uid returning * into v_player;
  else
    raise exception 'invalid_grant';
  end if;
  return v_player;
end;
$$;

revoke all on function public.spin_lottery() from public, anon;
revoke all on function public.open_advent() from public, anon;
revoke all on function public.claim_streak() from public, anon;
grant execute on function public.spin_lottery() to authenticated;
grant execute on function public.open_advent() to authenticated;
grant execute on function public.claim_streak() to authenticated;
