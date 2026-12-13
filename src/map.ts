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
  Snow = 22,
  Hay = 23,
  LogWall = 24,
  Ice = 25,
  Marble = 26,
}
export const TILE_COUNT = 27;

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
  | 'gaming'
  | 'bedroom1'
  | 'bedroom2'
  | 'dining'
  | 'village'
  | 'cabin'
  | 'workshop'
  | 'listroom'
  | 'barn'
  | 'elfhouse'
  | 'snowland'
  | 'office'
  | 'checkin'
  | 'viproom'
  | 'secretroom';

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface RoomDef extends Rect {
  id: RoomId;
  floor: T;
  /** Overrides the map's wall tile (the village cabins are stone). */
  wall?: T;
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
  | 'car'
  | 'house_blue'
  | 'house_green'
  | 'well'
  | 'pine'
  | 'reindeer'
  | 'hay'
  | 'sleigh'
  | 'xmastree'
  | 'giftpile';

export interface Furniture {
  kind: FurnitureKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, x, y, w, h });

export type InteractKind = 'toVillage' | 'toHouse' | 'blueHouse' | 'greenHouse' | 'keypad';

/** Something the player can tap to walk up to and use (the red car, the village doors). */
export interface Interactable {
  kind: InteractKind;
  /** Tapping inside this tile rect selects it. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Tile the player walks to before it triggers. */
  approach: { x: number; y: number };
  /** For the cars: tile the player arrives at. */
  dest?: { x: number; y: number };
}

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
  /** Top-left tile of the bed the sleeper (President / Markus / Vivaan) lies in; nobody sleeps at the North Pole. */
  sleeperBed: { x: number; y: number } | null;
  /** Room the sleeper is in, and the door tiles that lock during the boss fight. */
  sleeperRoom: RoomId;
  bossDoors: [number, number][];
  /** Extra outdoor areas with their own room name. */
  outdoorRooms: (Rect & { id: RoomId })[];
  /** No trees in these areas. */
  treeFree: Rect[];
  interactables?: Interactable[];
  /** Door tiles that stay shut until the right code is typed (the bank's secret room). */
  secretDoors?: [number, number][];
  /** Ground outside (grass by default, snow at the North Pole) and the tree that grows on it. */
  ground?: [T, T];
  tree?: 'tree' | 'pine';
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

// ---------------------------------------------------------------- World 3: Silas' house and the secret village

const SILAS_EXIT = { x0: 18, y0: 44, x1: 26, y1: 49 };
/** The village lies behind a hedge east of the house; only the red car gets you there. */
const VILLAGE = { x0: 49, y0: 1, x1: 70, y1: 50 };

const SILAS_HOUSE: MapDef = {
  seed: 3033,
  wall: T.ModernWall,
  rooms: [
    { id: 'bedroom1', x0: 3, y0: 3, x1: 16, y1: 15, floor: T.GreyCarpet },
    { id: 'bedroom2', x0: 16, y0: 3, x1: 28, y1: 15, floor: T.Carpet },
    { id: 'bathroom', x0: 28, y0: 3, x1: 36, y1: 15, floor: T.WhiteTile },
    { id: 'tvroom', x0: 36, y0: 3, x1: 46, y1: 15, floor: T.GreyCarpet },
    { id: 'hallway', x0: 3, y0: 15, x1: 46, y1: 20, floor: T.Parquet },
    { id: 'kitchen', x0: 3, y0: 20, x1: 18, y1: 40, floor: T.Kitchen },
    { id: 'hallway', x0: 18, y0: 20, x1: 26, y1: 40, floor: T.Parquet },
    { id: 'dining', x0: 26, y0: 20, x1: 36, y1: 40, floor: T.Wood },
    { id: 'living', x0: 36, y0: 20, x1: 46, y1: 40, floor: T.Laminate },
    // village cabins
    { id: 'cabin', x0: 50, y0: 13, x1: 57, y1: 21, floor: T.Wood, wall: T.Wall },
    { id: 'cabin', x0: 63, y0: 13, x1: 70, y1: 21, floor: T.Wood, wall: T.Wall },
    { id: 'cabin', x0: 50, y0: 27, x1: 57, y1: 35, floor: T.Wood, wall: T.Wall },
  ],
  doors: [
    [9, 15, T.ModernDoor], [10, 15, T.ModernDoor], // bedroom 1 (Vivaan) - hall
    [22, 15, T.ModernDoor], [23, 15, T.ModernDoor], // bedroom 2 - hall
    [32, 15, T.ModernDoor], // bathroom - hall
    [41, 15, T.ModernDoor], [42, 15, T.ModernDoor], // tv room - hall
    [10, 20, T.ModernDoor], [11, 20, T.ModernDoor], // kitchen - hall
    [19, 20, T.Parquet], [20, 20, T.Parquet], [21, 20, T.Parquet], [22, 20, T.Parquet], [23, 20, T.Parquet], [24, 20, T.Parquet], [25, 20, T.Parquet],
    [31, 20, T.ModernDoor], [32, 20, T.ModernDoor], // dining - hall
    [41, 20, T.ModernDoor], [42, 20, T.ModernDoor], // living - hall
    [18, 30, T.ModernDoor], [18, 31, T.ModernDoor], // foyer - kitchen
    [26, 30, T.ModernDoor], [26, 31, T.ModernDoor], // foyer - dining
    [36, 28, T.ModernDoor], [36, 29, T.ModernDoor], // dining - living
    [21, 40, T.ModernDoor], [22, 40, T.ModernDoor], [23, 40, T.ModernDoor], // front door
    [3, 30, T.ModernDoor], // kitchen back door
    [46, 30, T.ModernDoor], // living room patio door
    [53, 21, T.Door], [54, 21, T.Door], // cabins
    [66, 21, T.Door], [67, 21, T.Door],
    [53, 35, T.Door], [54, 35, T.Door],
  ],
  furniture: [
    // bedroom 1 (Vivaan sleeps here)
    f('modernbed', 5, 5, 2, 3), f('closet', 11, 4, 3, 1), f('pcdesk', 4, 11, 1, 3), f('beanbag', 14, 13), f('plant', 15, 4),
    // bedroom 2
    f('modernbed', 17, 5, 2, 3), f('closet', 22, 4, 3, 1), f('pcdesk', 27, 10, 1, 3), f('beanbag', 19, 13), f('plant', 27, 4),
    // bathroom
    f('tub', 29, 4, 3, 2), f('kcounter', 33, 4, 2, 1), f('toilet', 35, 4), f('plant', 35, 14),
    // tv room
    f('tv', 39, 4, 4, 1), f('couch', 38, 9, 6, 1), f('coffeetable', 39, 11, 4, 1), f('beanbag', 45, 13),
    // hallway
    f('plant', 4, 16), f('plant', 45, 19), f('shelf', 14, 16, 2, 1), f('shelf', 34, 16, 2, 1), f('plant', 19, 39), f('plant', 25, 39),
    // kitchen
    f('kcounter', 4, 21, 5, 1), f('fridge', 14, 21, 2, 1), f('kcounter', 8, 27, 5, 2), f('plant', 4, 39), f('plant', 17, 39),
    // dining area
    f('diningtable', 28, 25, 6, 3), f('diningtable', 28, 33, 6, 2), f('plant', 35, 21), f('plant', 27, 39),
    // living room
    f('shelf', 44, 22, 2, 1), f('couch', 38, 31, 6, 1), f('coffeetable', 39, 33, 4, 2), f('aquarium', 41, 38, 4, 1), f('plant', 37, 39),
    // garden: the red car to the secret village
    f('car', 29, 45, 3, 2), f('trampoline', 8, 44, 3, 3),
    // the village
    f('house_blue', 51, 3, 6, 5), f('house_green', 63, 3, 6, 5), f('well', 65, 30),
    f('chest', 51, 14), f('barrel', 56, 14), f('table', 54, 17, 2, 2),
    f('shelf', 64, 14, 2, 1), f('barrel', 69, 14), f('chest', 69, 20),
    f('chest', 56, 28), f('table', 51, 29, 2, 2), f('barrel', 51, 34),
    f('car', 59, 46, 3, 2),
  ],
  house: { x0: 3, y0: 3, x1: 46, y1: 40 },
  exitZone: SILAS_EXIT,
  playerStart: { x: 22, y: 47 },
  sleeperBed: { x: 5, y: 5 },
  sleeperRoom: 'bedroom1',
  bossDoors: [
    [9, 15],
    [10, 15],
  ],
  outdoorRooms: [{ id: 'village', ...VILLAGE }],
  treeFree: [
    { x0: 16, y0: 41, x1: 34, y1: 50 },
    { x0: 1, y0: 28, x1: 3, y1: 33 },
    { x0: 49, y0: 40, x1: 70, y1: 50 },
  ],
  interactables: [
    { kind: 'toVillage', x: 29, y: 45, w: 3, h: 2, approach: { x: 30, y: 44 }, dest: { x: 60, y: 44 } },
    { kind: 'toHouse', x: 59, y: 46, w: 3, h: 2, approach: { x: 60, y: 45 }, dest: { x: 30, y: 43 } },
    { kind: 'blueHouse', x: 51, y: 3, w: 6, h: 5, approach: { x: 54, y: 8 } },
    { kind: 'greenHouse', x: 63, y: 3, w: 6, h: 5, approach: { x: 66, y: 8 } },
  ],
  decorate: (tiles) => {
    fill(tiles, { x0: 21, y0: 41, x1: 23, y1: 49 }, T.Concrete);
    fill(tiles, SILAS_EXIT, T.Concrete);
    fill(tiles, { x0: 27, y0: 43, x1: 32, y1: 44 }, T.Concrete);
    for (let y = 1; y < H - 1; y++) tiles[y][48] = T.Hedge;
    // village streets
    fill(tiles, { x0: 59, y0: 2, x1: 61, y1: 45 }, T.Path);
    fill(tiles, { x0: 53, y0: 8, x1: 58, y1: 9 }, T.Path);
    fill(tiles, { x0: 62, y0: 8, x1: 67, y1: 9 }, T.Path);
    fill(tiles, { x0: 53, y0: 22, x1: 58, y1: 23 }, T.Path);
    fill(tiles, { x0: 62, y0: 22, x1: 67, y1: 23 }, T.Path);
    fill(tiles, { x0: 53, y0: 36, x1: 58, y1: 37 }, T.Path);
  },
};

// ---------------------------------------------------------------- Christmas mode: the North Pole

const POLE_EXIT = { x0: 33, y0: 44, x1: 39, y1: 49 };

const NORTH_POLE: MapDef = {
  seed: 2412,
  wall: T.LogWall,
  ground: [T.Snow, T.Snow],
  tree: 'pine',
  rooms: [
    { id: 'workshop', x0: 6, y0: 4, x1: 30, y1: 20, floor: T.Wood },
    { id: 'listroom', x0: 30, y0: 4, x1: 44, y1: 20, floor: T.Carpet },
    { id: 'elfhouse', x0: 44, y0: 4, x1: 64, y1: 20, floor: T.Parquet },
    { id: 'hallway', x0: 6, y0: 20, x1: 64, y1: 24, floor: T.Wood },
    { id: 'barn', x0: 6, y0: 28, x1: 26, y1: 42, floor: T.Hay },
  ],
  doors: [
    [18, 20, T.Door], [19, 20, T.Door], // workshop - hall
    [37, 20, T.Door], // list room - hall
    [54, 20, T.Door], [55, 20, T.Door], // elves' house - hall
    [30, 12, T.Door], [30, 13, T.Door], // workshop - list room
    [44, 12, T.Door], // list room - elves' house
    [35, 24, T.Door], [36, 24, T.Door], [37, 24, T.Door], // front door
    [6, 22, T.Door], [64, 22, T.Door], // side doors
    [16, 28, T.Door], [17, 28, T.Door], // barn
    [26, 35, T.Door],
  ],
  furniture: [
    // elf workshop
    f('table', 9, 7, 3, 2), f('table', 15, 7, 3, 2), f('table', 21, 7, 3, 2),
    f('table', 9, 13, 3, 2), f('table', 15, 13, 3, 2), f('table', 21, 13, 3, 2),
    f('shelf', 27, 5, 2, 1), f('chest', 28, 18), f('giftpile', 25, 16, 2, 2), f('giftpile', 7, 17, 2, 2),
    // Christmas list room
    f('shelf', 32, 5, 3, 1), f('shelf', 38, 5, 3, 1), f('table', 33, 9, 2, 2), f('table', 39, 9, 2, 2), f('xmastree', 41, 15, 2, 2),
    // elves' house
    f('bed', 46, 6, 2, 3), f('bed', 50, 6, 2, 3), f('bed', 54, 6, 2, 3), f('fireplace', 59, 5, 3, 1),
    f('table', 56, 13, 3, 2), f('barrel', 62, 18), f('chest', 46, 18),
    // hallway
    f('plant', 7, 21), f('plant', 63, 21),
    // barn for the reindeer
    f('reindeer', 8, 30, 2, 2), f('reindeer', 12, 30, 2, 2), f('reindeer', 8, 36, 2, 2), f('reindeer', 12, 36, 2, 2),
    f('hay', 20, 30), f('hay', 22, 30), f('hay', 21, 31), f('hay', 20, 39), f('hay', 24, 40), f('barrel', 24, 29),
    // snow land
    f('sleigh', 40, 46, 3, 2), f('xmastree', 29, 27, 2, 2),
  ],
  house: { x0: 6, y0: 4, x1: 64, y1: 24 },
  exitZone: POLE_EXIT,
  playerStart: { x: 36, y: 47 },
  sleeperBed: null,
  sleeperRoom: 'elfhouse',
  bossDoors: [],
  outdoorRooms: [{ id: 'snowland', x0: 0, y0: 0, x1: W - 1, y1: H - 1 }],
  treeFree: [
    { x0: 30, y0: 41, x1: 44, y1: 50 },
    { x0: 33, y0: 25, x1: 39, y1: 43 },
    { x0: 14, y0: 25, x1: 19, y1: 27 },
    { x0: 26, y0: 33, x1: 29, y1: 37 },
    { x0: 1, y0: 20, x1: 6, y1: 24 },
    { x0: 64, y0: 20, x1: 70, y1: 24 },
  ],
  decorate: (tiles) => {
    fill(tiles, { x0: 35, y0: 25, x1: 37, y1: 49 }, T.Path);
    fill(tiles, POLE_EXIT, T.Path);
    fill(tiles, { x0: 46, y0: 30, x1: 60, y1: 40 }, T.Ice);
  },
};

// ---------------------------------------------------------------- World 4: the bank

const BANK_EXIT = { x0: 31, y0: 44, x1: 39, y1: 49 };

const BANK: MapDef = {
  seed: 4004,
  wall: T.ModernWall,
  rooms: [
    { id: 'vault', x0: 24, y0: 4, x1: 46, y1: 18, floor: T.Vault, wall: T.Wall },
    { id: 'hallway', x0: 20, y0: 18, x1: 50, y1: 26, floor: T.Marble },
    { id: 'secretroom', x0: 8, y0: 16, x1: 20, y1: 26, floor: T.Carpet, wall: T.Wall },
    { id: 'office', x0: 4, y0: 26, x1: 20, y1: 40, floor: T.Parquet },
    { id: 'checkin', x0: 20, y0: 26, x1: 50, y1: 40, floor: T.Marble },
    { id: 'viproom', x0: 50, y0: 26, x1: 66, y1: 40, floor: T.Carpet },
  ],
  doors: [
    [34, 18, T.VaultDoor], [35, 18, T.VaultDoor], // vault - hall
    [30, 26, T.Marble], [31, 26, T.Marble], [32, 26, T.Marble], [33, 26, T.Marble], [34, 26, T.Marble],
    [35, 26, T.Marble], [36, 26, T.Marble], [37, 26, T.Marble], [38, 26, T.Marble], [39, 26, T.Marble], [40, 26, T.Marble],
    [20, 32, T.ModernDoor], [20, 33, T.ModernDoor], // office - check-in
    [50, 32, T.ModernDoor], [50, 33, T.ModernDoor], // VIP room - check-in
    [34, 40, T.ModernDoor], [35, 40, T.ModernDoor], [36, 40, T.ModernDoor], // front door
    [20, 21, T.VaultDoor], // the secret room (locked)
  ],
  secretDoors: [[20, 21]],
  furniture: [
    // vault
    f('chest', 26, 6), f('chest', 28, 6), f('chest', 42, 6), f('chest', 44, 6),
    f('shelf', 30, 5, 3, 1), f('shelf', 38, 5, 3, 1), f('statue', 25, 16), f('statue', 45, 16),
    // the secret room
    f('statue', 10, 18), f('statue', 18, 18), f('chest', 14, 18),
    // office
    f('pcdesk', 6, 28, 4, 1), f('pcdesk', 12, 28, 4, 1), f('shelf', 17, 27, 2, 1), f('table', 8, 33, 3, 2),
    f('closet', 5, 38, 3, 1), f('plant', 19, 39),
    // check-in
    f('kcounter', 24, 28, 10, 1), f('kcounter', 37, 28, 10, 1), f('couch', 24, 35, 5, 1), f('couch', 40, 35, 5, 1),
    f('plant', 21, 39), f('plant', 49, 39), f('plant', 21, 27), f('plant', 49, 27),
    // VIP room
    f('tv', 54, 27, 4, 1), f('couch', 53, 30, 6, 1), f('coffeetable', 54, 32, 4, 1), f('diningtable', 58, 35, 4, 2),
    f('aquarium', 60, 38, 4, 1), f('plant', 65, 27), f('plant', 65, 39),
    // hallway
    f('plant', 21, 19), f('plant', 49, 19), f('statue', 30, 19), f('statue', 40, 19),
    // the getaway car
    f('car', 40, 45, 3, 2),
  ],
  house: { x0: 4, y0: 4, x1: 66, y1: 40 },
  exitZone: BANK_EXIT,
  playerStart: { x: 35, y: 47 },
  sleeperBed: null,
  sleeperRoom: 'vault',
  bossDoors: [],
  outdoorRooms: [],
  treeFree: [{ x0: 28, y0: 41, x1: 44, y1: 50 }],
  interactables: [{ kind: 'keypad', x: 20, y: 20, w: 1, h: 3, approach: { x: 21, y: 21 } }],
  decorate: (tiles) => {
    fill(tiles, { x0: 34, y0: 41, x1: 36, y1: 49 }, T.Concrete);
    fill(tiles, BANK_EXIT, T.Concrete);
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
  sleeperBed: { x: number; y: number } | null;
  sleeperRoom: RoomId;
  bossDoors: [number, number][];
  interactables: Interactable[];
  secretDoors: [number, number][];
}

const inRect = (x: number, y: number, r: Rect) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

function build(world: World, def: MapDef): GameMap {
  const rng: Rng = seeded(def.seed);
  const tiles: T[][] = [];
  for (let y = 0; y < H; y++) {
    const row: T[] = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      const [g1, g2] = def.ground ?? [T.Grass, T.Grass2];
      row.push(edge ? T.Hedge : rng() < 0.08 ? g2 : g1);
    }
    tiles.push(row);
  }

  // Walls first, then floors, so shared walls between rooms stay intact.
  for (const r of def.rooms)
    for (let y = r.y0; y <= r.y1; y++)
      for (let x = r.x0; x <= r.x1; x++)
        if (x === r.x0 || x === r.x1 || y === r.y0 || y === r.y1) tiles[y][x] = r.wall ?? def.wall;
  for (const r of def.rooms) fill(tiles, { x0: r.x0 + 1, y0: r.y0 + 1, x1: r.x1 - 1, y1: r.y1 - 1 }, r.floor);
  for (const [x, y, t] of def.doors) tiles[y][x] = t;
  def.decorate(tiles);

  const furniture = [...def.furniture];
  const blocked = new Uint8Array(W * H);
  const sightBlocked = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = tiles[y][x];
      const wall = t === T.Wall || t === T.ModernWall || t === T.Hedge || t === T.LogWall;
      if (wall || t === T.Water) blocked[y * W + x] = 1;
      if (wall) sightBlocked[y * W + x] = 1;
    }
  for (const [x, y] of def.secretDoors ?? []) {
    blocked[y * W + x] = 1;
    sightBlocked[y * W + x] = 1;
  }
  const markFurniture = (fu: Furniture) => {
    for (let y = fu.y; y < fu.y + fu.h; y++) for (let x = fu.x; x < fu.x + fu.w; x++) blocked[y * W + x] = 1;
  };
  furniture.forEach(markFurniture);

  const [g1, g2] = def.ground ?? [T.Grass, T.Grass2];
  const treeKind = def.tree ?? 'tree';
  const isGrass = (x: number, y: number) => tiles[y]?.[x] === g1 || tiles[y]?.[x] === g2;
  // Scatter trees on the lawn, keeping a margin around buildings, paths and the getaway spot.
  for (let i = 0; i < 400 && furniture.filter((fu) => fu.kind === treeKind).length < 55; i++) {
    const x = randInt(rng, 1, W - 2);
    const y = randInt(rng, 1, H - 2);
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++)
      for (let dx = -1; dx <= 1 && ok; dx++) if (!isGrass(x + dx, y + dy) || blocked[(y + dy) * W + x + dx]) ok = false;
    if (def.treeFree.some((r) => inRect(x, y, r))) ok = false;
    if (!ok) continue;
    const tree = f(treeKind, x, y);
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
    interactables: def.interactables ?? [],
    secretDoors: def.secretDoors ?? [],
  };
}

export const buildVilla = () => build('w1', VILLA);
export const buildHouse = () => build('w2', HOUSE);
export const buildSilasHouse = () => build('w3', SILAS_HOUSE);
export const buildNorthPole = () => build('xmas', NORTH_POLE);
export const buildBank = () => build('w4', BANK);
