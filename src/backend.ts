import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ENTRY_FEE,
  ITEMS,
  SHOP_PRICES,
  SNUTE_CHANCE,
  SPAWN_COUNTS,
  price,
  worldOf,
  ADVENT,
  ADVENT_OLD_DOOR_PRICE,
  LOTTERY_ODDS,
  XMAS_SKINS,
  streakReward,
  type AdventChallenge,
  type CalendarSkin,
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
  world4Unlocked: boolean;
  /** Won from the Christmas calendar: the code to the bank's secret room. */
  bankCode: boolean;
  calendarSkins: CalendarSkin[];
  bestW4: number;
}

export type BoardKind = 'money' | 'best_easy' | 'best_hard' | 'best_w2' | 'best_w3' | 'best_w4' | 'best_streak';

/** Who is signed in: an anonymous browser account, or an email account. */
export interface Account {
  email: string | null;
  /** May approve score claims (listed in site_admins on the server). */
  siteAdmin: boolean;
}

export interface ClaimRequest {
  id: string;
  nickname: string;
  status: 'pending' | 'approved' | 'rejected';
  note: string;
  createdAt: string;
  /** Only in the admin's list. */
  email?: string;
  money?: number;
}

export interface ClaimableScore {
  id: string;
  nickname: string;
  money: number;
}

export interface CalendarDoor {
  day: number;
  openedAt: string;
  completedAt: string | null;
}

/** What the admin panel can hand out. */
export type AdminGrant = 'money' | 'unlock_all' | 'reset_snute' | 'tokens';

export interface StreakResult {
  player: Player;
  /** False if today's streak was already claimed. */
  claimed: boolean;
  reward: number;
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
  spin(): Promise<SpinResult>;

  // Christmas calendar: open a door (today free, older 1b), then do its challenge and collect the prize.
  calendar(): Promise<CalendarDoor[]>;
  openDoor(day: number): Promise<Player>;
  /** Checks the challenge on the server; done = false if it isn't done yet. */
  completeDoor(day: number): Promise<{ player: Player; done: boolean }>;

  // Email accounts and claiming old scores.
  account(): Account;
  /** Sends a sign-in link and code. Remembers this browser's score so it follows along. */
  sendLoginEmail(email: string): Promise<void>;
  /** Signs in with the code from the email; returns the player (null = choose a name or claim a score). */
  verifyLoginCode(email: string, code: string): Promise<Player | null>;
  signOut(): Promise<Player | null>;
  requestClaim(nickname: string, note: string): Promise<void>;
  myClaims(): Promise<ClaimRequest[]>;
  adminClaims(): Promise<ClaimRequest[]>;
  adminDecide(id: string, approve: boolean): Promise<void>;
  adminScores(search: string): Promise<ClaimableScore[]>;
  adminAssign(scoreId: string, email: string): Promise<void>;
}

export class BackendError extends Error {
  constructor(
    public code:
      | 'nickname_taken'
      | 'nickname_invalid'
      | 'not_enough_money'
      | 'locked'
      | 'wrong_password'
      | 'too_many'
      | 'offline'
      | 'already'
      | 'closed'
      | 'no_tokens'
      | 'bad_code'
      | 'no_score'
      | 'not_claimable'
      | 'no_account'
      | 'login_required'
      | 'other',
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
    world4: p.world4Unlocked,
  })[item];

/** Whether a finished run meets a calendar challenge. */
export function meetsChallenge(c: AdventChallenge, run: { level: string; items: ItemCounts; loot: number }) {
  if (c.level && run.level !== c.level) return false;
  if ((c.minLoot ?? 0) > run.loot) return false;
  return Object.entries(c.items ?? {}).every(([k, n]) => (run.items[k as ItemType] ?? 0) >= (n ?? 0));
}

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
  world4_unlocked?: boolean;
  bank_code?: boolean;
  calendar_skins?: string[];
  best_w4?: number;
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
  world4Unlocked: !!r.world4_unlocked,
  bankCode: !!r.bank_code,
  calendarSkins: (r.calendar_skins ?? []) as CalendarSkin[],
  bestW4: Number(r.best_w4 ?? 0),
});

function toError(err: { message?: string } | null): BackendError {
  const msg = err?.message ?? '';
    for (const code of [
    'nickname_taken',
    'nickname_invalid',
    'not_enough_money',
    'locked',
    'wrong_password',
    'too_many',
    'already',
    'closed',
    'no_tokens',
    'no_score',
    'not_claimable',
    'no_account',
    'login_required',
  ] as const)
    if (msg.includes(code)) return new BackendError(code);
  return new BackendError('other', msg);
}

class SupabaseBackend implements Backend {
  readonly online = true;
  private sb: SupabaseClient;
  private uid = '';
  private acct: Account = { email: null, siteAdmin: false };

  constructor(url: string, key: string) {
    this.sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  }

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.sb.rpc(fn, args);
    if (error) throw toError(error);
    return data as T;
  }

  async init() {
    // A sign-in link from the email lands here with the session in the URL; supabase-js picks it up.
    let { data } = await this.sb.auth.getSession();
    if (!data.session) {
      const res = await this.sb.auth.signInAnonymously();
      if (res.error) throw toError(res.error);
      data = { session: res.data.session! };
    }
    if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname + location.search);
    return this.afterSignIn(data.session!.user);
  }

  /** Loads the account and player, and brings along the score this browser played before signing in. */
  private async afterSignIn(user: { id: string; email?: string; is_anonymous?: boolean }) {
    this.uid = user.id;
    const email = user.is_anonymous ? null : (user.email ?? null);
    if (email) {
      const token = readTransfer();
      if (token) {
        try {
          await this.rpc('redeem_transfer', { p_token: token });
        } catch (e) {
          console.error(e);
        }
        writeTransfer(null);
      }
    }
    const siteAdmin = email ? await this.rpc<boolean>('am_i_site_admin', {}).catch(() => false) : false;
    this.acct = { email, siteAdmin };
    const { data: row, error } = await this.sb.from('players').select('*').eq('id', this.uid).maybeSingle();
    if (error) throw toError(error);
    return row ? fromRow(row as PlayerRow) : null;
  }

  account() {
    return this.acct;
  }

  async sendLoginEmail(email: string) {
    if (!this.acct.email) {
      // Prove this browser owns its score, so it can follow into the email account.
      const { data } = await this.sb.from('players').select('id').eq('id', this.uid).maybeSingle();
      writeTransfer(data ? await this.rpc<string>('create_transfer', {}) : null);
    }
    const { error } = await this.sb.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw new BackendError(error.status === 429 ? 'too_many' : 'other', error.message);
  }

  async verifyLoginCode(email: string, code: string) {
    const { data, error } = await this.sb.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    if (error || !data.user) throw new BackendError('bad_code', error?.message);
    return this.afterSignIn(data.user);
  }

  async signOut() {
    await this.sb.auth.signOut();
    const res = await this.sb.auth.signInAnonymously();
    if (res.error) throw toError(res.error);
    return this.afterSignIn(res.data.user!);
  }

  async requestClaim(nickname: string, note: string) {
    await this.rpc('request_claim', { p_nickname: nickname, p_note: note });
  }

  async myClaims() {
    const { data, error } = await this.sb
      .from('claim_requests')
      .select('id, target_nickname, status, note, created_at')
      .eq('requester', this.uid)
      .order('created_at', { ascending: false });
    if (error) throw toError(error);
    return (data as { id: string; target_nickname: string; status: ClaimRequest['status']; note: string; created_at: string }[]).map(
      (r) => ({ id: r.id, nickname: r.target_nickname, status: r.status, note: r.note, createdAt: r.created_at }),
    );
  }

  async adminClaims() {
    const rows = await this.rpc<{ id: string; nickname: string; email: string; money: number; note: string; created_at: string }[]>(
      'admin_list_claims',
      {},
    );
    return rows.map((r) => ({ ...r, money: Number(r.money), status: 'pending' as const, createdAt: r.created_at }));
  }

  async adminDecide(id: string, approve: boolean) {
    await this.rpc('admin_decide_claim', { p_request: id, p_approve: approve });
  }

  async adminScores(search: string) {
    const rows = await this.rpc<{ id: string; nickname: string; money: number }[]>('admin_list_scores', { p_search: search });
    return rows.map((r) => ({ ...r, money: Number(r.money) }));
  }

  async adminAssign(scoreId: string, email: string) {
    await this.rpc('admin_assign_score', { p_player: scoreId, p_email: email });
  }

  async calendar() {
    const { data, error } = await this.sb.from('advent_doors').select('day, opened_at, completed_at').eq('player_id', this.uid);
    if (error) throw toError(error);
    return (data as { day: number; opened_at: string; completed_at: string | null }[]).map((r) => ({
      day: r.day,
      openedAt: r.opened_at,
      completedAt: r.completed_at,
    }));
  }

  async openDoor(day: number) {
    return fromRow(await this.rpc<PlayerRow>('open_door', { p_day: day }));
  }

  async completeDoor(day: number) {
    const res = await this.rpc<{ done: boolean; player: PlayerRow }>('complete_door', { p_day: day });
    return { done: res.done, player: fromRow(res.player) };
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

const TRANSFER_KEY = 'sftp.transfer';

function readTransfer(): string | null {
  try {
    return localStorage.getItem(TRANSFER_KEY);
  } catch {
    return null;
  }
}

function writeTransfer(token: string | null) {
  try {
    if (token) localStorage.setItem(TRANSFER_KEY, token);
    else localStorage.removeItem(TRANSFER_KEY);
  } catch {
    /* ignore */
  }
}

const LOCAL_KEY = 'sftp.localPlayer';
const CALENDAR_KEY = 'sftp.localCalendar';
const RUNS_KEY = 'sftp.localRuns';

function loadJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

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
  world4Unlocked: false,
  bankCode: false,
  calendarSkins: [],
  bestW4: 0,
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
  world4: 'world4Unlocked',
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
    if (
      ((level === 'w2' || level === 'xmas') && !p.world2Unlocked) ||
      (level === 'w3' && !p.world3Unlocked) ||
      (level === 'w4' && !p.world4Unlocked)
    )
      throw new BackendError('locked');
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
      else if (this.run.level === 'w4') p.bestW4 = Math.max(p.bestW4, loot);
      this.runs.push({ level: this.run.level, items, loot, at: new Date().toISOString() });
      saveJson(RUNS_KEY, this.runs.slice(-200));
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
      best_w4: p.bestW4,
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

  private runs = loadJson<{ level: string; items: ItemCounts; loot: number; at: string }[]>(RUNS_KEY, []);
  private doors = loadJson<CalendarDoor[]>(CALENDAR_KEY, []);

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

  async calendar() {
    return this.doors.map((d) => ({ ...d }));
  }

  async openDoor(day: number) {
    const p = this.player!;
    const [, month, today] = osloDate().split('-').map(Number);
    if (month !== 12 || day < 1 || day > Math.min(today, 24)) throw new BackendError('closed');
    if (this.doors.some((d) => d.day === day)) return { ...p };
    const cost = day < today ? ADVENT_OLD_DOOR_PRICE : 0;
    if (p.money < cost) throw new BackendError('not_enough_money');
    p.money -= cost;
    this.doors.push({ day, openedAt: new Date().toISOString(), completedAt: null });
    saveJson(CALENDAR_KEY, this.doors);
    this.save();
    return { ...p };
  }

  async completeDoor(day: number) {
    const p = this.player!;
    const door = this.doors.find((d) => d.day === day);
    if (!door) throw new BackendError('closed');
    if (door.completedAt) return { player: { ...p }, done: true };
    const { challenge, reward } = ADVENT[day - 1];
    const done = challenge.streak
      ? !!p.lastStreakDate && p.lastStreakDate >= osloDate(new Date(door.openedAt))
      : this.runs.some((r) => r.at >= door.openedAt && meetsChallenge(challenge, r));
    if (!done) return { player: { ...p }, done: false };
    door.completedAt = new Date().toISOString();
    p.money += reward.money ?? 0;
    p.xmasTokens += reward.tokens ?? 0;
    if (reward.skin && !p.calendarSkins.includes(reward.skin)) p.calendarSkins = [...p.calendarSkins, reward.skin];
    if (reward.bankCode) p.bankCode = true;
    saveJson(CALENDAR_KEY, this.doors);
    this.save();
    return { player: { ...p }, done: true };
  }

  // Email accounts need the server.
  account(): Account {
    return { email: null, siteAdmin: false };
  }
  async sendLoginEmail(): Promise<void> {
    throw new BackendError('offline');
  }
  async verifyLoginCode(): Promise<Player | null> {
    throw new BackendError('offline');
  }
  async signOut() {
    return this.player;
  }
  async requestClaim(): Promise<void> {
    throw new BackendError('offline');
  }
  async myClaims() {
    return [];
  }
  async adminClaims() {
    return [];
  }
  async adminDecide(): Promise<void> {
    throw new BackendError('offline');
  }
  async adminScores() {
    return [];
  }
  async adminAssign(): Promise<void> {
    throw new BackendError('offline');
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
