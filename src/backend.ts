import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  ENTRY_FEE,
  ITEMS,
  SHOP_PRICES,
  SNUTE_CHANCE,
  SPAWN_COUNTS,
  price,
  worldOf,
  type ItemType,
  type Level,
  type Purchase,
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
  bestEasy: number;
  bestHard: number;
  bestW2: number;
}

export type BoardKind = 'money' | 'best_easy' | 'best_hard' | 'best_w2';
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
}

export class BackendError extends Error {
  constructor(
    public code: 'nickname_taken' | 'nickname_invalid' | 'not_enough_money' | 'locked' | 'other',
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
  })[item];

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
  best_easy: number;
  best_hard: number;
  best_w2?: number;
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
  bestEasy: Number(r.best_easy),
  bestHard: Number(r.best_hard),
  bestW2: Number(r.best_w2 ?? 0),
});

function toError(err: { message?: string } | null): BackendError {
  const msg = err?.message ?? '';
  for (const code of ['nickname_taken', 'nickname_invalid', 'not_enough_money', 'locked'] as const)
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
    const { data, error } = await this.sb
      .from('players')
      .select(`id, nickname, ${kind}`)
      .gt(kind, 0)
      .order(kind, { ascending: false })
      .limit(50);
    if (error) throw toError(error);
    return (data as unknown as Record<string, string | number>[]).map((r) => ({
      nickname: String(r.nickname),
      value: Number(r[kind]),
      me: r.id === this.uid,
    }));
  }
}

// ---------------------------------------------------------------- Offline fallback

const LOCAL_KEY = 'sftp.localPlayer';

const NEW_PLAYER: Omit<Player, 'nickname'> = {
  money: 0,
  hasInvisibility: false,
  hasShapeshift: false,
  hasGun: false,
  hasDouble: false,
  world2Unlocked: false,
  hasSilasSkin: false,
  hasMarkusSkin: false,
  bestEasy: 0,
  bestHard: 0,
  bestW2: 0,
};

const PURCHASE_FIELD: Record<Purchase, keyof Player> = {
  invisibility: 'hasInvisibility',
  shapeshift: 'hasShapeshift',
  gun: 'hasGun',
  double: 'hasDouble',
  world2: 'world2Unlocked',
  silas_skin: 'hasSilasSkin',
  markus_skin: 'hasMarkusSkin',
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
    if (level === 'w2' && !p.world2Unlocked) throw new BackendError('locked');
    if (p.money < ENTRY_FEE[level]) throw new BackendError('not_enough_money');
    p.money -= ENTRY_FEE[level];
    this.save();
    this.run = { id: String(Date.now()), level };
    return { runId: this.run.id, player: { ...p }, snute: level === 'w2' && Math.random() < SNUTE_CHANCE };
  }

  async finishRun(runId: string, escaped: boolean, items: ItemCounts) {
    const p = this.player!;
    if (this.run?.id === runId && escaped) {
      const loot = lootValue(this.run.level, items, p.hasDouble);
      p.money += loot;
      if (this.run.level === 'easy') p.bestEasy = Math.max(p.bestEasy, loot);
      else if (this.run.level === 'hard') p.bestHard = Math.max(p.bestHard, loot);
      else p.bestW2 = Math.max(p.bestW2, loot);
    }
    this.run = null;
    this.save();
    return { ...p };
  }

  async buy(item: Purchase) {
    const p = this.player!;
    if (owns(p, item)) return { ...p };
    if (item !== 'world2' && item !== 'invisibility' && item !== 'shapeshift' && !p.world2Unlocked) throw new BackendError('locked');
    if (p.money < SHOP_PRICES[item]) throw new BackendError('not_enough_money');
    p.money -= SHOP_PRICES[item];
    (p[PURCHASE_FIELD[item]] as boolean) = true;
    this.save();
    return { ...p };
  }

  async leaderboard(kind: BoardKind) {
    const p = this.player;
    if (!p) return [];
    const value = { money: p.money, best_easy: p.bestEasy, best_hard: p.bestHard, best_w2: p.bestW2 }[kind];
    return value > 0 ? [{ nickname: p.nickname, value, me: true }] : [];
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const backend: Backend = url && key ? new SupabaseBackend(url, key) : new LocalBackend();
