import Phaser from 'phaser';
import { buildWorld, maps, bus } from '../world';
import { W, H, type GameMap, type Interactable, type RoomId } from '../map';
import {
  ABILITY_COOLDOWN,
  ABILITY_DURATION,
  BANK_CODE,
  BOSSES,
  ENERGY_SPEED,
  FLAME_COOLDOWN,
  FLAME_DAMAGE,
  GUARD_COUNT,
  MEMORY_DURATION,
  GUARD_SPRITE,
  GUARD_STATS,
  GUN_COOLDOWN,
  GUN_DAMAGE,
  ITEMS,
  PLAYER_HP,
  PLAYER_SPEED,
  RUN_SECONDS,
  SKIN_SPRITE,
  SPAWN_COUNTS,
  SPECIAL_ITEMS,
  STEAL_SECONDS,
  TILE,
  abilityDuration,
  price,
  worldOf,
  type Ability,
  type BossKind,
  type GuardStats,
  type ItemType,
  type Level,
  type Skin,
  type World,
} from '../config';
import { itemKey } from '../art';
import { findPath, smoothPath, lineOfSight, nearestWalkable, clearLine, type Pt } from '../path';
import { pick, weighted } from '../rng';
import { sfx } from '../audio';
import { money } from '../format';
import type { ItemCounts } from '../backend';

export interface GameStart {
  level: Level;
  abilities: Record<Ability, boolean>;
  skin: Skin;
  double: boolean;
  snute: boolean;
  /** The angry Snute in the village was already beaten (once per player). */
  snuteBeaten: boolean;
  /** Won the bank's secret room code from the Christmas calendar. */
  bankCode: boolean;
}

export interface AbilityState {
  owned: boolean;
  active: number; // seconds of effect left
  cooldown: number; // seconds of cooldown left
}

export interface HudState {
  time: number;
  loot: number;
  room: RoomId;
  /** Christmas tokens carried this run. */
  tokens: number;
  abilities: Record<Ability, AbilityState>;
  /** Set during the boss fight. */
  boss: { name: string; hp: number; max: number; playerHp: number; playerMax: number } | null;
}

export type EndReason = 'escaped' | 'caught' | 'time' | 'quit';

const RADIUS = 9;
const rand = Math.random;
const ABILITIES: Ability[] = ['invisibility', 'shapeshift', 'gun', 'flamethrower', 'energy', 'memory'];
type Weapon = 'gun' | 'flamethrower';

/** Which rooms each valuable tends to spawn in. */
const ITEM_ROOMS: Record<World, Partial<Record<ItemType, Partial<Record<RoomId, number>>>>> = {
  w1: {
    diamond: {
      bedroom: 2, kitchen: 1, pool: 1, living: 2, outsidePool: 1, bathroom1: 1, bathroom2: 1, outside: 2, hallway: 1, vault: 2,
    },
    brunost: { kitchen: 5, living: 1, hallway: 1, outsidePool: 1 },
    ostehovel: { kitchen: 5, living: 1, bathroom1: 1, bathroom2: 1 },
    fiskekaker: { kitchen: 3, living: 1, pool: 1, outsidePool: 1 },
    brus: { kitchen: 2, pool: 2, outsidePool: 2, living: 1 },
    krone: { vault: 5, bedroom: 1, living: 1 },
    pokemon: { vault: 4, bedroom: 2 },
  },
  w2: {
    pokemon: { bedroom: 2, gaming: 3, tvroom: 1, living: 1 },
    nintendo: { tvroom: 3, gaming: 2, living: 2, bedroom: 1 },
    playstation: { tvroom: 3, gaming: 3, living: 1 },
    gta6: { gaming: 3, tvroom: 2, bedroom: 1 },
    mac: { living: 2, kitchen: 1, bedroom: 2, gaming: 1 },
    pc: { gaming: 5, bedroom: 1 },
    snute: { kitchen: 1, living: 1, hallway: 1, outside: 1 },
  },
  w3: {
    pc: { bedroom2: 2, tvroom: 2, living: 1, bedroom1: 1 },
    backpack: { bedroom2: 3, bedroom1: 1, hallway: 1, dining: 1 },
    ipad: { living: 2, tvroom: 2, bedroom2: 2, kitchen: 1 },
    phone: { living: 1, bedroom2: 2, kitchen: 1, dining: 1 },
    sushi: { kitchen: 4, dining: 3 },
    gomu: { kitchen: 1, dining: 1, bedroom2: 1, bedroom1: 1 },
    strawhat: { bedroom1: 1, bedroom2: 1 },
    snute: { kitchen: 1, living: 1, hallway: 1, dining: 1 },
    cash: { cabin: 1 },
    watch: { cabin: 1 },
    goldbar: { cabin: 1 },
  },
  xmas: {
    candycane: { workshop: 2, elfhouse: 2, hallway: 1, snowland: 1 },
    gingerbread: { elfhouse: 3, workshop: 1, listroom: 1 },
    gift: { workshop: 3, listroom: 1, barn: 1 },
    goldgift: { listroom: 2, barn: 1 },
    token: { workshop: 1, listroom: 1, barn: 1, elfhouse: 1, snowland: 1 },
  },
  w4: {
    cash: { checkin: 2, office: 2, vault: 1, viproom: 1 },
    watch: { viproom: 3, office: 1 },
    goldbar: { vault: 4 },
    diamond: { vault: 2, viproom: 2 },
    safe: { vault: 1 },
    crown: { secretroom: 1 },
  },
};

const GUARD_ROOMS: Record<World, Partial<Record<RoomId, number>>> = {
  w1: { vault: 3, bedroom: 2, kitchen: 2, living: 2, hallway: 3, pool: 2, outsidePool: 1, outside: 3, bathroom1: 1, bathroom2: 1 },
  // Nobody guards Markus' bedroom: he does that himself.
  w2: { gaming: 3, tvroom: 3, kitchen: 3, living: 4, hallway: 4, bathroom: 1, outside: 3 },
  // Nobody can reach the village: only the red car goes there.
  w3: { bedroom1: 2, bedroom2: 3, tvroom: 3, kitchen: 3, dining: 3, living: 3, hallway: 4, bathroom: 1, outside: 3 },
  xmas: { workshop: 4, listroom: 3, elfhouse: 3, hallway: 3, barn: 3, snowland: 4 },
  w4: { checkin: 5, office: 3, viproom: 3, hallway: 3, vault: 4, outside: 2 },
};

interface Item {
  type: ItemType;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  sparkle?: Phaser.GameObjects.Image;
  marker: Phaser.GameObjects.Arc;
  wanderIn: number;
}

type GuardState = 'patrol' | 'chase' | 'search';

interface Guard {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Text;
  marker: Phaser.GameObjects.Arc;
  state: GuardState;
  path: Pt[];
  facing: number;
  lookBase: number;
  pauseLeft: number;
  searchLeft: number;
  repathIn: number;
  lastKnown: Pt;
  moving: boolean;
  walkT: number;
  stunLeft: number;
  /** Seconds left of the Elf's memory wipe: this guard can't see the thief. */
  forgetLeft: number;
}

interface Boss {
  kind: BossKind;
  x: number;
  y: number;
  hp: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  path: Pt[];
  repathIn: number;
  throwIn: number;
  throwCount: number;
  walkT: number;
  defeated: boolean;
  /** Seconds Markus spends getting out of bed before he attacks. */
  grace: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  damage: number;
  sprite: Phaser.GameObjects.Image;
}

const tileOf = (v: number) => Math.floor(v / TILE);
const center = (t: number) => t * TILE + TILE / 2;
const FONT = 'MedievalSharp, serif';

export class GameScene extends Phaser.Scene {
  private level!: Level;
  private world!: World;
  private gm!: GameMap;
  private stats!: GuardStats;
  private abilities!: Record<Ability, AbilityState>;
  private skin: Skin = 'thief';
  private mult = 1;
  private snute = false;
  private snuteBeaten = false;
  private bankCode = false;
  private secretOpen = false;
  private secretDoorImgs: Phaser.GameObjects.Image[] = [];
  private targetInteract: Interactable | null = null;

  private player!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerMarker!: Phaser.GameObjects.Arc;
  private pos: Pt = { x: 0, y: 0 };
  private path: Pt[] = [];
  private walkT = 0;
  private targetItem: Item | null = null;
  private retargetIn = 0;
  private stealProgress = 0;
  private armed = false; // becomes true once the player has left the getaway area

  private items: Item[] = [];
  private stolen: ItemCounts = {};
  private loot = 0;
  private guards: Guard[] = [];

  // The sleeper: the President in World 1, Markus in World 2, Vivaan in World 3.
  private sleeper!: Phaser.GameObjects.Image;
  private sleeperPos: Pt = { x: 0, y: 0 };
  private zzz!: Phaser.GameObjects.Text;
  private noise = 0;
  private awakeLeft = 0;
  private sleeperWoken = false;

  // Boss fights: Markus (World 2), Vivaan and the angry Snute (World 3).
  private boss: Boss | null = null;
  private bossActive = false;
  private playerHp = PLAYER_HP;
  private hurtCooldown = 0;
  private shootCooldown = 0;
  private projectiles: Projectile[] = [];
  private lockedDoors: Phaser.GameObjects.Image[] = [];

  private cones!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private mini!: Phaser.Cameras.Scene2D.Camera;

  private timeLeft = RUN_SECONDS;
  private warned = false;
  private ended = false;
  private hudIn = 0;
  private dragIn = 0;
  private room: RoomId = 'outside';

  constructor() {
    super('Game');
  }

  init(data: GameStart) {
    this.level = data.level;
    this.world = worldOf(data.level);
    this.gm = maps[this.world];
    this.stats = GUARD_STATS[data.level];
    this.skin = data.skin;
    this.mult = data.double ? 2 : 1;
    this.snute = data.snute;
    this.snuteBeaten = data.snuteBeaten;
    this.bankCode = data.bankCode;
    this.secretOpen = false;
    this.secretDoorImgs = [];
    this.targetInteract = null;
    const ab = (owned: boolean): AbilityState => ({ owned, active: 0, cooldown: 0 });
    this.abilities = Object.fromEntries(ABILITIES.map((a) => [a, ab(data.abilities[a])])) as Record<Ability, AbilityState>;
    this.items = [];
    this.guards = [];
    this.stolen = {};
    this.loot = 0;
    this.path = [];
    this.targetItem = null;
    this.stealProgress = 0;
    this.armed = false;
    this.noise = 0;
    this.awakeLeft = 0;
    this.sleeperWoken = false;
    this.boss = null;
    this.bossActive = false;
    this.playerHp = PLAYER_HP;
    this.hurtCooldown = 0;
    this.shootCooldown = 0;
    this.projectiles = [];
    this.lockedDoors = [];
    this.timeLeft = RUN_SECONDS;
    this.warned = false;
    this.ended = false;
  }

  create() {
    const world = buildWorld(this, this.gm);
    this.cameras.main.setBounds(0, 0, W * TILE, H * TILE);
    this.cameras.main.setBackgroundColor('#1a1418');

    this.mini = this.cameras.add(0, 0, 10, 10).setName('mini');
    this.mini.setBackgroundColor('rgba(20,16,20,0.85)');
    this.mini.setBounds(0, 0, W * TILE, H * TILE);
    world.furniture.forEach((f) => this.mini.ignore(f));

    // Getaway zone highlight (both cameras).
    const ez = this.gm.exitZone;
    const ex = this.add.graphics().setDepth(-9000);
    const [ezx, ezy, ezw, ezh] = [ez.x0 * TILE, ez.y0 * TILE, (ez.x1 - ez.x0 + 1) * TILE, (ez.y1 - ez.y0 + 1) * TILE];
    ex.fillStyle(0xe8c038, 0.18).fillRect(ezx, ezy, ezw, ezh);
    ex.lineStyle(3, 0xe8c038, 0.6).strokeRect(ezx, ezy, ezw, ezh);

    this.cones = this.add.graphics().setDepth(-3000);
    this.overlay = this.add.graphics().setDepth(100000);
    this.mainOnly(this.cones, this.overlay);

    this.spawnSleeper();
    this.spawnItems();
    this.spawnPlayer();
    this.spawnGuards();

    const cam = this.cameras.main;
    cam.startFollow(this.player, true, 0.15, 0.15);
    this.layout();
    this.scale.on('resize', this.layout, this);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onTap(p.worldX, p.worldY, true));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.dragIn > 0) return;
      this.dragIn = 0.12;
      this.onTap(p.worldX, p.worldY, false);
    });
    this.input.keyboard?.on('keydown-Q', () => this.useAbility('invisibility'));
    this.input.keyboard?.on('keydown-E', () => this.useAbility('shapeshift'));
    this.input.keyboard?.on('keydown-R', () => this.useAbility('gun'));
    this.input.keyboard?.on('keydown-F', () => this.useAbility('flamethrower'));
    this.input.keyboard?.on('keydown-C', () => this.useAbility('energy'));

    const onUse = (a: Ability) => this.useAbility(a);
    const onQuit = () => this.endRun('quit');
    const onCode = (code: string) => this.tryCode(code);
    bus.on('use-ability', onUse);
    bus.on('quit', onQuit);
    bus.on('keypad-code', onCode);
    this.lockSecretDoors(true);
    this.events.once('shutdown', () => {
      bus.off('use-ability', onUse);
      bus.off('quit', onQuit);
      bus.off('keypad-code', onCode);
      this.lockSecretDoors(true);
      this.scale.off('resize', this.layout, this);
      // The maps are shared between runs, so never leave the boss doors locked.
      this.unlockDoors();
    });

    if (this.snute) this.time.delayedCall(800, () => bus.emit('toast', 'snuteHere', { x: money(price(this.level, 'snute')) }));
    this.emitHud();
  }

  // ------------------------------------------------------------ setup

  private mainOnly(...objs: Phaser.GameObjects.GameObject[]) {
    objs.forEach((o) => this.mini.ignore(o));
  }

  private miniOnly(...objs: Phaser.GameObjects.GameObject[]) {
    objs.forEach((o) => this.cameras.main.ignore(o));
  }

  private layout() {
    const { width, height } = this.scale;
    const zoom = Math.round(Phaser.Math.Clamp(Math.min(width, height) / 480, 0.8, 1.6) * 10) / 10;
    this.cameras.main.setZoom(zoom);
    const mw = width < 600 ? 116 : 180;
    const mh = Math.round((mw * H) / W);
    this.mini.setViewport(width - mw - 10, 72, mw, mh);
    this.mini.setZoom(mw / (W * TILE));
    this.mini.centerOn((W * TILE) / 2, (H * TILE) / 2);
  }

  private spawnSleeper() {
    const bed = this.gm.sleeperBed;
    if (!bed) return; // nobody sleeps at the North Pole
    this.sleeperPos = { x: (bed.x + 1) * TILE, y: bed.y * TILE + 16 };
    this.sleeper = this.add.image(this.sleeperPos.x, this.sleeperPos.y, this.sleepTexture(false)).setDepth(-4000);
    this.zzz = this.add
      .text(this.sleeperPos.x + 14, this.sleeperPos.y - 20, 'z Z', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' })
      .setDepth(100);
    this.tweens.add({ targets: this.zzz, y: this.sleeperPos.y - 34, alpha: 0.2, duration: 1600, repeat: -1 });
    this.mainOnly(this.sleeper, this.zzz);
  }

  private sleepTexture(awake: boolean) {
    return `${{ w1: 'king', w2: 'markus', w3: 'vivaan', xmas: 'king', w4: 'king' }[this.world]}_${awake ? 'awake' : 'sleep'}`;
  }

  private spawnItems() {
    const used = new Set<string>();
    const counts = SPAWN_COUNTS[this.world];
    for (const type of ITEMS[this.world]) {
      if (SPECIAL_ITEMS.includes(type) && type !== 'snute') continue; // boss drops
      const n = type === 'snute' ? (this.snute ? 1 : 0) : (counts[type] ?? 0);
      for (let i = 0; i < n; i++) {
        for (let tries = 0; tries < 50; tries++) {
          const room = weighted(rand, ITEM_ROOMS[this.world][type]!);
          const tiles = this.gm.freeTiles[room];
          if (!tiles?.length) continue;
          const t = pick(rand, tiles);
          const k = `${t.x},${t.y}`;
          if (used.has(k) || used.has(`${t.x + 1},${t.y}`) || used.has(`${t.x - 1},${t.y}`)) continue;
          used.add(k);
          this.items.push(this.makeItem(type, center(t.x), center(t.y)));
          break;
        }
      }
    }
  }

  private isValuable(value: number) {
    return value >= { w1: price(this.level, 'brus'), w2: 100_000_000, w3: 100_000_000_000, xmas: 200_000_000, w4: 10_000_000_000_000 }[this.world];
  }

  private makeItem(type: ItemType, x: number, y: number): Item {
    const shadow = this.add.image(x, y + 10, 'shadow').setDepth(-2000).setScale(0.8);
    const sprite = this.add.image(x, y, itemKey(type)).setDepth(-1999).setScale(type === 'snute' ? 1 : 0.85);
    this.tweens.add({ targets: sprite, y: y - 3, duration: 900 + rand() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    let sparkle: Phaser.GameObjects.Image | undefined;
    const value = price(this.level, type);
    if (this.isValuable(value) || type === 'token') {
      sparkle = this.add.image(x + 8, y - 8, 'sparkle').setDepth(-1998);
      this.tweens.add({ targets: sparkle, alpha: 0, scale: 0.4, angle: 90, duration: 700, yoyo: true, repeat: -1, delay: rand() * 700 });
    }
    const marker = this.add.circle(x, y, this.isValuable(value) || type === 'token' ? 26 : 16, type === 'token' ? 0xff4060 : 0xe8c038);
    this.mainOnly(shadow, sprite, ...(sparkle ? [sparkle] : []));
    this.miniOnly(marker);
    return { type, x, y, sprite, shadow, sparkle, marker, wanderIn: 2 + rand() * 2 };
  }

  private spawnPlayer() {
    const start = this.gm.playerStart;
    this.pos = { x: center(start.x), y: center(start.y) };
    this.playerShadow = this.add.image(this.pos.x, this.pos.y + 12, 'shadow');
    this.player = this.add.image(this.pos.x, this.pos.y, SKIN_SPRITE[this.skin]).setOrigin(0.5, 0.7);
    this.playerMarker = this.add.circle(this.pos.x, this.pos.y, 44, 0xffffff).setStrokeStyle(10, 0x000000);
    this.mainOnly(this.player, this.playerShadow);
    this.miniOnly(this.playerMarker);
    const ez = this.gm.exitZone;
    const exitMarker = this.add.rectangle(center(ez.x0) + 80, center(ez.y0) + 70, 220, 190, 0x4ad04a, 0.8);
    this.miniOnly(exitMarker);
  }

  private spawnGuards() {
    const key = GUARD_SPRITE[this.level];
    const start = this.gm.playerStart;
    for (let i = 0; i < GUARD_COUNT; i++) {
      let t: Pt | null = null;
      for (let tries = 0; tries < 100 && !t; tries++) {
        const room = weighted(rand, GUARD_ROOMS[this.world]);
        const tiles = this.gm.freeTiles[room];
        if (!tiles?.length) continue;
        const cand = pick(rand, tiles);
        if (Math.hypot(cand.x - start.x, cand.y - start.y) < 13) continue;
        if (this.guards.some((g) => Math.hypot(tileOf(g.x) - cand.x, tileOf(g.y) - cand.y) < 3)) continue;
        t = cand;
      }
      if (!t) continue;
      const x = center(t.x);
      const y = center(t.y);
      const shadow = this.add.image(x, y + 12, 'shadow');
      const sprite = this.add.image(x, y, key).setOrigin(0.5, 0.7);
      const icon = this.add
        .text(x, y - 30, '', { fontFamily: FONT, fontSize: '22px', color: '#ffdd44', stroke: '#000', strokeThickness: 4 })
        .setOrigin(0.5)
        .setDepth(99999);
      const marker = this.add.circle(x, y, 36, 0xe03030);
      this.mainOnly(shadow, sprite, icon);
      this.miniOnly(marker);
      const facing = rand() * Math.PI * 2;
      this.guards.push({
        x, y, sprite, shadow, icon, marker,
        state: 'patrol', path: [], facing, lookBase: facing,
        pauseLeft: rand() * 2, searchLeft: 0, repathIn: 0, lastKnown: { x, y },
        moving: false, walkT: rand() * 10, stunLeft: 0, forgetLeft: 0,
      });
    }
  }

  // ------------------------------------------------------------ input

  private onTap(wx: number, wy: number, isTap: boolean) {
    if (this.ended) return;
    if (isTap && this.bossActive && this.boss && Math.hypot(this.boss.x - wx, this.boss.y - wy) < 20 * BOSSES[this.boss.kind].scale + 8) {
      this.shoot();
      return;
    }
    if (isTap) {
      const ia = this.gm.interactables.find(
        (i) => wx >= i.x * TILE && wx < (i.x + i.w) * TILE && wy >= i.y * TILE && wy < (i.y + i.h) * TILE,
      );
      if (ia) {
        this.targetItem = null;
        this.stealProgress = 0;
        this.targetInteract = ia;
        this.walkTo(center(ia.approach.x), center(ia.approach.y));
        this.tapMarker(center(ia.approach.x), center(ia.approach.y), 0x80d0ff);
        return;
      }
    }
    this.targetInteract = null;
    if (isTap) {
      const item = this.items
        .filter((it) => Math.hypot(it.x - wx, it.y - wy) < 26)
        .sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
      if (item) {
        this.targetItem = item;
        this.stealProgress = 0;
        this.walkTo(item.x, item.y);
        this.tapMarker(item.x, item.y, 0xe8c038);
        return;
      }
    }
    this.targetItem = null;
    this.stealProgress = 0;
    if (this.walkTo(wx, wy) && isTap) this.tapMarker(wx, wy, 0xffffff);
  }

  private tapMarker(x: number, y: number, color: number) {
    const c = this.add.circle(x, y, 10).setStrokeStyle(2, color).setDepth(-1500);
    this.mainOnly(c);
    this.tweens.add({ targets: c, scale: 1.8, alpha: 0, duration: 400, onComplete: () => c.destroy() });
  }

  private walkTo(wx: number, wy: number): boolean {
    const gm = this.gm;
    const target = nearestWalkable(gm.blocked, tileOf(wx), tileOf(wy));
    if (!target) return false;
    const exact = gm.walkable(tileOf(wx), tileOf(wy)) ? { x: wx, y: wy } : { x: center(target.x), y: center(target.y) };
    if (clearLine(gm.blocked, this.pos, exact, RADIUS)) {
      this.path = [exact];
      return true;
    }
    const tiles = findPath(gm.blocked, tileOf(this.pos.x), tileOf(this.pos.y), target.x, target.y, 6000);
    if (!tiles) return false;
    this.path = smoothPath(gm.blocked, this.pos, tiles, RADIUS, exact);
    return true;
  }

  // ------------------------------------------------------------ abilities

  private useAbility(a: Ability) {
    const s = this.abilities[a];
    if (this.ended || !s.owned) return;
    if ((a === 'gun' || a === 'flamethrower') && this.bossActive) return this.shoot(a);
    if (s.active > 0 || s.cooldown > 0) return;
    // Only fire wakes Vivaan.
    if (a === 'flamethrower' && this.world === 'w3' && !this.sleeperWoken && this.room === this.gm.sleeperRoom) {
      this.flameBurst(this.sleeperPos.x, this.sleeperPos.y);
      return this.startBossFight('vivaan');
    }
    if (a === 'gun' || a === 'flamethrower') return this.stunRoom(a);
    if (a === 'memory') this.wipeMemory();
    s.active = abilityDuration(a);
    sfx.ability();
    this.puff({ invisibility: 0xa0d8ff, shapeshift: 0xc080ff, energy: 0xffe040, memory: 0xf4f7fb }[a]);
    // Guards that were chasing lose track of you.
    if (a === 'invisibility' || a === 'shapeshift') for (const g of this.guards) if (g.state === 'chase') this.startSearch(g, { ...this.pos });
    this.refreshPlayerLook();
  }

  /** The Elf skin's power: everyone in this room forgets the thief for a while. */
  private wipeMemory() {
    const room = this.gm.roomAt(tileOf(this.pos.x), tileOf(this.pos.y));
    for (const g of this.guards) {
      if (this.gm.roomAt(tileOf(g.x), tileOf(g.y)) !== room) continue;
      if (Math.hypot(g.x - this.pos.x, g.y - this.pos.y) > 25 * TILE) continue;
      g.forgetLeft = MEMORY_DURATION;
      g.state = 'patrol';
      g.path = [];
      g.icon.setText('💭');
      const ring = this.add.circle(g.x, g.y - 10, 14, 0xf4f7fb, 0.7).setDepth(100001);
      this.mainOnly(ring);
      this.tweens.add({ targets: ring, scale: 2.2, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
    }
  }

  private get hasWeapon() {
    return this.abilities.gun.owned || this.abilities.flamethrower.owned;
  }

  private puff(color: number, size = 18) {
    const puff = this.add.circle(this.pos.x, this.pos.y, size, color, 0.6).setDepth(this.pos.y + 1);
    this.mainOnly(puff);
    this.tweens.add({ targets: puff, scale: 2.5, alpha: 0, duration: 400, onComplete: () => puff.destroy() });
  }

  private endAbility(a: Ability) {
    const s = this.abilities[a];
    s.active = 0;
    s.cooldown = ABILITY_COOLDOWN;
    this.refreshPlayerLook();
  }

  /** Gun or flamethrower outside a boss fight: stuns every guard in the same room. */
  private stunRoom(weapon: Weapon) {
    const s = this.abilities[weapon];
    s.cooldown = ABILITY_COOLDOWN;
    sfx.shoot();
    sfx.stun();
    this.puff(weapon === 'gun' ? 0xfff0a0 : 0xff8a30, 30);
    if (weapon === 'flamethrower') this.flameBurst(this.pos.x + (this.player.flipX ? -60 : 60), this.pos.y);
    this.cameras.main.shake(120, 0.004);
    const room = this.gm.roomAt(tileOf(this.pos.x), tileOf(this.pos.y));
    for (const g of this.guards) {
      if (this.gm.roomAt(tileOf(g.x), tileOf(g.y)) !== room) continue;
      if (Math.hypot(g.x - this.pos.x, g.y - this.pos.y) > 25 * TILE) continue;
      g.stunLeft = ABILITY_DURATION;
      g.state = 'patrol';
      g.path = [];
      g.icon.setText('💫');
      g.sprite.setTint(0x9090c0);
    }
  }

  private get invisible() {
    return this.abilities.invisibility.active > 0;
  }
  private get disguised() {
    return this.abilities.shapeshift.active > 0;
  }

  private get energized() {
    return this.abilities.energy.active > 0;
  }

  private refreshPlayerLook() {
    this.player.setTexture(this.disguised ? GUARD_SPRITE[this.level] : SKIN_SPRITE[this.skin]);
    if (this.energized) this.player.setTint(0xfff080);
    else this.player.clearTint();
    this.player.setAlpha(this.invisible ? 0.3 : 1);
    this.playerShadow.setAlpha(this.invisible ? 0.3 : 1);
  }

  // ------------------------------------------------------------ update

  update(_t: number, dms: number) {
    if (this.ended) return;
    const dt = Math.min(dms / 1000, 0.05);
    this.dragIn -= dt;

    this.timeLeft -= dt;
    if (!this.warned && this.timeLeft <= 30) {
      this.warned = true;
      sfx.warning();
      bus.emit('toast', 'hurry');
    }
    if (this.timeLeft <= 0) return this.endRun('time');

    for (const a of ABILITIES) {
      const s = this.abilities[a];
      if (s.active > 0) {
        s.active -= dt;
        if (s.active <= 0) this.endAbility(a);
      } else if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
    }

    this.updatePlayer(dt);
    if (this.ended) return;
    this.updateSnute(dt);
    this.updateSleeper(dt);
    if (this.ended) return;
    this.updateBoss(dt);
    if (this.ended) return;
    this.updateGuards(dt);
    if (this.ended) return;
    this.drawOverlay();

    this.hudIn -= dt;
    if (this.hudIn <= 0) {
      this.hudIn = 0.1;
      this.emitHud();
    }
  }

  private emitHud() {
    const state: HudState = {
      time: this.timeLeft,
      loot: this.loot,
      room: this.room,
      tokens: this.stolen.token ?? 0,
      abilities: this.abilities,
      boss:
        this.bossActive && this.boss
          ? { name: BOSSES[this.boss.kind].name, hp: this.boss.hp, max: BOSSES[this.boss.kind].hp, playerHp: this.playerHp, playerMax: PLAYER_HP }
          : null,
    };
    bus.emit('hud', state);
  }

  private moveAlong(e: { x: number; y: number }, path: Pt[], speed: number, dt: number): boolean {
    let budget = speed * dt;
    let moved = false;
    while (budget > 0 && path.length) {
      const wp = path[0];
      const dx = wp.x - e.x;
      const dy = wp.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d <= budget) {
        e.x = wp.x;
        e.y = wp.y;
        budget -= d;
        path.shift();
      } else {
        e.x += (dx / d) * budget;
        e.y += (dy / d) * budget;
        budget = 0;
      }
      moved = true;
    }
    return moved;
  }

  private updatePlayer(dt: number) {
    const before = { ...this.pos };
    let moving = false;
    this.hurtCooldown -= dt;
    this.shootCooldown -= dt;

    const item = this.targetItem;
    const near = item && Math.hypot(item.x - this.pos.x, item.y - this.pos.y) < 30;
    if (item && near) {
      this.path = [];
      const prev = this.stealProgress;
      this.stealProgress += dt;
      if (Math.floor(prev * 4) !== Math.floor(this.stealProgress * 4)) sfx.stealTick();
      if (this.stealProgress >= STEAL_SECONDS) this.steal(item);
    } else {
      // Items can move (Snute runs around), so keep chasing the target.
      this.retargetIn -= dt;
      if (item && this.retargetIn <= 0 && !this.path.length) {
        this.retargetIn = 0.3;
        this.walkTo(item.x, item.y);
      }
      moving = this.moveAlong(this.pos, this.path, PLAYER_SPEED * (this.energized ? ENERGY_SPEED : 1), dt);
    }

    const ia = this.targetInteract;
    if (ia && Math.hypot(center(ia.approach.x) - this.pos.x, center(ia.approach.y) - this.pos.y) < 20) {
      this.targetInteract = null;
      this.interact(ia);
      before.x = this.pos.x;
    }

    const dx = this.pos.x - before.x;
    if (Math.abs(dx) > 0.1) this.player.setFlipX(dx < 0);
    this.walkT = moving ? this.walkT + dt : 0;
    const bob = moving ? -Math.abs(Math.sin(this.walkT * 14)) * 3 : 0;
    this.player.setPosition(this.pos.x, this.pos.y + bob).setDepth(this.pos.y);
    this.playerShadow.setPosition(this.pos.x, this.pos.y + 12).setDepth(this.pos.y - 1);
    this.playerMarker.setPosition(this.pos.x, this.pos.y);

    const prevRoom = this.room;
    this.room = this.gm.roomAt(tileOf(this.pos.x), tileOf(this.pos.y));
    if (this.world === 'w3' && this.room === this.gm.sleeperRoom && prevRoom !== this.room && !this.sleeperWoken)
      bus.emit('toast', 'vivaanSleeps');

    const atExit = this.inExit(this.pos.x, this.pos.y);
    if (!atExit) this.armed = true;
    else if (this.armed) this.endRun('escaped');
  }

  private inExit(x: number, y: number) {
    const ez = this.gm.exitZone;
    return tileOf(x) >= ez.x0 && tileOf(x) <= ez.x1 && tileOf(y) >= ez.y0 && tileOf(y) <= ez.y1;
  }

  /** The bank's secret room stays shut until the code from the Christmas calendar is typed in. */
  private lockSecretDoors(locked: boolean) {
    for (const [x, y] of this.gm.secretDoors) {
      this.gm.blocked[y * W + x] = locked ? 1 : 0;
      this.gm.sightBlocked[y * W + x] = locked ? 1 : 0;
    }
    this.secretDoorImgs.forEach((d) => d.destroy());
    this.secretDoorImgs = locked
      ? this.gm.secretDoors.map(([x, y]) => this.add.image(x * TILE, y * TILE, 'locked_door').setOrigin(0, 0).setDepth(-4500))
      : [];
  }

  private tryCode(code: string) {
    if (this.ended || this.secretOpen) return;
    // Without the calendar prize the lock won't budge, even with the right digits.
    if (code !== BANK_CODE || !this.bankCode) {
      sfx.deny();
      return void bus.emit('toast', 'wrongCode');
    }
    this.secretOpen = true;
    this.lockSecretDoors(false);
    sfx.escape();
    bus.emit('toast', 'secretOpen');
  }

  /** The red cars, the village doors and the bank's keypad. */
  private interact(ia: Interactable) {
    if (ia.kind === 'keypad') {
      if (this.secretOpen) return;
      sfx.click();
      bus.emit('keypad-open');
      return;
    }
    if (ia.kind === 'toVillage' || ia.kind === 'toHouse') {
      if (this.bossActive) return void bus.emit('toast', 'cantFlee');
      const d = ia.dest!;
      this.pos = { x: center(d.x), y: center(d.y) };
      this.path = [];
      sfx.ability();
      this.cameras.main.fadeIn(450, 0, 0, 0);
      for (const g of this.guards) if (g.state === 'chase') this.startSearch(g, g.lastKnown);
      bus.emit('toast', ia.kind);
      return;
    }
    if (ia.kind === 'greenHouse') {
      sfx.knock();
      bus.emit('admin-open');
      return;
    }
    // The blue house: knock, knock.
    sfx.knock();
    if (this.bossActive) return;
    if (this.snuteBeaten || this.boss?.kind === 'snute') return void bus.emit('toast', 'snuteDone');
    if (!this.hasWeapon) return void bus.emit('toast', 'snuteNoWeapon');
    this.time.delayedCall(350, () => !this.ended && !this.bossActive && this.startBossFight('snute'));
  }

  private steal(item: Item) {
    this.targetItem = null;
    this.stealProgress = 0;
    this.items = this.items.filter((i) => i !== item);
    this.tweens.killTweensOf(item.sprite);
    item.sparkle?.destroy();
    item.shadow.destroy();
    item.marker.destroy();
    this.tweens.add({
      targets: item.sprite,
      x: this.pos.x,
      y: this.pos.y - 10,
      scale: 0.2,
      duration: 220,
      onComplete: () => item.sprite.destroy(),
    });
    this.stolen[item.type] = (this.stolen[item.type] ?? 0) + 1;
    const value = price(this.level, item.type) * this.mult;
    this.loot += value;
    const label = item.type === 'token' ? '+1 🎟️' : `+${money(value)}`;
    const big =
      item.type === 'token' || value >= { w1: price(this.level, 'krone') * this.mult, w2: 500_000_000, w3: 500_000_000_000, xmas: 1_000_000_000, w4: 50_000_000_000_000 }[this.world];
    if (item.type === 'snute') sfx.bark();
    sfx.steal(big);
    const txt = this.add
      .text(item.x, item.y - 16, label, {
        fontFamily: FONT,
        fontSize: big ? '26px' : '18px',
        color: '#ffe066',
        stroke: '#2a1a08',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(100001);
    this.mainOnly(txt);
    this.tweens.add({ targets: txt, y: item.y - 56, alpha: 0, duration: 1100, onComplete: () => txt.destroy() });
    if (this.disguised) this.endAbility('shapeshift');
    if (this.loot > 0 && !this.items.length) bus.emit('toast', 'escapeHint');
  }

  /** The rare Snute does not sit still. */
  private updateSnute(dt: number) {
    for (const it of this.items) {
      if (it.type !== 'snute') continue;
      if (this.targetItem === it && this.stealProgress > 0) continue;
      it.wanderIn -= dt;
      if (it.wanderIn > 0) continue;
      it.wanderIn = 2 + rand() * 2.5;
      const room = this.gm.roomAt(tileOf(it.x), tileOf(it.y));
      for (let tries = 0; tries < 10; tries++) {
        const tx = tileOf(it.x) + Math.round((rand() - 0.5) * 4);
        const ty = tileOf(it.y) + Math.round((rand() - 0.5) * 4);
        if (!this.gm.walkable(tx, ty) || this.gm.roomAt(tx, ty) !== room) continue;
        const to = { x: center(tx), y: center(ty) };
        if (!clearLine(this.gm.blocked, it, to, 6)) continue;
        it.sprite.setFlipX(to.x < it.x);
        it.x = to.x;
        it.y = to.y;
        this.tweens.killTweensOf(it.sprite);
        this.tweens.add({ targets: it.sprite, x: to.x, y: to.y, duration: 700, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: it.shadow, x: to.x, y: to.y + 10, duration: 700, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: it.marker, x: to.x, y: to.y, duration: 700 });
        if (it.sparkle) this.tweens.add({ targets: it.sparkle, x: to.x + 8, y: to.y - 8, duration: 700 });
        break;
      }
    }
  }

  private updateSleeper(dt: number) {
    // Markus is already up; Vivaan only wakes to the flamethrower; nobody sleeps at the North Pole.
    if (this.sleeperWoken || this.world === 'w3' || !this.gm.sleeperBed) return;
    if (this.awakeLeft > 0) {
      this.awakeLeft -= dt;
      if (this.awakeLeft <= 0) {
        this.sleeper.setTexture(this.sleepTexture(false));
        this.zzz.setVisible(true);
        this.noise = 0;
      }
      return;
    }
    const d = Math.hypot(this.pos.x - this.sleeperPos.x, this.pos.y - this.sleeperPos.y);
    if (d < 3.5 * TILE && !this.invisible) this.noise += dt * (this.stealProgress > 0 ? 1.6 : 1);
    else this.noise = Math.max(0, this.noise - dt * 0.5);
    if (this.noise >= 2.5) {
      if (this.world === 'w1') this.wakePresident();
      else this.startBossFight('markus');
    }
  }

  private wakePresident() {
    this.awakeLeft = 10;
    this.sleeper.setTexture(this.sleepTexture(true));
    this.zzz.setVisible(false);
    sfx.alarm();
    bus.emit('toast', 'presidentWoke');
    this.cameras.main.flash(300, 200, 30, 30);
    const alarmPos = { ...this.pos };
    for (const g of this.guards) {
      if (Math.hypot(g.x - alarmPos.x, g.y - alarmPos.y) < 30 * TILE) this.startSearch(g, alarmPos);
    }
  }

  // ------------------------------------------------------------ boss fights

  private startBossFight(kind: BossKind) {
    const st = BOSSES[kind];
    sfx.alarm();
    this.cameras.main.flash(300, 200, 30, 30);
    let bx: number;
    let by: number;
    if (kind === 'snute') {
      // The angry Snute bursts out of the blue house.
      const door = this.gm.interactables.find((i) => i.kind === 'blueHouse')!.approach;
      bx = center(door.x + 4);
      by = center(door.y);
    } else {
      this.sleeperWoken = true;
      this.noise = 0;
      this.sleeper.setTexture(this.sleepTexture(true));
      this.zzz.setVisible(false);
      if (!this.hasWeapon) {
        bus.emit('toast', 'markusCaught');
        return this.endRun('caught');
      }
      this.lockDoors();
      // Guards that wandered into the bedroom get shown the door.
      const door = this.gm.bossDoors[0];
      for (const g of this.guards) {
        if (this.gm.roomAt(tileOf(g.x), tileOf(g.y)) !== this.gm.sleeperRoom) continue;
        g.x = center(door[0]);
        g.y = center(door[1] + 2);
        g.path = [];
        g.state = 'patrol';
      }
      const bed = this.gm.sleeperBed!;
      bx = center(bed.x + 3);
      by = center(bed.y + 1);
      this.sleeper.setVisible(false);
    }

    const shadow = this.add.image(bx, by + 18, 'shadow').setScale(st.scale - 0.1);
    const sprite = this.add.image(bx, by, st.texture).setOrigin(0.5, 0.7).setScale(st.scale);
    this.mainOnly(shadow, sprite);
    this.boss = {
      kind, x: bx, y: by, hp: st.hp, sprite, shadow, path: [], repathIn: 0, throwIn: 2, throwCount: 0, walkT: 0, defeated: false, grace: 1.2,
    };
    sprite.setAlpha(0.5);
    this.tweens.add({ targets: sprite, alpha: 1, duration: 300, repeat: 3, yoyo: true });
    if (kind === 'snute') sfx.bark();
    this.bossActive = true;
    this.targetItem = null;
    this.stealProgress = 0;
    this.cameras.main.shake(300, 0.008);
    bus.emit('toast', { markus: 'bossStart', vivaan: 'bossStartVivaan', snute: 'bossStartSnute' }[kind]);
    this.emitHud();
  }

  private lockDoors() {
    for (const [x, y] of this.gm.bossDoors) {
      this.gm.blocked[y * W + x] = 1;
      this.gm.sightBlocked[y * W + x] = 1;
      const img = this.add.image(x * TILE, y * TILE, 'locked_door').setOrigin(0, 0).setDepth(-4500);
      this.lockedDoors.push(img);
    }
  }

  private unlockDoors() {
    for (const [x, y] of this.gm.bossDoors) {
      this.gm.blocked[y * W + x] = 0;
      this.gm.sightBlocked[y * W + x] = 0;
    }
    this.lockedDoors.forEach((d) => d.destroy());
    this.lockedDoors = [];
  }

  /** A short burst of fire towards a point. */
  private flameBurst(tx: number, ty: number) {
    for (let i = 0; i < 7; i++) {
      const f = this.add.image(this.pos.x, this.pos.y - 8, 'flame').setDepth(100002).setScale(0.8 + rand() * 0.8);
      this.mainOnly(f);
      this.tweens.add({
        targets: f,
        x: tx + (rand() - 0.5) * 24,
        y: ty - 10 + (rand() - 0.5) * 24,
        scale: 1.8,
        alpha: 0,
        delay: i * 25,
        duration: 260,
        onComplete: () => f.destroy(),
      });
    }
  }

  /** Fires the given weapon, or the strongest one owned (tapping the boss). */
  private shoot(weapon?: Weapon) {
    const b = this.boss;
    if (!b || !this.bossActive || b.defeated || this.shootCooldown > 0) return;
    const w: Weapon | null = weapon ?? (this.abilities.flamethrower.owned ? 'flamethrower' : this.abilities.gun.owned ? 'gun' : null);
    if (!w || !this.abilities[w].owned) return;
    const damage = w === 'flamethrower' ? FLAME_DAMAGE : GUN_DAMAGE;
    this.shootCooldown = w === 'flamethrower' ? FLAME_COOLDOWN : GUN_COOLDOWN;
    b.hp = Math.max(0, b.hp - damage);
    sfx.shoot();
    if (w === 'flamethrower') this.flameBurst(b.x, b.y);
    else {
      const tracer = this.add.graphics().setDepth(100002);
      tracer.lineStyle(3, 0xfff080, 1).lineBetween(this.pos.x, this.pos.y - 8, b.x, b.y - 12);
      this.mainOnly(tracer);
      this.tweens.add({ targets: tracer, alpha: 0, duration: 120, onComplete: () => tracer.destroy() });
    }
    b.sprite.setTintFill(w === 'flamethrower' ? 0xffa040 : 0xffffff);
    this.time.delayedCall(70, () => b.sprite.active && !b.defeated && b.sprite.clearTint());
    const txt = this.add
      .text(b.x + (rand() - 0.5) * 20, b.y - 40, `-${damage}`, { fontFamily: FONT, fontSize: '20px', color: '#ff5050', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(100003);
    this.mainOnly(txt);
    this.tweens.add({ targets: txt, y: b.y - 70, alpha: 0, duration: 600, onComplete: () => txt.destroy() });
    if (b.hp <= 0) this.defeatBoss();
    this.emitHud();
  }

  private defeatBoss() {
    const b = this.boss!;
    b.defeated = true;
    this.bossActive = false;
    b.sprite.setAngle(90).setTint(0x9a9aa8);
    b.path = [];
    const ko = this.add.text(b.x, b.y - 40, 'K.O.', { fontFamily: FONT, fontSize: '28px', color: '#ffe066', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5).setDepth(100003);
    this.mainOnly(ko);
    this.tweens.add({ targets: ko, scale: 1.3, yoyo: true, repeat: 3, duration: 250 });
    this.projectiles.forEach((p) => p.sprite.destroy());
    this.projectiles = [];
    if (b.kind !== 'snute') this.unlockDoors();
    // Drop the prize on a free tile so it doesn't hide under another valuable.
    const occupied = new Uint8Array(this.gm.blocked);
    for (const it of this.items) occupied[tileOf(it.y) * W + tileOf(it.x)] = 1;
    const drop = nearestWalkable(occupied, tileOf(b.x), tileOf(b.y + TILE)) ?? { x: tileOf(b.x), y: tileOf(b.y) };
    this.items.push(this.makeItem(BOSSES[b.kind].drop, center(drop.x), center(drop.y)));
    sfx.escape();
    bus.emit('toast', { markus: 'bossDefeated', vivaan: 'bossDefeatedVivaan', snute: 'bossDefeatedSnute' }[b.kind]);
  }

  private hurt(damage: number) {
    if (this.hurtCooldown > 0) return;
    this.hurtCooldown = 0.8;
    this.playerHp = Math.max(0, this.playerHp - damage);
    sfx.hurt();
    this.player.setTintFill(0xff4040);
    this.time.delayedCall(120, () => this.refreshPlayerLook());
    this.cameras.main.shake(120, 0.006);
    if (this.playerHp <= 0) {
      bus.emit('toast', 'bossWon', { name: BOSSES[this.boss!.kind].name });
      this.endRun('caught');
    }
    this.emitHud();
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b || b.defeated || !this.bossActive) return;
    if (b.grace > 0) {
      b.grace -= dt;
      return;
    }
    const st = BOSSES[b.kind];

    const hunting = !this.invisible;
    b.repathIn -= dt;
    if (hunting && b.repathIn <= 0) {
      b.repathIn = 0.4;
      const to = { ...this.pos };
      if (clearLine(this.gm.blocked, b, to, 12)) b.path = [to];
      else {
        const tiles = findPath(this.gm.blocked, tileOf(b.x), tileOf(b.y), tileOf(to.x), tileOf(to.y), 1500);
        b.path = tiles ? smoothPath(this.gm.blocked, b, tiles, 12) : [];
      }
    }
    const before = b.x;
    const moving = hunting && this.moveAlong(b, b.path, st.speed, dt);
    if (Math.abs(b.x - before) > 0.05) b.sprite.setFlipX(b.x < before);
    b.walkT += moving ? dt : 0;
    const bob = moving ? -Math.abs(Math.sin(b.walkT * 10)) * 4 : 0;
    b.sprite.setPosition(b.x, b.y + bob).setDepth(b.y);
    b.shadow.setPosition(b.x, b.y + 18).setDepth(b.y - 1);

    if (hunting && Math.hypot(b.x - this.pos.x, b.y - this.pos.y) < 12 + 10 * st.scale) {
      if (b.kind === 'snute') sfx.bark();
      this.hurt(st.contactDamage);
    }
    if (this.ended) return;

    // Markus throws Gengar and Mimikyu cards, Vivaan throws sushi.
    b.throwIn -= dt;
    if (hunting && st.throwEvery > 0 && b.throwIn <= 0) {
      b.throwIn = st.throwEvery;
      const a = Math.atan2(this.pos.y - (b.y - 10), this.pos.x - b.x);
      const tex = st.projectiles[b.throwCount++ % st.projectiles.length];
      const sprite = this.add.image(b.x, b.y - 10, tex).setDepth(100000);
      this.mainOnly(sprite);
      this.projectiles.push({ x: b.x, y: b.y - 10, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, life: 3, sprite, damage: st.throwDamage });
    }

    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.sprite.setPosition(p.x, p.y).setAngle(p.sprite.angle + dt * 720);
      const tx = tileOf(p.x);
      const ty = tileOf(p.y);
      const wall = tx < 0 || ty < 0 || tx >= W || ty >= H || this.gm.sightBlocked[ty * W + tx];
      if (!this.invisible && Math.hypot(p.x - this.pos.x, p.y - (this.pos.y - 6)) < 14) {
        p.life = 0;
        this.hurt(p.damage);
        if (this.ended) return;
      }
      if (wall) p.life = 0;
      if (p.life <= 0) p.sprite.destroy();
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }

  // ------------------------------------------------------------ guards

  private canSee(g: Guard): boolean {
    if (this.invisible || this.disguised || g.forgetLeft > 0) return false;
    const dx = this.pos.x - g.x;
    const dy = this.pos.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d > this.stats.viewRange * TILE) return false;
    if (d > TILE * 1.2) {
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - g.facing));
      if (diff > Phaser.Math.DegToRad(this.stats.viewAngle / 2)) return false;
    }
    return lineOfSight(this.gm.sightBlocked, tileOf(g.x), tileOf(g.y), tileOf(this.pos.x), tileOf(this.pos.y));
  }

  private startSearch(g: Guard, at: Pt) {
    if (g.stunLeft > 0) return;
    g.state = 'search';
    g.lastKnown = at;
    g.searchLeft = this.stats.giveUp;
    g.icon.setText('?');
    this.pathGuard(g, at);
  }

  private pathGuard(g: Guard, to: Pt) {
    const gm = this.gm;
    if (clearLine(gm.blocked, g, to, RADIUS)) {
      g.path = [to];
      return;
    }
    const tiles = findPath(gm.blocked, tileOf(g.x), tileOf(g.y), tileOf(to.x), tileOf(to.y), 2500);
    g.path = tiles ? smoothPath(gm.blocked, g, tiles, RADIUS, gm.walkable(tileOf(to.x), tileOf(to.y)) ? to : undefined) : [];
  }

  private pickPatrolTarget(g: Guard) {
    const gm = this.gm;
    const ez = gm.exitZone;
    for (let tries = 0; tries < 20; tries++) {
      const tx = tileOf(g.x) + Math.round((rand() - 0.5) * 24);
      const ty = tileOf(g.y) + Math.round((rand() - 0.5) * 24);
      if (!gm.walkable(tx, ty)) continue;
      if (tx >= ez.x0 - 2 && tx <= ez.x1 + 2 && ty >= ez.y0 - 2) continue;
      const room = gm.roomAt(tx, ty);
      if (this.world === 'w2' && room === gm.sleeperRoom) continue;
      if (room === 'village' || room === 'cabin') continue;
      const tiles = findPath(gm.blocked, tileOf(g.x), tileOf(g.y), tx, ty, 1500);
      if (!tiles || tiles.length < 3) continue;
      g.path = smoothPath(gm.blocked, g, tiles, RADIUS);
      return;
    }
    g.pauseLeft = 1;
  }

  private alertOthers(src: Guard) {
    if (!this.stats.alertRadius) return;
    for (const g of this.guards) {
      if (g === src || g.state === 'chase') continue;
      if (Math.hypot(g.x - src.x, g.y - src.y) <= this.stats.alertRadius * TILE) this.startSearch(g, { ...this.pos });
    }
  }

  private updateGuards(dt: number) {
    const s = this.stats;
    for (const g of this.guards) {
      if (g.stunLeft > 0) {
        g.stunLeft -= dt;
        g.sprite.setAngle(Math.sin(this.time.now / 80) * 12);
        if (g.stunLeft <= 0) {
          g.stunLeft = 0;
          g.icon.setText('');
          g.sprite.setAngle(0).clearTint();
          g.pauseLeft = 0.5;
        }
        continue;
      }

      if (g.forgetLeft > 0) {
        g.forgetLeft -= dt;
        if (g.forgetLeft <= 0) g.icon.setText('');
      }
      const sees = this.canSee(g);
      if (sees) {
        if (g.state !== 'chase') {
          if (this.level === 'easy') {
            g.icon.setText('VOFF!');
            sfx.bark();
          } else {
            g.icon.setText('!');
            if (g.state === 'patrol') sfx.spotted();
          }
          g.state = 'chase';
          g.repathIn = 0;
          this.alertOthers(g);
        }
        g.lastKnown = { ...this.pos };
      } else if (g.state === 'chase') {
        this.startSearch(g, g.lastKnown);
      }

      const before = { x: g.x, y: g.y };
      let speed = s.patrolSpeed;
      if (g.state === 'chase') {
        speed = s.chaseSpeed;
        g.repathIn -= dt;
        if (g.repathIn <= 0) {
          g.repathIn = 0.35;
          this.pathGuard(g, { ...this.pos });
        }
      } else if (g.state === 'search') {
        speed = s.chaseSpeed * 0.85;
        if (!g.path.length) {
          g.searchLeft -= dt;
          g.facing += dt * 3;
          if (g.searchLeft <= 0) {
            g.state = 'patrol';
            g.icon.setText('');
            g.pauseLeft = 0.5;
          }
        }
      } else if (!g.path.length) {
        g.pauseLeft -= dt;
        g.facing = g.lookBase + Math.sin(this.time.now / 600 + g.walkT) * 0.9;
        if (g.pauseLeft <= 0) {
          this.pickPatrolTarget(g);
          g.pauseLeft = 0.5 + rand() * 2;
        }
      }

      g.moving = this.moveAlong(g, g.path, speed, dt);
      const mdx = g.x - before.x;
      const mdy = g.y - before.y;
      if (g.moving && Math.hypot(mdx, mdy) > 0.01) {
        const target = Math.atan2(mdy, mdx);
        g.facing = Phaser.Math.Angle.RotateTo(g.facing, target, dt * 10);
        g.lookBase = g.facing;
        if (Math.abs(mdx) > 0.05) g.sprite.setFlipX(mdx < 0);
      }
      g.walkT += g.moving ? dt : 0;
      const bob = g.moving ? -Math.abs(Math.sin(g.walkT * 12)) * 2.5 : 0;
      g.sprite.setPosition(g.x, g.y + bob).setDepth(g.y);
      g.shadow.setPosition(g.x, g.y + 12).setDepth(g.y - 1);
      g.icon.setPosition(g.x, g.y - 34);
      g.marker.setPosition(g.x, g.y);

      if (!this.invisible && !this.disguised && g.forgetLeft <= 0 && Math.hypot(g.x - this.pos.x, g.y - this.pos.y) < 20) {
        g.icon.setText(this.level === 'easy' ? 'VOFF!' : '!');
        return this.endRun('caught');
      }
    }
  }

  // ------------------------------------------------------------ drawing

  private drawOverlay() {
    const view = this.cameras.main.worldView;
    const c = this.cones;
    c.clear();
    const range = this.stats.viewRange * TILE;
    const half = Phaser.Math.DegToRad(this.stats.viewAngle / 2);
    for (const g of this.guards) {
      if (g.stunLeft > 0) continue;
      if (g.x < view.x - range || g.x > view.right + range || g.y < view.y - range || g.y > view.bottom + range) continue;
      const color = g.state === 'chase' ? 0xff3030 : g.state === 'search' ? 0xffa030 : 0xfff0a0;
      c.fillStyle(color, g.state === 'chase' ? 0.22 : 0.13);
      c.slice(g.x, g.y, range, g.facing - half, g.facing + half, false);
      c.fillPath();
    }

    const o = this.overlay;
    o.clear();
    // Steal progress bar above the thief.
    if (this.stealProgress > 0) {
      const w = 34;
      o.fillStyle(0x000000, 0.7).fillRect(this.pos.x - w / 2 - 1, this.pos.y - 36, w + 2, 7);
      o.fillStyle(0xe8c038, 1).fillRect(this.pos.x - w / 2, this.pos.y - 35, (w * this.stealProgress) / STEAL_SECONDS, 5);
    }
    // The sleeper's waking meter.
    if (this.noise > 0 && this.awakeLeft <= 0 && !this.sleeperWoken) {
      const w = 36;
      const sp = this.sleeperPos;
      o.fillStyle(0x000000, 0.7).fillRect(sp.x - w / 2 - 1, sp.y - 30, w + 2, 7);
      o.fillStyle(0xe03030, 1).fillRect(sp.x - w / 2, sp.y - 29, (w * Math.min(this.noise, 2.5)) / 2.5, 5);
    }
    // Boss health bar over Markus.
    const b = this.boss;
    if (b && this.bossActive) {
      const w = 60;
      o.fillStyle(0x000000, 0.75).fillRect(b.x - w / 2 - 1, b.y - 58, w + 2, 8);
      o.fillStyle(0xd02040, 1).fillRect(b.x - w / 2, b.y - 57, (w * b.hp) / BOSSES[b.kind].hp, 6);
    }
    // Arrow pointing back to the getaway once you carry loot.
    if (this.loot > 0 && !this.inExit(this.pos.x, this.pos.y)) {
      const ez = this.gm.exitZone;
      const ex = center(Math.round((ez.x0 + ez.x1) / 2));
      const ey = center(Math.round((ez.y0 + ez.y1) / 2));
      const a = Math.atan2(ey - this.pos.y, ex - this.pos.x);
      const r = 42;
      const ax = this.pos.x + Math.cos(a) * r;
      const ay = this.pos.y + Math.sin(a) * r;
      o.fillStyle(0xe8c038, 0.9);
      o.fillTriangle(
        ax + Math.cos(a) * 9, ay + Math.sin(a) * 9,
        ax + Math.cos(a + 2.4) * 7, ay + Math.sin(a + 2.4) * 7,
        ax + Math.cos(a - 2.4) * 7, ay + Math.sin(a - 2.4) * 7,
      );
    }
  }

  // ------------------------------------------------------------ end

  private endRun(reason: EndReason) {
    if (this.ended) return;
    this.ended = true;
    this.emitHud();
    const items = { ...this.stolen };
    const finish = () => bus.emit('run-end', { reason, items, loot: reason === 'escaped' ? this.loot : 0 });
    if (reason === 'escaped') {
      sfx.escape();
      this.time.delayedCall(500, finish);
    } else if (reason === 'quit') {
      finish();
    } else {
      sfx.caught();
      this.player.setTint(0xff6060);
      this.cameras.main.shake(300, 0.01);
      this.time.delayedCall(1200, finish);
    }
  }
}
