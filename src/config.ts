// Game balance. Prices, entry fees, spawn counts and timings here MUST match
// the SQL functions in supabase/migrations, which validate every run server-side.

/** easy/hard = World 1 (the President's villa), w2 = World 2 (Markus' house). */
export type Level = 'easy' | 'hard' | 'w2';
export type World = 'w1' | 'w2';
export type ItemType =
  | 'diamond'
  | 'brunost'
  | 'ostehovel'
  | 'fiskekaker'
  | 'brus'
  | 'krone'
  | 'pokemon'
  | 'nintendo'
  | 'playstation'
  | 'gta6'
  | 'mac'
  | 'pc'
  | 'snute'
  | 'bosscard';
export type Ability = 'invisibility' | 'shapeshift' | 'gun';
export type Purchase = Ability | 'world2' | 'double' | 'silas_skin' | 'markus_skin';
export type Skin = 'thief' | 'silas' | 'markus';

export const worldOf = (l: Level): World => (l === 'w2' ? 'w2' : 'w1');

export const ITEMS: Record<World, ItemType[]> = {
  w1: ['diamond', 'brunost', 'ostehovel', 'fiskekaker', 'brus', 'krone', 'pokemon'],
  w2: ['pokemon', 'nintendo', 'playstation', 'gta6', 'mac', 'pc', 'snute', 'bosscard'],
};

export const PRICES: Record<Level, Partial<Record<ItemType, number>>> = {
  easy: {
    diamond: 1_000,
    brunost: 5_000,
    ostehovel: 10_000,
    fiskekaker: 20_000,
    brus: 50_000,
    krone: 100_000,
    pokemon: 1_000_000,
  },
  hard: {
    diamond: 10_000,
    brunost: 20_000,
    ostehovel: 50_000,
    fiskekaker: 100_000,
    brus: 1_000_000,
    krone: 5_000_000,
    pokemon: 10_000_000,
  },
  w2: {
    pokemon: 10_000_000,
    nintendo: 20_000_000,
    playstation: 50_000_000,
    gta6: 100_000_000,
    mac: 200_000_000,
    pc: 500_000_000,
    snute: 1_000_000_000,
    bosscard: 5_000_000_000,
  },
};

export const price = (l: Level, t: ItemType) => PRICES[l][t] ?? 0;

/** Max of each valuable per run. Snute only spawns when the server says so; the boss card drops from Markus. */
export const SPAWN_COUNTS: Record<World, Partial<Record<ItemType, number>>> = {
  w1: { diamond: 30, brunost: 16, ostehovel: 10, fiskekaker: 8, brus: 5, krone: 3, pokemon: 2 },
  w2: { pokemon: 8, nintendo: 8, playstation: 6, gta6: 5, mac: 4, pc: 3, snute: 1, bosscard: 1 },
};

export const ENTRY_FEE: Record<Level, number> = { easy: 0, hard: 100_000, w2: 0 };

export const SHOP_PRICES: Record<Purchase, number> = {
  invisibility: 1_000_000,
  shapeshift: 1_000_000,
  world2: 1_000_000_000,
  gun: 1_000_000_000,
  double: 1_000_000_000,
  silas_skin: 5_000_000_000,
  markus_skin: 10_000_000_000,
};

export const ABILITY_DURATION = 5; // seconds (invisibility, shapeshift, gun stun)
export const ABILITY_COOLDOWN = 10; // seconds, counted after the effect ends

export const RUN_SECONDS = 180;
export const STEAL_SECONDS = 1;
export const GUARD_COUNT = 20;
export const SNUTE_CHANCE = 0.1;

export const BOSS_HP = 200;
export const PLAYER_HP = 100;
export const GUN_DAMAGE = 10;
export const GUN_COOLDOWN = 0.35;

export const TILE = 32;

export interface GuardStats {
  patrolSpeed: number;
  chaseSpeed: number;
  viewRange: number; // tiles
  viewAngle: number; // degrees, full cone
  giveUp: number; // seconds of searching before returning to patrol
  alertRadius: number; // tiles; 0 = does not alert others
}

export const GUARD_STATS: Record<Level, GuardStats> = {
  easy: { patrolSpeed: 45, chaseSpeed: 95, viewRange: 4, viewAngle: 70, giveUp: 2, alertRadius: 6 },
  hard: { patrolSpeed: 70, chaseSpeed: 128, viewRange: 7, viewAngle: 100, giveUp: 6, alertRadius: 14 },
  w2: { patrolSpeed: 75, chaseSpeed: 134, viewRange: 7.5, viewAngle: 105, giveUp: 7, alertRadius: 14 },
};

/** Texture of the guards on each level (also what Shapeshifting turns you into). */
export const GUARD_SPRITE: Record<Level, string> = { easy: 'snute', hard: 'silas', w2: 'markus' };

export const SKIN_SPRITE: Record<Skin, string> = { thief: 'thief', silas: 'silas_white', markus: 'markus' };

export const PLAYER_SPEED = 140;
