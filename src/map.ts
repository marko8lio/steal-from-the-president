import { seeded, randInt, type Rng } from './rng';
import type { World } from './config';

// Both worlds share the same map size so the pathfinding buffers can be reused.
export const W = 72;
export const H = 52;

/** Tile indices into the generated 'tiles' tileset (see art.ts). */
export enum T {
  Grass = 0,
  Grass2 = 1,
  Wall = 2,
  Wood = 3,
  Carpet = 4,
  Kitchen = 5,
  Bath = 6,
  Vault = 7,
  Deck = 8,
  Water = 9,
  Path = 10,
  Door = 11,
  VaultDoor = 12,
  Hedge = 13,
  Parquet = 14,
  ModernWall = 15,
  Laminate = 16,
  WhiteTile = 17,
  GreyCarpet = 18,
  GamingFloor = 19,
  Concrete = 20,
  ModernDoor = 21,
}
export const TILE_COUNT = 22;

export type RoomId =
  | 'bedroom'
  | 'kitchen'
  | 'pool'
  | 'living'
  | 'outsidePool'
  | 'bathroom1'
  | 'bathroom2'
  | 'outside'
  | 'hallway'
  | 'vault'
  | 'bathroom'
  | 'tvroom'
  | 'gaming';

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface RoomDef extends Rect {
  id: RoomId;
  floor: T;
}

export type FurnitureKind =
  | 'bed'
  | 'wardrobe'
  | 'chest'
  | 'shelf'
  | 'tub'
  | 'toilet'
  | 'fireplace'
  | 'sofa'
  | 'table'
  | 'counter'
  | 'barrel'
  | 'plant'
  | 'armor'
  | 'tree'
  | 'lounger'
  | 'cart'
  | 'statue'
  | 'modernbed'
  | 'closet'
  | 'beanbag'
  | 'pcdesk'
  | 'gamingchair'
  | 'arcade'
  | 'tv'
  | 'couch'
  | 'coffeetable'
  | 'kcounter'
  | 'fridge'
  | 'diningtable'
  | 'aquarium'
  | 'trampoline'
  | 'car';

export interface Furniture {
  kind: FurnitureKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, x, y, w, h });

interface MapDef {
  seed: number;
  wall: T;
  rooms: RoomDef[];
  doors: [number, number, T][];
  furniture: Furniture[];
  /** Area that counts as indoors for door tiles (doors there belong to the hallway). */
  house: Rect;
  exitZone: Rect;
  playerStart: { x: number; y: number };
  /** Top-left tile of the bed the sleeper (President / Markus) lies in. */
  sleeperBed: { x: number; y: number };
  /** Room the sleeper is in, and the door tiles that lock during the boss fight. */
  sleeperRoom: RoomId;
  bossDoors: [number, number][];
  /** Extra outdoor areas with their own room name. */
  outdoorRooms: (Rect & { id: RoomId })[];
  /** No trees in these areas. */
  treeFree: Rect[];
  decorate: (tiles: T[][]) => void;
}

// ---------------------------------------------------------------- World 1: the President's villa

const fill = (tiles: T[][], r: Rect, t: T) => {
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) tiles[y][x] = t;
};

const VILLA_EXIT = { x0: 27, y0: 44, x1: 33, y1: 49 };

const VILLA: MapDef = {
  seed: 1814,
  wall: T.Wall,
  rooms: [
    { id: 'bedroom', x0: 8, y0: 6, x1: 22, y1: 20, floor: T.Carpet },
    { id: 'bathroom1', x0: 22, y0: 6, x1: 30, y1: 20, floor: T.Bath },
    { id: 'living', x0: 30, y0: 6, x1: 46, y1: 20, floor: T.Parquet },
    { id: 'kitchen', x0: 46, y0: 6, x1: 55, y1: 20, floor: T.Kitchen },
    { id: 'hallway', x0: 8, y0: 20, x1: 55, y1: 24, floor: T.Wood },
    { id: 'hallway', x0: 26, y0: 24, x1: 34, y1: 38, floor: T.Wood },
    { id: 'bathroom2', x0: 8, y0: 24, x1: 17, y1: 38, floor: T.Bath },
    { id: 'vault', x0: 17, y0: 24, x1: 26, y1: 38, floor: T.Vault },
    { id: 'pool', x0: 34, y0: 24, x1: 55, y1: 38, floor: T.Deck },
  ],
  doors: [
    [14, 20, T.Door], [15, 20, T.Door], // bedroom - hall
    [26, 20, T.Door], // bathroom 1 - hall
    [37, 20, T.Door], [38, 20, T.Door], // living - hall
    [50, 20, T.Door], [51, 20, T.Door], // kitchen - hall
    [46, 12, T.Door], [46, 13, T.Door], // living - kitchen
    [22, 10, T.Door], // bedroom - bathroom 1
    [12, 24, T.Door], // bathroom 2 - hall
    [21, 24, T.VaultDoor], [22, 24, T.VaultDoor], // vault - hall
    [27, 24, T.Wood], [28, 24, T.Wood], [29, 24, T.Wood], [30, 24, T.Wood], [31, 24, T.Wood], [32, 24, T.Wood], [33, 24, T.Wood],
    [29, 38, T.Door], [30, 38, T.Door], [31, 38, T.Door], // front door
    [34, 30, T.Door], [34, 31, T.Door], // foyer - pool
    [55, 30, T.Door], [55, 31, T.Door], // pool - outside
    [55, 14, T.Door], // kitchen back door
  ],
  furniture: [
    // bedroom
    f('bed', 10, 8, 2, 3), f('chest', 12, 8), f('wardrobe', 18, 7, 3, 1), f('shelf', 9, 17, 1, 2), f('plant', 21, 19),
    // bathroom 1
    f('tub', 23, 7, 3, 2), f('toilet', 29, 7), f('plant', 29, 18),
    // living room
    f('shelf', 31, 7, 2, 1), f('fireplace', 37, 7, 3, 1), f('shelf', 44, 7, 2, 1), f('sofa', 35, 11, 5, 1),
    f('table', 36, 13, 3, 2), f('plant', 31, 19), f('plant', 45, 19),
    // kitchen
    f('counter', 47, 7, 8, 1), f('counter', 54, 9, 1, 3), f('table', 49, 13, 3, 2), f('barrel', 54, 18), f('barrel', 53, 19),
    // hallway
    f('armor', 19, 21), f('armor', 24, 21), f('armor', 44, 21), f('plant', 9, 21), f('plant', 54, 23), f('plant', 27, 37), f('plant', 33, 37),
    // bathroom 2
    f('tub', 9, 35, 3, 2), f('toilet', 16, 25),
    // vault
    f('chest', 18, 37), f('chest', 25, 37), f('statue', 18, 30), f('statue', 25, 30),
    // pool room
    f('plant', 35, 25), f('plant', 54, 25), f('lounger', 36, 36, 1, 2), f('lounger', 53, 36, 1, 2),
    // outdoor pool
    f('lounger', 59, 9, 1, 2), f('lounger', 61, 9, 1, 2), f('lounger', 63, 9, 1, 2), f('table', 62, 32, 2, 2),
    // outside
    f('cart', 34, 46, 3, 2), f('statue', 26, 42), f('statue', 34, 42),
  ],
  house: { x0: 8, y0: 6, x1: 55, y1: 38 },
  exitZone: VILLA_EXIT,
  playerStart: { x: 30, y: 47 },
  sleeperBed: { x: 10, y: 8 },
  sleeperRoom: 'bedroom',
  bossDoors: [],
  outdoorRooms: [{ id: 'outsidePool', x0: 58, y0: 8, x1: 69, y1: 34 }],
  treeFree: [
    { x0: 24, y0: 39, x1: 38, y1: 50 },
    { x0: 54, y0: 12, x1: 59, y1: 33 },
  ],
  decorate: (tiles) => {
    const deck = { x0: 58, y0: 8, x1: 69, y1: 34 };
    fill(tiles, deck, T.Deck);
    fill(tiles, { x0: 60, y0: 12, x1: 67, y1: 30 }, T.Water);
    fill(tiles, { x0: 38, y0: 27, x1: 51, y1: 35 }, T.Water);
    fill(tiles, { x0: 29, y0: 39, x1: 31, y1: 49 }, T.Path);
    fill(tiles, VILLA_EXIT, T.Path);
    fill(tiles, { x0: 56, y0: 30, x1: 57, y1: 31 }, T.Path);
    fill(tiles, { x0: 56, y0: 14, x1: 57, y1: 14 }, T.Path);
  },
};

// ---------------------------------------------------------------- World 2: Markus' house

const HOUSE_EXIT = { x0: 27, y0: 44, x1: 33, y1: 49 };

const HOUSE: MapDef = {
  seed: 2026,
  wall: T.ModernWall,
  rooms: [
    { id: 'bedroom', x0: 6, y0: 4, x1: 22, y1: 18, floor: T.GreyCarpet },
    { id: 'bathroom', x0: 22, y0: 4, x1: 32, y1: 18, floor: T.WhiteTile },
    { id: 'gaming', x0: 32, y0: 4, x1: 50, y1: 18, floor: T.GamingFloor },
    { id: 'tvroom', x0: 50, y0: 4, x1: 65, y1: 18, floor: T.GreyCarpet },
    { id: 'hallway', x0: 6, y0: 18, x1: 65, y1: 23, floor: T.Laminate },
    { id: 'hallway', x0: 26, y0: 23, x1: 34, y1: 40, floor: T.Laminate },
    { id: 'kitchen', x0: 6, y0: 23, x1: 26, y1: 40, floor: T.WhiteTile },
    { id: 'living', x0: 34, y0: 23, x1: 65, y1: 40, floor: T.Laminate },
  ],
  doors: [
    [14, 18, T.ModernDoor], [15, 18, T.ModernDoor], // bedroom (Markus) - hall
    [27, 18, T.ModernDoor], // bathroom - hall
    [40, 18, T.ModernDoor], [41, 18, T.ModernDoor], // gaming room - hall
    [57, 18, T.ModernDoor], [58, 18, T.ModernDoor], // tv room - hall
    [16, 23, T.ModernDoor], [17, 23, T.ModernDoor], // kitchen - hall
    [27, 23, T.Laminate], [28, 23, T.Laminate], [29, 23, T.Laminate], [30, 23, T.Laminate], [31, 23, T.Laminate], [32, 23, T.Laminate], [33, 23, T.Laminate],
    [29, 40, T.ModernDoor], [30, 40, T.ModernDoor], [31, 40, T.ModernDoor], // front door
    [34, 30, T.ModernDoor], [34, 31, T.ModernDoor], // foyer - living room
    [45, 23, T.ModernDoor], [46, 23, T.ModernDoor], // living room - hall
    [6, 32, T.ModernDoor], // kitchen back door
    [65, 32, T.ModernDoor], // living room patio door
  ],
  furniture: [
    // Markus' bedroom
    f('modernbed', 9, 6, 2, 3), f('closet', 17, 5, 3, 1), f('beanbag', 19, 15), f('plant', 21, 17), f('pcdesk', 7, 12, 1, 3),
    // bathroom
    f('tub', 23, 5, 3, 2), f('toilet', 31, 5), f('kcounter', 28, 5, 2, 1), f('plant', 31, 17),
    // gaming room
    f('pcdesk', 34, 5, 4, 1), f('gamingchair', 35, 6), f('pcdesk', 42, 5, 4, 1), f('gamingchair', 43, 6),
    f('arcade', 49, 5), f('beanbag', 34, 15), f('beanbag', 47, 15),
    // tv room
    f('tv', 55, 5, 4, 1), f('couch', 54, 10, 6, 1), f('coffeetable', 55, 12, 4, 1), f('beanbag', 52, 15), f('plant', 64, 5),
    // hallway
    f('plant', 7, 19), f('plant', 64, 22), f('shelf', 20, 19, 2, 1), f('shelf', 50, 19, 2, 1), f('plant', 27, 38), f('plant', 33, 38),
    // kitchen
    f('kcounter', 7, 24, 9, 1), f('fridge', 19, 24, 2, 1), f('kcounter', 11, 30, 6, 2), f('diningtable', 12, 35, 4, 2), f('plant', 25, 39),
    // living room
    f('shelf', 35, 24, 3, 1), f('aquarium', 55, 24, 4, 1), f('coffeetable', 41, 30, 4, 2), f('couch', 40, 33, 6, 1),
    f('diningtable', 54, 31, 4, 2), f('beanbag', 60, 36), f('plant', 64, 24), f('plant', 35, 39), f('plant', 64, 39),
    // garden
    f('car', 34, 46, 3, 2), f('trampoline', 60, 44, 3, 3),
  ],
  house: { x0: 6, y0: 4, x1: 65, y1: 40 },
  exitZone: HOUSE_EXIT,
  playerStart: { x: 30, y: 47 },
  sleeperBed: { x: 9, y: 6 },
  sleeperRoom: 'bedroom',
  bossDoors: [
    [14, 18],
    [15, 18],
  ],
  outdoorRooms: [],
  treeFree: [
    { x0: 24, y0: 41, x1: 38, y1: 50 },
    { x0: 1, y0: 30, x1: 6, y1: 34 },
    { x0: 65, y0: 30, x1: 70, y1: 34 },
    { x0: 58, y0: 42, x1: 64, y1: 48 },
  ],
  decorate: (tiles) => {
    fill(tiles, { x0: 29, y0: 41, x1: 31, y1: 49 }, T.Concrete);
    fill(tiles, HOUSE_EXIT, T.Concrete);
  },
};

// ---------------------------------------------------------------- builder

export interface GameMap {
  world: World;
  tiles: T[][];
  blocked: Uint8Array; // 1 = not walkable
  sightBlocked: Uint8Array; // 1 = blocks line of sight
  furniture: Furniture[];
  roomAt: (tx: number, ty: number) => RoomId;
  /** Free floor tiles per room, for spawning items and guards. */
  freeTiles: Partial<Record<RoomId, { x: number; y: number }[]>>;
  walkable: (tx: number, ty: number) => boolean;
  exitZone: Rect;
  playerStart: { x: number; y: number };
  sleeperBed: { x: number; y: number };
  sleeperRoom: RoomId;
  bossDoors: [number, number][];
}

const inRect = (x: number, y: number, r: Rect) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

function build(world: World, def: MapDef): GameMap {
  const rng: Rng = seeded(def.seed);
  const tiles: T[][] = [];
  for (let y = 0; y < H; y++) {
    const row: T[] = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? T.Hedge : rng() < 0.08 ? T.Grass2 : T.Grass);
    }
    tiles.push(row);
  }

  // Walls first, then floors, so shared walls between rooms stay intact.
  for (const r of def.rooms)
    for (let y = r.y0; y <= r.y1; y++)
      for (let x = r.x0; x <= r.x1; x++)
        if (x === r.x0 || x === r.x1 || y === r.y0 || y === r.y1) tiles[y][x] = def.wall;
  for (const r of def.rooms) fill(tiles, { x0: r.x0 + 1, y0: r.y0 + 1, x1: r.x1 - 1, y1: r.y1 - 1 }, r.floor);
  for (const [x, y, t] of def.doors) tiles[y][x] = t;
  def.decorate(tiles);

  const furniture = [...def.furniture];
  const blocked = new Uint8Array(W * H);
  const sightBlocked = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = tiles[y][x];
      const wall = t === T.Wall || t === T.ModernWall || t === T.Hedge;
      if (wall || t === T.Water) blocked[y * W + x] = 1;
      if (wall) sightBlocked[y * W + x] = 1;
    }
  const markFurniture = (fu: Furniture) => {
    for (let y = fu.y; y < fu.y + fu.h; y++) for (let x = fu.x; x < fu.x + fu.w; x++) blocked[y * W + x] = 1;
  };
  furniture.forEach(markFurniture);

  const isGrass = (x: number, y: number) => tiles[y]?.[x] === T.Grass || tiles[y]?.[x] === T.Grass2;
  // Scatter trees on the lawn, keeping a margin around buildings, paths and the getaway spot.
  for (let i = 0; i < 400 && furniture.filter((fu) => fu.kind === 'tree').length < 55; i++) {
    const x = randInt(rng, 1, W - 2);
    const y = randInt(rng, 1, H - 2);
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++)
      for (let dx = -1; dx <= 1 && ok; dx++) if (!isGrass(x + dx, y + dy) || blocked[(y + dy) * W + x + dx]) ok = false;
    if (def.treeFree.some((r) => inRect(x, y, r))) ok = false;
    if (!ok) continue;
    const tree = f('tree', x, y);
    furniture.push(tree);
    markFurniture(tree);
  }

  const isDoorish = (t: T) => t === T.Door || t === T.VaultDoor || t === T.ModernDoor || t === T.Wood || t === T.Laminate;
  const roomAt = (tx: number, ty: number): RoomId => {
    for (const r of def.rooms) if (tx > r.x0 && tx < r.x1 && ty > r.y0 && ty < r.y1) return r.id;
    const t = tiles[ty]?.[tx];
    if (t !== undefined && isDoorish(t) && inRect(tx, ty, def.house)) return t === T.VaultDoor ? 'vault' : 'hallway';
    for (const r of def.outdoorRooms) if (inRect(tx, ty, r)) return r.id;
    return 'outside';
  };

  const ex = def.exitZone;
  const freeTiles: GameMap['freeTiles'] = {};
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const t = tiles[y][x];
      if (blocked[y * W + x] || t === T.Door || t === T.VaultDoor || t === T.ModernDoor) continue;
      if (inRect(x, y, { x0: ex.x0 - 1, y0: ex.y0 - 1, x1: ex.x1 + 4, y1: ex.y1 + 1 })) continue;
      (freeTiles[roomAt(x, y)] ??= []).push({ x, y });
    }

  const walkable = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < W && ty < H && !blocked[ty * W + tx];

  return {
    world,
    tiles,
    blocked,
    sightBlocked,
    furniture,
    roomAt,
    freeTiles,
    walkable,
    exitZone: def.exitZone,
    playerStart: def.playerStart,
    sleeperBed: def.sleeperBed,
    sleeperRoom: def.sleeperRoom,
    bossDoors: def.bossDoors,
  };
}

export const buildVilla = () => build('w1', VILLA);
export const buildHouse = () => build('w2', HOUSE);
