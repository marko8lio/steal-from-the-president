import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ENTRY_FEE,
  ITEMS,
  SHOP_PRICES,
  SNUTE_CHANCE,
  SPAWN_COUNTS,
  price,
  worldOf,
  ADVENT_MONEY,
  ADVENT_TOKEN_CHANCE,
  LOTTERY_ODDS,
  XMAS_SKINS,
  streakReward,
  type ItemType,
  type Level,
  type Purchase,
  type XmasSkin,
} from './config';

export interface Player {
  nickname: string;
  money: number;
  hasInvisibility: boolean;
  hasShapeshift: boolean;
  hasGun: boolean;
  hasDouble: boolean;
  world2Unlocked: boolean;
  hasSilasSkin: boolean;
  hasMarkusSkin: boolean;
  world3Unlocked: boolean;
  hasFlamethrower: boolean;
  hasEnergy: boolean;
  hasVivaanSkin: boolean;
  /** The angry Snute in the blue house can only be beaten once. */
  snuteBeaten: boolean;
  isAdmin: boolean;
  /** Money handed out by the admin panel; the fortune leaderboard leaves it out. */
  adminMoney: number;
  hasSnowmanSkin: boolean;
  hasPresentSkin: boolean;
  hasSantaSkin: boolean;
  hasElfSkin: boolean;
  xmasTokens: number;
  streak: number;
  bestStreak: number;
  /** Last day (YYYY-MM-DD, Norwegian time) the daily streak was claimed. */
  lastStreakDate: string | null;
  bestEasy: number;
  bestHard: number;
  bestW2: number;
  bestW3: number;
}

export type BoardKind = 'money' | 'best_easy' | 'best_hard' | 'best_w2' | 'best_w3' | 'best_streak';

/** What the admin panel can hand out. */
export type AdminGrant = 'money' | 'unlock_all' | 'reset_snute' | 'tokens';

export interface StreakResult {
  player: Player;
  /** False if today's streak was already claimed. */
  claimed: boolean;
  reward: number;
}

export interface AdventResult {
  player: Player;
  day: number;
  kind: 'money' | 'token';
  amount: number;
}

export interface SpinResult {
  player: Player;
  skin: XmasSkin;
}

/** Today's date in Norway as YYYY-MM-DD (the streak and the advent calendar follow Norwegian days). */
export function osloDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export interface BoardRow {
  nickname: string;
  value: number;
  me: boolean;
}

export type ItemCounts = Partial<Record<ItemType, number>>;

export interface RunStart {
  runId: string;
  player: Player;
  /** Whether the rare Snute spawns this run (decided by the server). */
  snute: boolean;
}

export interface Backend {
  readonly online: boolean;
  /** Signs in and returns the player, or null if no nickname has been chosen yet. */
  init(): Promise<Player | null>;
  setNickname(name: string): Promise<Player>;
  startRun(level: Level): Promise<RunStart>;
  finishRun(runId: string, escaped: boolean, items: ItemCounts): Promise<Player>;
  buy(item: Purchase): Promise<Player>;
  leaderboard(kind: BoardKind): Promise<BoardRow[]>;
  /** The password is checked on the server; it is never in the client code. */
  adminLogin(password: string): Promise<Player>;
  adminGrant(kind: AdminGrant, amount?: number): Promise<Player>;
  claimStreak(): Promise<StreakResult>;
  openAdvent(): Promise<AdventResult>;
  /** Days of the advent calendar this player has opened, with what they got. */
  adventClaims(): Promise<{ day: number; kind: 'money' | 'token'; amount: number }[]>;
  spin(): Promise<SpinResult>;
}

export class BackendError extends Error {
  constructor(
    public code: 'nickname_taken' | 'nickname_invalid' | 'not_enough_money' | 'locked' | 'wrong_password' | 'too_many' | 'offline' | 'already' | 'closed' | 'no_tokens' | 'other',
    message?: string,
  ) {
    super(message ?? code);
  }
}

export function lootValue(level: Level, items: ItemCounts, double: boolean): number {
  const counts = SPAWN_COUNTS[worldOf(level)];
  const sum = ITEMS[worldOf(level)].reduce((s, t) => s + Math.min(items[t] ?? 0, counts[t] ?? 0) * price(level, t), 0);
  return double ? sum * 2 : sum;
}

export const owns = (p: Player, item: Purchase): boolean =>
  ({
    invisibility: p.hasInvisibility,
    shapeshift: p.hasShapeshift,
    gun: p.hasGun,
    double: p.hasDouble,
    world2: p.world2Unlocked,
    silas_skin: p.hasSilasSkin,
    markus_skin: p.hasMarkusSkin,
    world3: p.world3Unlocked,
    flamethrower: p.hasFlamethrower,
    energy: p.hasEnergy,
    vivaan_skin: p.hasVivaanSkin,
  })[item];

/** Which world's unlock a shop item needs, if any. */
export const shopWorld = (item: Purchase): 'w2' | 'w3' | null =>
  ['gun', 'double', 'silas_skin', 'markus_skin'].includes(item)
    ? 'w2'
    : ['flamethrower', 'energy', 'vivaan_skin'].includes(item)
      ? 'w3'
      : null;

const unlocked = (p: Player, w: 'w2' | 'w3' | null) => (w === 'w2' ? p.world2Unlocked : w === 'w3' ? p.world3Unlocked : true);

// ---------------------------------------------------------------- Supabase

interface PlayerRow {
  id: string;
  nickname: string;
  money: number;
  has_invisibility: boolean;
  has_shapeshift: boolean;
  has_gun?: boolean;
  has_double?: boolean;
  world2_unlocked?: boolean;
  has_silas_skin?: boolean;
  has_markus_skin?: boolean;
  world3_unlocked?: boolean;
  has_flamethrower?: boolean;
  has_energy?: boolean;
  has_vivaan_skin?: boolean;
  snute_beaten?: boolean;
  is_admin?: boolean;
  admin_money?: number;
  has_snowman_skin?: boolean;
  has_present_skin?: boolean;
  has_santa_skin?: boolean;
  has_elf_skin?: boolean;
  xmas_tokens?: number;
  streak?: number;
  best_streak?: number;
  last_streak_date?: string | null;
  best_easy: number;
  best_hard: number;
  best_w2?: number;
  best_w3?: number;
}

const fromRow = (r: PlayerRow): Player => ({
  nickname: r.nickname,
  money: Number(r.money),
  hasInvisibility: r.has_invisibility,
  hasShapeshift: r.has_shapeshift,
  hasGun: !!r.has_gun,
  hasDouble: !!r.has_double,
  world2Unlocked: !!r.world2_unlocked,
  hasSilasSkin: !!r.has_silas_skin,
  hasMarkusSkin: !!r.has_markus_skin,
  world3Unlocked: !!r.world3_unlocked,
  hasFlamethrower: !!r.has_flamethrower,
  hasEnergy: !!r.has_energy,
  hasVivaanSkin: !!r.has_vivaan_skin,
  snuteBeaten: !!r.snute_beaten,
  isAdmin: !!r.is_admin,
  adminMoney: Number(r.admin_money ?? 0),
  hasSnowmanSkin: !!r.has_snowman_skin,
  hasPresentSkin: !!r.has_present_skin,
  hasSantaSkin: !!r.has_santa_skin,
  hasElfSkin: !!r.has_elf_skin,
  xmasTokens: Number(r.xmas_tokens ?? 0),
  streak: Number(r.streak ?? 0),
  bestStreak: Number(r.best_streak ?? 0),
  lastStreakDate: r.last_streak_date ?? null,
  bestEasy: Number(r.best_easy),
  bestHard: Number(r.best_hard),
  bestW2: Number(r.best_w2 ?? 0),
  bestW3: Number(r.best_w3 ?? 0),
});

function toError(err: { message?: string } | null): BackendError {
  const msg = err?.message ?? '';
  for (const code of ['nickname_taken', 'nickname_invalid', 'not_enough_money', 'locked', 'wrong_password', 'too_many', 'already', 'closed', 'no_tokens'] as const)
    if (msg.includes(code)) return new BackendError(code);
  return new BackendError('other', msg);
}

class SupabaseBackend implements Backend {
  readonly online = true;
  private sb: SupabaseClient;
  private uid = '';

  constructor(url: string, key: string) {
    this.sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  }

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw toError(error);
    return data as T;
  }

  async init() {
    let { data } = await this.sb.auth.getSession();
    if (!data.session) {
      const res = await this.sb.auth.signInAnonymously();
      if (res.error) throw toError(res.error);
      data = { session: res.data.session! };
    }
    this.uid = data.session!.user.id;
    const { data: row, error } = await this.sb.from('players').select('*').eq('id', this.uid).maybeSingle();
    if (error) throw toError(error);
    return row ? fromRow(row as PlayerRow) : null;
  }

  async setNickname(name: string) {
    return fromRow(await this.rpc<PlayerRow>('set_nickname', { p_nickname: name }));
  }

  async startRun(level: Level) {
    const res = await this.rpc<{ run_id: string; player: PlayerRow; snute?: boolean }>('start_run', { p_difficulty: level });
    return { runId: res.run_id, player: fromRow(res.player), snute: !!res.snute };
  }

  async finishRun(runId: string, escaped: boolean, items: ItemCounts) {
    return fromRow(await this.rpc<PlayerRow>('finish_run', { p_run_id: runId, p_escaped: escaped, p_items: items }));
  }

  async buy(item: Purchase) {
    return fromRow(await this.rpc<PlayerRow>('buy_ability', { p_ability: item }));
  }

  async leaderboard(kind: BoardKind) {
    // Everyone counts, but the fortune board leaves out money from the admin panel.
    const col = kind === 'money' ? 'fortune_clean' : kind;
    const { data, error } = await this.sb
      .from('players')
      .select(`id, nickname, ${col}`)
      .gt(col, 0)
      .order(col, { ascending: false })
      .limit(50);
    if (error) throw toError(error);
    return (data as unknown as Record<string, string | number>[]).map((r) => ({
      nickname: String(r.nickname),
      value: Number(r[col]),
      me: r.id === this.uid,
    }));
  }

  async claimStreak() {
    const res = await this.rpc<{ claimed: boolean; reward: number; player: PlayerRow }>('claim_streak', {});
    return { claimed: res.claimed, reward: Number(res.reward), player: fromRow(res.player) };
  }

  async openAdvent() {
    const res = await this.rpc<{ day: number; kind: 'money' | 'token'; amount: number; player: PlayerRow }>('open_advent', {});
    return { day: res.day, kind: res.kind, amount: Number(res.amount), player: fromRow(res.player) };
  }

  async adventClaims() {
    const { data, error } = await this.sb.from('advent_claims').select('day, kind, amount').eq('player_id', this.uid);
    if (error) throw toError(error);
    return (data as { day: number; kind: 'money' | 'token'; amount: number }[]).map((r) => ({ ...r, amount: Number(r.amount) }));
  }

  async spin() {
    const res = await this.rpc<{ skin: XmasSkin; player: PlayerRow }>('spin_lottery', {});
    return { skin: res.skin, player: fromRow(res.player) };
  }

  async adminLogin(password: string) {
    const res = await this.rpc<{ ok: boolean; player?: PlayerRow }>('admin_login', { p_password: password });
    if (!res.ok || !res.player) throw new BackendError('wrong_password');
    return fromRow(res.player);
  }

  async adminGrant(kind: AdminGrant, amount = 0) {
    return fromRow(await this.rpc<PlayerRow>('admin_grant', { p_kind: kind, p_amount: amount }));
  }
}

// ---------------------------------------------------------------- Offline fallback

const LOCAL_KEY = 'sftp.localPlayer';
const ADVENT_KEY = 'sftp.localAdvent';

const SKIN_FIELD: Record<XmasSkin, 'hasSnowmanSkin' | 'hasPresentSkin' | 'hasSantaSkin' | 'hasElfSkin'> = {
  snowman: 'hasSnowmanSkin',
  present: 'hasPresentSkin',
  santa: 'hasSantaSkin',
  elf: 'hasElfSkin',
};

// Offline mode rolls locally; online the server rolls (same odds, see config.ts).
function rollSkin(): XmasSkin {
  let r = Math.random() * 100;
  for (const s of XMAS_SKINS) {
    r -= LOTTERY_ODDS[s];
    if (r < 0) return s;
  }
  return 'snowman';
}

function rollAdvent(): { kind: 'money' | 'token'; amount: number } {
  if (Math.random() < ADVENT_TOKEN_CHANCE) return { kind: 'token', amount: 1 };
  const r = Math.random();
  return { kind: 'money', amount: ADVENT_MONEY.find(([, chance]) => r < chance)![0] };
}

const NEW_PLAYER: Omit<Player, 'nickname'> = {
  money: 0,
  hasInvisibility: false,
  hasShapeshift: false,
  hasGun: false,
  hasDouble: false,
  world2Unlocked: false,
  hasSilasSkin: false,
  hasMarkusSkin: false,
  world3Unlocked: false,
  hasFlamethrower: false,
  hasEnergy: false,
  hasVivaanSkin: false,
  snuteBeaten: false,
  isAdmin: false,
  adminMoney: 0,
  hasSnowmanSkin: false,
  hasPresentSkin: false,
  hasSantaSkin: false,
  hasElfSkin: false,
  xmasTokens: 0,
  streak: 0,
  bestStreak: 0,
  lastStreakDate: null,
  bestEasy: 0,
  bestHard: 0,
  bestW2: 0,
  bestW3: 0,
};

const PURCHASE_FIELD: Record<Purchase, keyof Player> = {
  invisibility: 'hasInvisibility',
  shapeshift: 'hasShapeshift',
  gun: 'hasGun',
  double: 'hasDouble',
  world2: 'world2Unlocked',
  silas_skin: 'hasSilasSkin',
  markus_skin: 'hasMarkusSkin',
  world3: 'world3Unlocked',
  flamethrower: 'hasFlamethrower',
  energy: 'hasEnergy',
  vivaan_skin: 'hasVivaanSkin',
};

class LocalBackend implements Backend {
  readonly online = false;
  private player: Player | null = null;
  private run: { id: string; level: Level } | null = null;

  private save() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.player));
    } catch {
      /* ignore */
    }
  }

  async init() {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? 'null');
      this.player = saved ? { ...NEW_PLAYER, ...saved } : null;
    } catch {
      this.player = null;
    }
    return this.player;
  }

  async setNickname(name: string) {
    const n = name.trim();
    if (n.length < 2 || n.length > 16) throw new BackendError('nickname_invalid');
    this.player = this.player ? { ...this.player, nickname: n } : { nickname: n, ...NEW_PLAYER };
    this.save();
    return this.player;
  }

  async startRun(level: Level) {
    const p = this.player!;
    if (((level === 'w2' || level === 'xmas') && !p.world2Unlocked) || (level === 'w3' && !p.world3Unlocked)) throw new BackendError('locked');
    if (p.money < ENTRY_FEE[level]) throw new BackendError('not_enough_money');
    p.money -= ENTRY_FEE[level];
    this.save();
    this.run = { id: String(Date.now()), level };
    return { runId: this.run.id, player: { ...p }, snute: (level === 'w2' || level === 'w3') && Math.random() < SNUTE_CHANCE };
  }

  async finishRun(runId: string, escaped: boolean, items: ItemCounts) {
    const p = this.player!;
    if (this.run?.id === runId && escaped) {
      const loot = lootValue(this.run.level, items, p.hasDouble);
      p.money += loot;
      if (this.run.level === 'easy') p.bestEasy = Math.max(p.bestEasy, loot);
      else if (this.run.level === 'hard') p.bestHard = Math.max(p.bestHard, loot);
      else if (this.run.level === 'w2') p.bestW2 = Math.max(p.bestW2, loot);
      else if (this.run.level === 'w3') p.bestW3 = Math.max(p.bestW3, loot);
      p.xmasTokens += Math.min(items.token ?? 0, SPAWN_COUNTS.xmas.token ?? 0);
      if (items.trophy) p.snuteBeaten = true;
    }
    this.run = null;
    this.save();
    return { ...p };
  }

  async buy(item: Purchase) {
    const p = this.player!;
    if (owns(p, item)) return { ...p };
    if (!unlocked(p, shopWorld(item))) throw new BackendError('locked');
    if (p.money < SHOP_PRICES[item]) throw new BackendError('not_enough_money');
    p.money -= SHOP_PRICES[item];
    (p[PURCHASE_FIELD[item]] as boolean) = true;
    this.save();
    return { ...p };
  }

  async leaderboard(kind: BoardKind) {
    const p = this.player;
    if (!p) return [];
    const value = {
      money: Math.max(0, p.money - p.adminMoney),
      best_easy: p.bestEasy,
      best_hard: p.bestHard,
      best_w2: p.bestW2,
      best_w3: p.bestW3,
      best_streak: p.bestStreak,
    }[kind];
    return value > 0 ? [{ nickname: p.nickname, value, me: true }] : [];
  }

  // The admin password lives only on the server, so there is no admin panel offline.
  async adminLogin(): Promise<Player> {
    throw new BackendError('offline');
  }

  async adminGrant(): Promise<Player> {
    throw new BackendError('offline');
  }

  private advent: Record<number, { kind: 'money' | 'token'; amount: number }> = (() => {
    try {
      return JSON.parse(localStorage.getItem(ADVENT_KEY) ?? '{}');
    } catch {
      return {};
    }
  })();

  async claimStreak() {
    const p = this.player!;
    const today = osloDate();
    if (p.lastStreakDate === today) return { player: { ...p }, claimed: false, reward: 0 };
    const yesterday = osloDate(new Date(Date.now() - 86_400_000));
    p.streak = p.lastStreakDate === yesterday ? p.streak + 1 : 1;
    p.bestStreak = Math.max(p.bestStreak, p.streak);
    p.lastStreakDate = today;
    const reward = streakReward(p.streak);
    p.money += reward;
    this.save();
    return { player: { ...p }, claimed: true, reward };
  }

  async openAdvent() {
    const p = this.player!;
    const [, month, day] = osloDate().split('-').map(Number);
    if (month !== 12 || day > 24) throw new BackendError('closed');
    if (this.advent[day]) throw new BackendError('already');
    const res = rollAdvent();
    if (res.kind === 'token') p.xmasTokens += 1;
    else p.money += res.amount;
    this.advent[day] = res;
    try {
      localStorage.setItem(ADVENT_KEY, JSON.stringify(this.advent));
    } catch {
      /* ignore */
    }
    this.save();
    return { player: { ...p }, day, ...res };
  }

  async adventClaims() {
    return Object.entries(this.advent).map(([day, r]) => ({ day: Number(day), ...r }));
  }

  async spin() {
    const p = this.player!;
    if (p.xmasTokens < 1) throw new BackendError('no_tokens');
    p.xmasTokens -= 1;
    const skin = rollSkin();
    p[SKIN_FIELD[skin]] = true;
    this.save();
    return { player: { ...p }, skin };
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const backend: Backend = url && key ? new SupabaseBackend(url, key) : new LocalBackend();
