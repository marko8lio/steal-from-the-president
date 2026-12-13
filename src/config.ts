// Game balance. Prices, entry fees, spawn counts and timings here MUST match
// the SQL functions in supabase/migrations, which validate every run server-side.

/**
 * easy/hard = World 1 (the President's villa), w2 = World 2 (Markus' house),
 * w3 = World 3 (Silas' house + the secret village), xmas = the Christmas mode at the North Pole.
 */
export type Level = 'easy' | 'hard' | 'w2' | 'w3' | 'xmas' | 'w4';
export type World = 'w1' | 'w2' | 'w3' | 'xmas' | 'w4';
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
  | 'bosscard'
  | 'backpack'
  | 'ipad'
  | 'phone'
  | 'sushi'
  | 'gomu'
  | 'strawhat'
  | 'vivaanchest'
  | 'cash'
  | 'watch'
  | 'goldbar'
  | 'trophy'
  | 'candycane'
  | 'gingerbread'
  | 'gift'
  | 'goldgift'
  | 'token'
  | 'safe'
  | 'crown';
/** 'memory' comes with the Elf skin (won in the Christmas lottery), not from the shop. */
export type Ability = 'invisibility' | 'shapeshift' | 'gun' | 'flamethrower' | 'energy' | 'memory';
export type Purchase = Exclude<Ability, 'memory'> | 'world2' | 'double' | 'silas_skin' | 'markus_skin' | 'world3' | 'vivaan_skin' | 'world4';
export type XmasSkin = 'snowman' | 'present' | 'santa' | 'elf';
/** Skins won from the Christmas calendar. */
export type CalendarSkin = 'reindeer' | 'gingerbread' | 'nutcracker' | 'goldthief';
export type Skin = 'thief' | 'silas' | 'markus' | 'vivaan' | XmasSkin | CalendarSkin;

export const worldOf = (l: Level): World => (l === 'easy' || l === 'hard' ? 'w1' : l);

export const ITEMS: Record<World, ItemType[]> = {
  w1: ['diamond', 'brunost', 'ostehovel', 'fiskekaker', 'brus', 'krone', 'pokemon'],
  w2: ['pokemon', 'nintendo', 'playstation', 'gta6', 'mac', 'pc', 'snute', 'bosscard'],
  w3: ['cash', 'pc', 'backpack', 'watch', 'ipad', 'goldbar', 'phone', 'snute', 'sushi', 'gomu', 'strawhat', 'vivaanchest', 'trophy'],
  xmas: ['candycane', 'gingerbread', 'gift', 'goldgift', 'token'],
  w4: ['cash', 'watch', 'goldbar', 'diamond', 'safe', 'crown'],
};

/** Items that are not lying around at the start: the rare Snute and boss drops. */
export const SPECIAL_ITEMS: ItemType[] = ['snute', 'bosscard', 'vivaanchest', 'trophy'];

/** The crown lies in the bank's secret room, behind a code from the Christmas calendar. */
export const BANK_CODE = '1224';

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
  w3: {
    cash: 1_000_000_000,
    pc: 5_000_000_000,
    backpack: 10_000_000_000,
    watch: 10_000_000_000,
    ipad: 20_000_000_000,
    goldbar: 50_000_000_000,
    phone: 100_000_000_000,
    snute: 100_000_000_000,
    sushi: 200_000_000_000,
    gomu: 500_000_000_000,
    strawhat: 1_000_000_000_000,
    vivaanchest: 1_000_000_000_000,
    trophy: 100_000_000_000_000,
  },
  // Christmas tokens are worth no money: they go to the lottery instead.
  xmas: {
    candycane: 10_000_000,
    gingerbread: 50_000_000,
    gift: 200_000_000,
    goldgift: 1_000_000_000,
    token: 0,
  },
  w4: {
    cash: 2_000_000_000_000,
    watch: 3_000_000_000_000,
    goldbar: 5_000_000_000_000,
    diamond: 10_000_000_000_000,
    safe: 50_000_000_000_000,
    crown: 100_000_000_000_000,
  },
};

export const price = (l: Level, t: ItemType) => PRICES[l][t] ?? 0;

/** Max of each valuable per run. Snute only spawns when the server says so; boss drops appear once per fight. */
export const SPAWN_COUNTS: Record<World, Partial<Record<ItemType, number>>> = {
  w1: { diamond: 30, brunost: 16, ostehovel: 10, fiskekaker: 8, brus: 5, krone: 3, pokemon: 2 },
  w2: { pokemon: 8, nintendo: 8, playstation: 6, gta6: 5, mac: 4, pc: 3, snute: 1, bosscard: 1 },
  w3: {
    cash: 6, pc: 8, backpack: 7, watch: 3, ipad: 6, goldbar: 2, phone: 4, snute: 1,
    sushi: 3, gomu: 2, strawhat: 1, vivaanchest: 1, trophy: 1,
  },
  xmas: { candycane: 12, gingerbread: 8, gift: 5, goldgift: 2, token: 3 },
  w4: { cash: 10, watch: 5, goldbar: 6, diamond: 4, safe: 1, crown: 1 },
};

/** Valuables found only inside the village cabins. */
export const VILLAGE_ITEMS: ItemType[] = ['cash', 'watch', 'goldbar'];

export const ENTRY_FEE: Record<Level, number> = { easy: 0, hard: 100_000, w2: 0, w3: 0, xmas: 0, w4: 0 };

/** Christmas lottery: one token per spin, no refund for duplicates. Chances in percent. */
export const XMAS_SKINS: XmasSkin[] = ['snowman', 'present', 'santa', 'elf'];
export const LOTTERY_ODDS: Record<XmasSkin, number> = { snowman: 50, present: 35, santa: 14.5, elf: 0.5 };

/**
 * Christmas calendar: every door has a challenge and a prize. Today's door is free, an older door
 * costs 1b to open. A run challenge must be done after the door was opened.
 * Must match advent_spec / advent_reward in supabase/migrations/005_accounts_bank_calendar.sql.
 */
export interface AdventChallenge {
  /** Escape from this level… */
  level?: Level;
  /** …carrying at least these. */
  items?: Partial<Record<ItemType, number>>;
  /** …with at least this much loot (after Double money). */
  minLoot?: number;
  /** Claim the daily streak instead. */
  streak?: boolean;
}
export interface AdventReward {
  money?: number;
  tokens?: number;
  skin?: CalendarSkin;
  bankCode?: boolean;
}
export const ADVENT_OLD_DOOR_PRICE = 1_000_000_000;
export const ADVENT: { challenge: AdventChallenge; reward: AdventReward }[] = [
  { challenge: { level: 'easy', items: { diamond: 1 } }, reward: { money: 100_000_000 } },
  { challenge: { level: 'easy', items: { brunost: 3 } }, reward: { tokens: 2 } },
  { challenge: { level: 'hard' }, reward: { money: 500_000_000 } },
  { challenge: { streak: true }, reward: { tokens: 1 } },
  { challenge: { level: 'easy', items: { pokemon: 2 } }, reward: { skin: 'reindeer' } },
  { challenge: { level: 'w2' }, reward: { money: 1_000_000_000 } },
  { challenge: { level: 'xmas', items: { gift: 1 } }, reward: { tokens: 3 } },
  { challenge: { level: 'xmas', items: { token: 3 } }, reward: { money: 5_000_000_000 } },
  { challenge: { level: 'xmas', items: { candycane: 10 } }, reward: { skin: 'gingerbread' } },
  { challenge: { level: 'hard', minLoot: 10_000_000 }, reward: { tokens: 3 } },
  { challenge: { level: 'w2', items: { playstation: 1 } }, reward: { money: 10_000_000_000 } },
  { challenge: { level: 'w2', items: { bosscard: 1 } }, reward: { skin: 'nutcracker' } },
  { challenge: { level: 'xmas', items: { goldgift: 1 } }, reward: { tokens: 5 } },
  { challenge: { level: 'w3' }, reward: { money: 50_000_000_000 } },
  { challenge: { level: 'w3', items: { strawhat: 1 } }, reward: { tokens: 10 } },
  { challenge: { level: 'xmas', items: { candycane: 5, gingerbread: 5 } }, reward: { money: 20_000_000_000 } },
  { challenge: { level: 'w4' }, reward: { money: 1_000_000_000_000 } },
  { challenge: { level: 'w4', items: { goldbar: 3 } }, reward: { bankCode: true } },
  { challenge: { level: 'w3', items: { sushi: 1 } }, reward: { tokens: 10 } },
  { challenge: { level: 'w4', minLoot: 20_000_000_000_000 }, reward: { money: 5_000_000_000_000 } },
  { challenge: { level: 'w4', items: { crown: 1 } }, reward: { tokens: 50 } },
  { challenge: { streak: true }, reward: { tokens: 15 } },
  { challenge: { level: 'w3', items: { vivaanchest: 1 } }, reward: { money: 10_000_000_000_000 } },
  { challenge: { level: 'xmas', minLoot: 1_000_000_000 }, reward: { skin: 'goldthief', tokens: 25 } },
];

/** Daily streak: day n pays n × 10m, at most 1b. */
export const STREAK_STEP = 10_000_000;
export const STREAK_MAX = 1_000_000_000;
export const streakReward = (day: number) => Math.min(day * STREAK_STEP, STREAK_MAX);

export const SHOP_PRICES: Record<Purchase, number> = {
  invisibility: 1_000_000,
  shapeshift: 1_000_000,
  world2: 1_000_000_000,
  gun: 1_000_000_000,
  double: 1_000_000_000,
  silas_skin: 5_000_000_000,
  markus_skin: 10_000_000_000,
  world3: 1_000_000_000_000,
  world4: 10_000_000_000_000,
  flamethrower: 2_000_000_000_000,
  energy: 5_000_000_000_000,
  vivaan_skin: 20_000_000_000_000,
};

export const ABILITY_DURATION = 5; // seconds (invisibility, shapeshift, gun/flamethrower stun)
export const ENERGY_DURATION = 10;
export const ENERGY_SPEED = 1.8;
export const ABILITY_COOLDOWN = 10; // seconds, counted after the effect ends
export const MEMORY_DURATION = 10;
export const abilityDuration = (a: Ability) => (a === 'energy' ? ENERGY_DURATION : a === 'memory' ? MEMORY_DURATION : ABILITY_DURATION);

export const RUN_SECONDS = 180;
export const STEAL_SECONDS = 1;
export const GUARD_COUNT = 20;
export const SNUTE_CHANCE = 0.1;

export const PLAYER_HP = 100;
export const GUN_DAMAGE = 10;
export const GUN_COOLDOWN = 0.35;
export const FLAME_DAMAGE = 50;
export const FLAME_COOLDOWN = 0.6;

export type BossKind = 'markus' | 'vivaan' | 'snute';

export interface BossStats {
  name: string;
  hp: number;
  speed: number;
  contactDamage: number;
  /** Seconds between thrown projectiles; 0 = does not throw. */
  throwEvery: number;
  throwDamage: number;
  projectiles: string[];
  texture: string;
  scale: number;
  drop: ItemType;
}

export const BOSSES: Record<BossKind, BossStats> = {
  markus: {
    name: 'Markus', hp: 200, speed: 88, contactDamage: 20, throwEvery: 1.3, throwDamage: 12,
    projectiles: ['proj_gengar', 'proj_mimikyu'], texture: 'markus', scale: 1.7, drop: 'bosscard',
  },
  vivaan: {
    name: 'Vivaan', hp: 500, speed: 96, contactDamage: 22, throwEvery: 1.0, throwDamage: 14,
    projectiles: ['proj_sushi'], texture: 'vivaan', scale: 1.8, drop: 'vivaanchest',
  },
  snute: {
    name: 'Snute', hp: 500, speed: 118, contactDamage: 25, throwEvery: 0, throwDamage: 0,
    projectiles: [], texture: 'snute_angry', scale: 2.4, drop: 'trophy',
  },
};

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
  w3: { patrolSpeed: 80, chaseSpeed: 138, viewRange: 8, viewAngle: 110, giveUp: 8, alertRadius: 15 },
  xmas: { patrolSpeed: 70, chaseSpeed: 128, viewRange: 7, viewAngle: 100, giveUp: 6, alertRadius: 12 },
  w4: { patrolSpeed: 82, chaseSpeed: 139, viewRange: 8.5, viewAngle: 110, giveUp: 9, alertRadius: 16 },
};

/** Texture of the guards on each level (also what Shapeshifting turns you into). */
export const GUARD_SPRITE: Record<Level, string> = { easy: 'snute', hard: 'silas', w2: 'markus', w3: 'vivaan', xmas: 'elf_guard', w4: 'bankguard' };

export const SKIN_SPRITE: Record<Skin, string> = {
  thief: 'thief',
  silas: 'silas_white',
  markus: 'markus',
  vivaan: 'vivaan',
  snowman: 'skin_snowman',
  present: 'skin_present',
  santa: 'skin_santa',
  elf: 'skin_elf',
  reindeer: 'skin_reindeer',
  gingerbread: 'skin_gingerbread',
  nutcracker: 'skin_nutcracker',
  goldthief: 'skin_goldthief',
};

export const PLAYER_SPEED = 140;
