-- Email accounts and claiming old scores, World 4 (the bank) and the new Christmas calendar.
-- Run after 004_christmas.sql. Prices, spawn counts and calendar content must match src/config.ts.
--
-- The admin who approves score claims is listed in site_admins (not in this public repo):
--   insert into public.site_admins (email) values ('<email>');

alter table public.players
  add column if not exists world4_unlocked boolean not null default false,
  add column if not exists bank_code boolean not null default false,
  add column if not exists calendar_skins text[] not null default '{}',
  add column if not exists best_w4 bigint not null default 0;

create index if not exists players_best_w4_idx on public.players (best_w4 desc);

alter table public.runs drop constraint if exists runs_difficulty_check;
alter table public.runs add constraint runs_difficulty_check check (difficulty in ('easy', 'hard', 'w2', 'w3', 'xmas', 'w4'));
alter table public.runs add column if not exists items jsonb not null default '{}';

-- The old money-or-token calendar is replaced by challenges.
drop function if exists public.open_advent();

create table if not exists public.site_admins (
  email text primary key
);
alter table public.site_admins enable row level security;
revoke all on public.site_admins from anon, authenticated;

-- Proof that a browser owns its anonymous score, so it can follow into an email account.
create table if not exists public.transfer_tokens (
  token uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.transfer_tokens enable row level security;
revoke all on public.transfer_tokens from anon, authenticated;

create table if not exists public.claim_requests (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users (id) on delete cascade,
  target_id uuid references public.players (id) on delete set null,
  target_nickname text not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists claim_requests_pending_idx on public.claim_requests (status, created_at);
alter table public.claim_requests enable row level security;
drop policy if exists "own claims" on public.claim_requests;
create policy "own claims" on public.claim_requests for select using (auth.uid() = requester);
revoke insert, update, delete on public.claim_requests from anon, authenticated;

create table if not exists public.advent_doors (
  player_id uuid not null references public.players (id) on delete cascade,
  day int not null check (day between 1 and 24),
  opened_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (player_id, day)
);
alter table public.advent_doors enable row level security;
drop policy if exists "own doors" on public.advent_doors;
create policy "own doors" on public.advent_doors for select using (auth.uid() = player_id);
revoke insert, update, delete on public.advent_doors from anon, authenticated;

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
    when 'w4' then case p_item
      when 'cash' then 2000000000000
      when 'watch' then 3000000000000
      when 'goldbar' then 5000000000000
      when 'diamond' then 10000000000000
      when 'safe' then 50000000000000
      when 'crown' then 100000000000000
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
  when p_difficulty = 'w4' then
    case p_item
      when 'cash' then 10
      when 'watch' then 5
      when 'goldbar' then 6
      when 'diamond' then 4
      when 'safe' then 1
      when 'crown' then 1
    end
  end
$$;

create or replace function public.start_run(p_difficulty text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_fee bigint := case p_difficulty when 'easy' then 0 when 'hard' then 100000 when 'w2' then 0 when 'w3' then 0 when 'xmas' then 0 when 'w4' then 0 end;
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
  if p_difficulty = 'w4' and not v_player.world4_unlocked then raise exception 'locked'; end if;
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
      -- The crown is behind the secret room's code from the Christmas calendar.
      if v_key = 'crown' and not v_player.bank_code then raise exception 'invalid_items'; end if;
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

  -- What was carried out is kept for the Christmas calendar's challenges.
  update runs set finished_at = now(), escaped = v_escaped, loot = v_loot,
    items = case when v_escaped then coalesce(p_items, '{}'::jsonb) else '{}'::jsonb end
  where id = v_run.id;

  update players set
    money = money + v_loot,
    xmas_tokens = xmas_tokens + v_tokens,
    best_easy = case when v_run.difficulty = 'easy' then greatest(best_easy, v_loot) else best_easy end,
    best_hard = case when v_run.difficulty = 'hard' then greatest(best_hard, v_loot) else best_hard end,
    best_w2 = case when v_run.difficulty = 'w2' then greatest(best_w2, v_loot) else best_w2 end,
    best_w3 = case when v_run.difficulty = 'w3' then greatest(best_w3, v_loot) else best_w3 end,
    best_w4 = case when v_run.difficulty = 'w4' then greatest(best_w4, v_loot) else best_w4 end,
    snute_beaten = snute_beaten or (v_trophy and v_escaped),
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return v_player;
end;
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
    when 'world4' then 10000000000000
  end::bigint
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
    when 'world4' then v_player.world4_unlocked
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
    world4_unlocked = world4_unlocked or p_ability = 'world4',
    updated_at = now()
  where id = v_uid
  returning * into v_player;

  return v_player;
end;
$$;

-- ---------------------------------------------------------------- accounts

-- The signed-in user's email if it is a confirmed email account (not an anonymous browser account).
create or replace function public.current_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.email from auth.users u
  where u.id = auth.uid() and not coalesce(u.is_anonymous, false) and u.email_confirmed_at is not null
$$;
revoke all on function public.current_email() from public, anon, authenticated;

create or replace function public.am_i_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from site_admins where lower(email) = lower(current_email()))
$$;

-- Whether a score still belongs to an anonymous browser account (only those can be claimed).
create or replace function public.is_claimable(p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from auth.users u where u.id = p_player and coalesce(u.is_anonymous, false))
$$;
revoke all on function public.is_claimable(uuid) from public, anon, authenticated;

-- Moves score p_src into account p_dst. If the account already has a score they are merged:
-- money and tokens are added, everything unlocked is kept and the best results win. The old
-- score disappears, so it can only ever be claimed once. It keeps the claimed score's name.
create or replace function public.merge_score(p_src uuid, p_dst uuid)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_src public.players;
  v_dst public.players;
begin
  if p_src = p_dst then
    select * into v_dst from players where id = p_dst;
    return v_dst;
  end if;
  select * into v_src from players where id = p_src for update;
  if not found then raise exception 'no_score'; end if;
  select * into v_dst from players where id = p_dst for update;
  if not found then
    insert into players (id, nickname) values (p_dst, '~' || left(replace(p_dst::text, '-', ''), 14));
  end if;

  update players d set
    money = least(d.money + s.money, 9000000000000000),
    admin_money = d.admin_money + s.admin_money,
    has_invisibility = d.has_invisibility or s.has_invisibility,
    has_shapeshift = d.has_shapeshift or s.has_shapeshift,
    has_gun = d.has_gun or s.has_gun,
    has_double = d.has_double or s.has_double,
    world2_unlocked = d.world2_unlocked or s.world2_unlocked,
    has_silas_skin = d.has_silas_skin or s.has_silas_skin,
    has_markus_skin = d.has_markus_skin or s.has_markus_skin,
    world3_unlocked = d.world3_unlocked or s.world3_unlocked,
    has_flamethrower = d.has_flamethrower or s.has_flamethrower,
    has_energy = d.has_energy or s.has_energy,
    has_vivaan_skin = d.has_vivaan_skin or s.has_vivaan_skin,
    snute_beaten = d.snute_beaten or s.snute_beaten,
    is_admin = d.is_admin or s.is_admin,
    has_snowman_skin = d.has_snowman_skin or s.has_snowman_skin,
    has_present_skin = d.has_present_skin or s.has_present_skin,
    has_santa_skin = d.has_santa_skin or s.has_santa_skin,
    has_elf_skin = d.has_elf_skin or s.has_elf_skin,
    world4_unlocked = d.world4_unlocked or s.world4_unlocked,
    bank_code = d.bank_code or s.bank_code,
    calendar_skins = array(select distinct unnest(d.calendar_skins || s.calendar_skins)),
    xmas_tokens = d.xmas_tokens + s.xmas_tokens,
    streak = greatest(d.streak, s.streak),
    best_streak = greatest(d.best_streak, s.best_streak),
    last_streak_date = greatest(d.last_streak_date, s.last_streak_date),
    best_easy = greatest(d.best_easy, s.best_easy),
    best_hard = greatest(d.best_hard, s.best_hard),
    best_w2 = greatest(d.best_w2, s.best_w2),
    best_w3 = greatest(d.best_w3, s.best_w3),
    best_w4 = greatest(d.best_w4, s.best_w4),
    created_at = least(d.created_at, s.created_at),
    updated_at = now()
  from players s
  where d.id = p_dst and s.id = p_src;

  update runs set player_id = p_dst where player_id = p_src;
  insert into advent_claims (player_id, day, kind, amount, at)
    select p_dst, day, kind, amount, at from advent_claims where player_id = p_src
    on conflict do nothing;
  insert into advent_doors (player_id, day, opened_at, completed_at)
    select p_dst, day, opened_at, completed_at from advent_doors where player_id = p_src
    on conflict (player_id, day) do update set completed_at = coalesce(advent_doors.completed_at, excluded.completed_at);
  update claim_requests set status = 'rejected', decided_at = now()
    where target_id = p_src and status = 'pending';

  delete from players where id = p_src;
  update players set nickname = v_src.nickname where id = p_dst returning * into v_dst;
  return v_dst;
end;
$$;
revoke all on function public.merge_score(uuid, uuid) from public, anon, authenticated;

-- Called by the anonymous browser account just before it signs in with email.
create or replace function public.create_transfer()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_token uuid;
begin
  if v_uid is null or not is_claimable(v_uid) then raise exception 'not_claimable'; end if;
  if not exists (select 1 from players where id = v_uid) then raise exception 'no_score'; end if;
  delete from transfer_tokens where player_id = v_uid;
  insert into transfer_tokens (player_id) values (v_uid) returning token into v_token;
  return v_token;
end;
$$;

-- Called by the email account right after signing in on the same browser.
create or replace function public.redeem_transfer(p_token uuid)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_src uuid;
begin
  if current_email() is null then raise exception 'login_required'; end if;
  select player_id into v_src from transfer_tokens where token = p_token and created_at > now() - interval '1 day';
  if v_src is null then raise exception 'no_score'; end if;
  delete from transfer_tokens where token = p_token;
  if not is_claimable(v_src) then raise exception 'not_claimable'; end if;
  return merge_score(v_src, v_uid);
end;
$$;

-- An email account asks the admin for a score it has lost (another device, cleared browser).
create or replace function public.request_claim(p_nickname text, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_target public.players;
begin
  if current_email() is null then raise exception 'login_required'; end if;
  select * into v_target from players where lower(nickname) = lower(btrim(p_nickname));
  if not found then raise exception 'no_score'; end if;
  if v_target.id = v_uid or not is_claimable(v_target.id) then raise exception 'not_claimable'; end if;
  if exists (select 1 from claim_requests where requester = v_uid and target_id = v_target.id and status = 'pending') then
    raise exception 'already';
  end if;
  if (select count(*) from claim_requests where requester = v_uid and status = 'pending') >= 5 then
    raise exception 'too_many';
  end if;
  insert into claim_requests (requester, target_id, target_nickname, note)
  values (v_uid, v_target.id, v_target.nickname, left(coalesce(p_note, ''), 300));
end;
$$;

create or replace function public.admin_list_claims()
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not am_i_site_admin() then raise exception 'not_admin'; end if;
  return coalesce((
    select json_agg(json_build_object(
      'id', c.id, 'nickname', c.target_nickname, 'email', u.email, 'money', coalesce(p.money, 0),
      'note', c.note, 'created_at', c.created_at
    ) order by c.created_at)
    from claim_requests c
    join auth.users u on u.id = c.requester
    left join players p on p.id = c.target_id
    where c.status = 'pending'
  ), '[]'::json);
end;
$$;

create or replace function public.admin_decide_claim(p_request uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.claim_requests;
begin
  if not am_i_site_admin() then raise exception 'not_admin'; end if;
  select * into v_req from claim_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'no_score'; end if;
  if p_approve then
    if v_req.target_id is null or not is_claimable(v_req.target_id) then raise exception 'not_claimable'; end if;
    perform merge_score(v_req.target_id, v_req.requester);
  end if;
  update claim_requests set status = case when p_approve then 'approved' else 'rejected' end, decided_at = now()
  where id = p_request;
end;
$$;

-- Scores that still belong to anonymous browser accounts, for the admin's "assign" search.
create or replace function public.admin_list_scores(p_search text)
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if not am_i_site_admin() then raise exception 'not_admin'; end if;
  return coalesce((
    select json_agg(json_build_object('id', x.id, 'nickname', x.nickname, 'money', x.money))
    from (
      select p.id, p.nickname, p.money from players p
      join auth.users u on u.id = p.id and coalesce(u.is_anonymous, false)
      where p.nickname ilike '%' || coalesce(p_search, '') || '%'
      order by p.money desc
      limit 30
    ) x
  ), '[]'::json);
end;
$$;

create or replace function public.admin_assign_score(p_player uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if not am_i_site_admin() then raise exception 'not_admin'; end if;
  if not is_claimable(p_player) then raise exception 'not_claimable'; end if;
  select id into v_user from auth.users
  where lower(email) = lower(btrim(p_email)) and not coalesce(is_anonymous, false) and email_confirmed_at is not null;
  if v_user is null then raise exception 'no_account'; end if;
  perform merge_score(p_player, v_user);
end;
$$;

-- ---------------------------------------------------------------- Christmas calendar

-- One challenge per door. Keys: level (escape from it), items (at least these), min_loot, streak.
create or replace function public.advent_spec(p_day int)
returns jsonb
language sql
immutable
as $$
  select case p_day
    when 1 then '{"level":"easy","items":{"diamond":1}}'
    when 2 then '{"level":"easy","items":{"brunost":3}}'
    when 3 then '{"level":"hard"}'
    when 4 then '{"streak":true}'
    when 5 then '{"level":"easy","items":{"pokemon":2}}'
    when 6 then '{"level":"w2"}'
    when 7 then '{"level":"xmas","items":{"gift":1}}'
    when 8 then '{"level":"xmas","items":{"token":3}}'
    when 9 then '{"level":"xmas","items":{"candycane":10}}'
    when 10 then '{"level":"hard","min_loot":10000000}'
    when 11 then '{"level":"w2","items":{"playstation":1}}'
    when 12 then '{"level":"w2","items":{"bosscard":1}}'
    when 13 then '{"level":"xmas","items":{"goldgift":1}}'
    when 14 then '{"level":"w3"}'
    when 15 then '{"level":"w3","items":{"strawhat":1}}'
    when 16 then '{"level":"xmas","items":{"candycane":5,"gingerbread":5}}'
    when 17 then '{"level":"w4"}'
    when 18 then '{"level":"w4","items":{"goldbar":3}}'
    when 19 then '{"level":"w3","items":{"sushi":1}}'
    when 20 then '{"level":"w4","min_loot":20000000000000}'
    when 21 then '{"level":"w4","items":{"crown":1}}'
    when 22 then '{"streak":true}'
    when 23 then '{"level":"w3","items":{"vivaanchest":1}}'
    when 24 then '{"level":"xmas","min_loot":1000000000}'
  end::jsonb
$$;

-- Keys: money, tokens, skin, bank_code.
create or replace function public.advent_reward(p_day int)
returns jsonb
language sql
immutable
as $$
  select case p_day
    when 1 then '{"money":100000000}'
    when 2 then '{"tokens":2}'
    when 3 then '{"money":500000000}'
    when 4 then '{"tokens":1}'
    when 5 then '{"skin":"reindeer"}'
    when 6 then '{"money":1000000000}'
    when 7 then '{"tokens":3}'
    when 8 then '{"money":5000000000}'
    when 9 then '{"skin":"gingerbread"}'
    when 10 then '{"tokens":3}'
    when 11 then '{"money":10000000000}'
    when 12 then '{"skin":"nutcracker"}'
    when 13 then '{"tokens":5}'
    when 14 then '{"money":50000000000}'
    when 15 then '{"tokens":10}'
    when 16 then '{"money":20000000000}'
    when 17 then '{"money":1000000000000}'
    when 18 then '{"bank_code":true}'
    when 19 then '{"tokens":10}'
    when 20 then '{"money":5000000000000}'
    when 21 then '{"tokens":50}'
    when 22 then '{"tokens":15}'
    when 23 then '{"money":10000000000000}'
    when 24 then '{"skin":"goldthief","tokens":25}'
  end::jsonb
$$;

-- Today's door (Norwegian time) is free; an older door costs 1b. Doors open 1–24 December.
create or replace function public.open_door(p_day int)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Oslo')::date;
  v_player public.players;
  v_cost bigint;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  if extract(month from v_today) <> 12 or p_day < 1 or p_day > least(extract(day from v_today)::int, 24) then
    raise exception 'closed';
  end if;
  if exists (select 1 from advent_doors where player_id = v_uid and day = p_day) then return v_player; end if;
  v_cost := case when p_day < extract(day from v_today) then 1000000000 else 0 end;
  if v_player.money < v_cost then raise exception 'not_enough_money'; end if;
  insert into advent_doors (player_id, day) values (v_uid, p_day);
  update players set money = money - v_cost, updated_at = now() where id = v_uid returning * into v_player;
  return v_player;
end;
$$;

-- Checks the door's challenge (done after the door was opened) and hands out the prize once.
create or replace function public.complete_door(p_day int)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_door public.advent_doors;
  v_player public.players;
  v_spec jsonb := advent_spec(p_day);
  v_reward jsonb := advent_reward(p_day);
  v_done boolean;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_player from players where id = v_uid for update;
  if not found then raise exception 'no_player'; end if;
  select * into v_door from advent_doors where player_id = v_uid and day = p_day for update;
  if not found then raise exception 'closed'; end if;
  if v_door.completed_at is not null then return json_build_object('done', true, 'player', row_to_json(v_player)); end if;

  if v_spec ? 'streak' then
    v_done := v_player.last_streak_date >= (v_door.opened_at at time zone 'Europe/Oslo')::date;
  else
    v_done := exists (
      select 1 from runs r
      where r.player_id = v_uid and r.escaped and r.finished_at >= v_door.opened_at
        and (not v_spec ? 'level' or r.difficulty = v_spec->>'level')
        and r.loot >= coalesce((v_spec->>'min_loot')::bigint, 0)
        and not exists (
          select 1 from jsonb_each_text(coalesce(v_spec->'items', '{}'::jsonb)) e
          where coalesce((r.items->>e.key)::int, 0) < e.value::int
        )
    );
  end if;
  if not coalesce(v_done, false) then return json_build_object('done', false, 'player', row_to_json(v_player)); end if;

  update advent_doors set completed_at = now() where player_id = v_uid and day = p_day;
  update players set
    money = money + coalesce((v_reward->>'money')::bigint, 0),
    xmas_tokens = xmas_tokens + coalesce((v_reward->>'tokens')::int, 0),
    calendar_skins = case
      when v_reward ? 'skin' and not (v_reward->>'skin' = any (calendar_skins)) then calendar_skins || (v_reward->>'skin')
      else calendar_skins
    end,
    bank_code = bank_code or coalesce((v_reward->>'bank_code')::boolean, false),
    updated_at = now()
  where id = v_uid
  returning * into v_player;
  return json_build_object('done', true, 'player', row_to_json(v_player));
end;
$$;

-- The admin panel's "unlock everything" now includes the bank, the code and the calendar skins.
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
      has_santa_skin = true, has_elf_skin = true, world4_unlocked = true, bank_code = true,
      calendar_skins = '{reindeer,gingerbread,nutcracker,goldthief}', updated_at = now()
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

revoke all on function public.am_i_site_admin() from public, anon;
revoke all on function public.create_transfer() from public, anon;
revoke all on function public.redeem_transfer(uuid) from public, anon;
revoke all on function public.request_claim(text, text) from public, anon;
revoke all on function public.admin_list_claims() from public, anon;
revoke all on function public.admin_decide_claim(uuid, boolean) from public, anon;
revoke all on function public.admin_list_scores(text) from public, anon;
revoke all on function public.admin_assign_score(uuid, text) from public, anon;
revoke all on function public.open_door(int) from public, anon;
revoke all on function public.complete_door(int) from public, anon;
grant execute on function public.am_i_site_admin() to authenticated;
grant execute on function public.create_transfer() to authenticated;
grant execute on function public.redeem_transfer(uuid) to authenticated;
grant execute on function public.request_claim(text, text) to authenticated;
grant execute on function public.admin_list_claims() to authenticated;
grant execute on function public.admin_decide_claim(uuid, boolean) to authenticated;
grant execute on function public.admin_list_scores(text) to authenticated;
grant execute on function public.admin_assign_score(uuid, text) to authenticated;
grant execute on function public.open_door(int) to authenticated;
grant execute on function public.complete_door(int) to authenticated;
