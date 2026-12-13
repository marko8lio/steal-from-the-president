import Phaser from 'phaser';
import { seeded, type Rng } from './rng';
import { T, TILE_COUNT, type Furniture, type FurnitureKind } from './map';
import type { ItemType } from './config';

/** Every art pixel is drawn as a SxS block, giving a chunky 16px-per-tile look at 32px tiles. */
const S = 2;
const ART = 16;

class Pen {
  constructor(
    public ctx: CanvasRenderingContext2D,
    public ox = 0,
    public oy = 0,
  ) {}
  rect(x: number, y: number, w: number, h: number, c: string) {
    this.ctx.fillStyle = c;
    this.ctx.fillRect((this.ox + x) * S, (this.oy + y) * S, w * S, h * S);
  }
  pix(x: number, y: number, c: string) {
    this.rect(x, y, 1, 1, c);
  }
  /** Pixel-art filled ellipse. */
  oval(cx: number, cy: number, rx: number, ry: number, c: string) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.pix(x, y, c);
      }
  }
  sprite(rows: string[], pal: Record<string, string>, x = 0, y = 0) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = pal[row[i]];
        if (c) this.pix(x + i, y + j, c);
      }
    });
  }
}

function makeCanvas(scene: Phaser.Scene, key: string, wArt: number, hArt: number, draw: (p: Pen) => void) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, wArt * S, hArt * S)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(new Pen(ctx));
  tex.refresh();
}

const shade = (rng: Rng, colors: string[]) => colors[Math.floor(rng() * colors.length)];

// ---------------------------------------------------------------- tiles

type TileDraw = (p: Pen, rng: Rng) => void;

const noiseFill = (colors: string[], p: Pen, rng: Rng) => {
  for (let y = 0; y < ART; y++) for (let x = 0; x < ART; x++) p.pix(x, y, shade(rng, colors));
};

const grass: TileDraw = (p, rng) => {
  noiseFill(['#4a7a32', '#4a7a32', '#4f8036', '#44712d'], p, rng);
  for (let i = 0; i < 6; i++) p.pix(Math.floor(rng() * 16), Math.floor(rng() * 16), '#5f9440');
};

const TILE_DRAW: Record<T, TileDraw> = {
  [T.Grass]: grass,
  [T.Grass2]: (p, rng) => {
    grass(p, rng);
    const flowers = ['#e8d36a', '#d06a6a', '#e8e8f0'];
    for (let i = 0; i < 3; i++) {
      const x = 2 + Math.floor(rng() * 12);
      const y = 2 + Math.floor(rng() * 12);
      const c = shade(rng, flowers);
      p.pix(x, y - 1, c);
      p.pix(x - 1, y, c);
      p.pix(x + 1, y, c);
      p.pix(x, y + 1, c);
      p.pix(x, y, '#f0c040');
    }
  },
  [T.Wall]: (p, rng) => {
    p.rect(0, 0, 16, 16, '#45403c');
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 4 : 0;
      for (let x = off - 8; x < 16; x += 8) {
        const x0 = Math.max(0, x);
        const x1 = Math.min(16, x + 7);
        if (x1 <= x0) continue;
        p.rect(x0, row * 4, x1 - x0, 3, shade(rng, ['#6e6862', '#76706a', '#68625c', '#7c766e']));
        p.rect(x0, row * 4, x1 - x0, 1, '#8a847c');
      }
    }
  },
  [T.Wood]: (p, rng) => {
    for (let row = 0; row < 4; row++) {
      p.rect(0, row * 4, 16, 4, shade(rng, ['#8a5a32', '#80542e', '#946236']));
      p.rect(0, row * 4 + 3, 16, 1, '#5e3b1f');
      p.pix(((row * 7) % 14) + 1, row * 4 + 3, '#4a2e17');
      p.rect(row % 2 ? 4 : 11, row * 4, 1, 3, '#5e3b1f');
    }
  },
  [T.Carpet]: (p) => {
    p.rect(0, 0, 16, 16, '#7d2430');
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.abs(x - 7.5) + Math.abs(y - 7.5);
        if (Math.round(d) === 7) p.pix(x, y, '#93303d');
        if (Math.round(d) === 3) p.pix(x, y, '#c9a24a');
      }
  },
  [T.Kitchen]: (p, rng) => {
    for (let by = 0; by < 2; by++)
      for (let bx = 0; bx < 2; bx++) {
        p.rect(bx * 8, by * 8, 8, 8, (bx + by) % 2 ? '#b0a080' : '#c2b290');
        p.pix(bx * 8 + 1 + Math.floor(rng() * 6), by * 8 + 1 + Math.floor(rng() * 6), '#a39372');
      }
    p.rect(0, 0, 16, 1, '#8f8062');
    p.rect(0, 0, 1, 16, '#8f8062');
    p.rect(0, 8, 16, 1, '#8f8062');
    p.rect(8, 0, 1, 16, '#8f8062');
  },
  [T.Bath]: (p) => {
    for (let by = 0; by < 4; by++)
      for (let bx = 0; bx < 4; bx++) p.rect(bx * 4, by * 4, 4, 4, (bx + by) % 2 ? '#9fb8c4' : '#b4cad4');
    for (let i = 0; i < 16; i += 4) {
      p.rect(i, 0, 1, 16, '#7e98a4');
      p.rect(0, i, 16, 1, '#7e98a4');
    }
  },
  [T.Vault]: (p, rng) => {
    noiseFill(['#37333d', '#3d3944', '#332f38'], p, rng);
    p.rect(0, 0, 16, 1, '#26232b');
    p.rect(0, 0, 1, 16, '#26232b');
    for (let i = 0; i < 3; i++) p.pix(Math.floor(rng() * 16), Math.floor(rng() * 16), '#c9a24a');
  },
  [T.Deck]: (p, rng) => {
    for (let by = 0; by < 2; by++)
      for (let bx = 0; bx < 2; bx++) {
        p.rect(bx * 8, by * 8, 8, 8, shade(rng, ['#c2ae86', '#baa67e', '#c8b48c']));
        p.rect(bx * 8, by * 8, 8, 1, '#a8946c');
        p.rect(bx * 8, by * 8, 1, 8, '#a8946c');
      }
  },
  [T.Water]: (p, rng) => {
    noiseFill(['#2f6f9f', '#2c6a98', '#3274a4'], p, rng);
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(rng() * 12);
      const y = 2 + i * 5;
      p.rect(x, y, 4, 1, '#5fa8d8');
    }
  },
  [T.Path]: (p, rng) => {
    p.rect(0, 0, 16, 16, '#6b6458');
    for (let by = 0; by < 4; by++)
      for (let bx = 0; bx < 4; bx++) {
        const ox = by % 2 ? 2 : 0;
        p.rect((bx * 4 + ox) % 16, by * 4, 3, 3, shade(rng, ['#9a9284', '#8d8577', '#a39b8c']));
      }
  },
  [T.Door]: (p) => {
    p.rect(0, 0, 16, 16, '#a0703c');
    for (let x = 0; x < 16; x += 4) p.rect(x, 0, 1, 16, '#7a5228');
    p.rect(0, 3, 16, 2, '#4a4a52');
    p.rect(0, 11, 16, 2, '#4a4a52');
  },
  [T.VaultDoor]: (p) => {
    p.rect(0, 0, 16, 16, '#5a5e66');
    p.rect(0, 0, 16, 1, '#3c3f45');
    p.rect(0, 15, 16, 1, '#3c3f45');
    for (let x = 2; x < 16; x += 4)
      for (let y = 2; y < 16; y += 4) p.pix(x, y, '#c9a24a');
    p.rect(7, 0, 2, 16, '#46494f');
  },
  [T.Hedge]: (p, rng) => {
    noiseFill(['#2d5222', '#28491e', '#335c27', '#22401a'], p, rng);
    for (let i = 0; i < 8; i++) p.pix(Math.floor(rng() * 16), Math.floor(rng() * 16), '#447a34');
  },
  [T.Parquet]: (p) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const band = Math.floor((x + y) / 4) % 2;
        const vert = Math.floor(x / 4 + y / 4) % 2;
        p.pix(x, y, band ? (vert ? '#9a6a3a' : '#8e6034') : vert ? '#86592f' : '#7c522b');
      }
  },
  [T.ModernWall]: (p) => {
    p.rect(0, 0, 16, 16, '#d8d4cc');
    p.rect(0, 0, 16, 1, '#ece8e0');
    p.rect(0, 15, 16, 1, '#b8b4ac');
    p.rect(0, 7, 16, 1, '#c8c4bc');
  },
  [T.Laminate]: (p, rng) => {
    for (let row = 0; row < 4; row++) {
      p.rect(0, row * 4, 16, 4, shade(rng, ['#d2a878', '#c89e6e', '#d8b080']));
      p.rect(0, row * 4 + 3, 16, 1, '#b08658');
      p.rect(row % 2 ? 5 : 12, row * 4, 1, 3, '#b08658');
    }
  },
  [T.WhiteTile]: (p) => {
    p.rect(0, 0, 16, 16, '#eceef0');
    p.rect(0, 0, 16, 1, '#c4c8cc');
    p.rect(0, 0, 1, 16, '#c4c8cc');
    p.rect(0, 8, 16, 1, '#d4d8dc');
    p.rect(8, 0, 1, 16, '#d4d8dc');
  },
  [T.GreyCarpet]: (p, rng) => noiseFill(['#6a7488', '#66708a', '#6e788c', '#626c82'], p, rng),
  [T.GamingFloor]: (p) => {
    p.rect(0, 0, 16, 16, '#1c1a26');
    p.rect(0, 0, 16, 1, '#2e2448');
    p.rect(0, 0, 1, 16, '#1e3440');
    p.pix(0, 0, '#7a3ad8');
  },
  [T.Concrete]: (p, rng) => {
    noiseFill(['#9a9a96', '#a2a29e', '#94948f'], p, rng);
    p.rect(0, 15, 16, 1, '#7c7c78');
  },
  [T.ModernDoor]: (p) => {
    p.rect(0, 0, 16, 16, '#e8e4dc');
    p.rect(0, 0, 16, 1, '#b8b4ac');
    p.rect(0, 15, 16, 1, '#b8b4ac');
  },
  [T.Snow]: (p, rng) => {
    noiseFill(['#eef2f8', '#e6ecf4', '#f4f7fb', '#e2e8f2'], p, rng);
    for (let i = 0; i < 3; i++) p.pix(Math.floor(rng() * 16), Math.floor(rng() * 16), '#cdd8e8');
  },
  [T.Hay]: (p, rng) => {
    noiseFill(['#c8a450', '#d4b060', '#bc9844', '#dcbc6c'], p, rng);
    for (let i = 0; i < 6; i++) p.rect(Math.floor(rng() * 13), Math.floor(rng() * 16), 3, 1, '#a88838');
  },
  [T.LogWall]: (p, rng) => {
    for (let row = 0; row < 4; row++) {
      p.rect(0, row * 4, 16, 4, shade(rng, ['#7a4a26', '#6e4222', '#84522a']));
      p.rect(0, row * 4, 16, 1, '#9a6434');
      p.rect(0, row * 4 + 3, 16, 1, '#4a2a14');
    }
    p.rect(0, 0, 16, 2, '#f4f7fb'); // snow on top
  },
  [T.Marble]: (p, rng) => {
    for (let by = 0; by < 2; by++)
      for (let bx = 0; bx < 2; bx++) p.rect(bx * 8, by * 8, 8, 8, (bx + by) % 2 ? '#e4e0d8' : '#f2efe8');
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(rng() * 14);
      const y = Math.floor(rng() * 15);
      p.rect(x, y, 2, 1, '#c8c2b6');
    }
    p.rect(0, 0, 16, 1, '#d0cabe');
    p.rect(0, 0, 1, 16, '#d0cabe');
  },
  [T.Ice]: (p, rng) => {
    noiseFill(['#b8dcf0', '#c4e4f6', '#acd4ec'], p, rng);
    for (let i = 0; i < 2; i++) {
      const x = Math.floor(rng() * 10);
      p.rect(x, 3 + i * 7, 5, 1, '#e8f6ff');
    }
  },
};

// ---------------------------------------------------------------- characters

const OUTLINE = '#1a1418';

const THIEF = [
  '................',
  '.....kkkkkk.....',
  '....khHHHHhk....',
  '...khHhhhhHhk...',
  '...khhhhhhhhk...',
  '...khmemmemhk...',
  '...khsssssshk...',
  '....kkcccckbBk..',
  '...kcccHccckbBBk',
  '..kccccccccckbBk',
  '..kscccccccskBBk',
  '...kcccccccckkk.',
  '...kcccckcccck..',
  '....kffk..kffk..',
  '....kffk..kffk..',
  '....kkkk..kkkk..',
];
const THIEF_PAL = {
  k: OUTLINE,
  h: '#3b3550',
  H: '#544c70',
  s: '#e0b088',
  m: '#16131c',
  e: '#f4f4f4',
  c: '#2c2840',
  b: '#b8975e',
  B: '#8a6d3f',
  f: '#4a3420',
};

/** Snute, a Danish-Swedish farmdog: white with black and tan patches. */
const DOG = [
  '................',
  '................',
  '................',
  '...........kk...',
  '..........kBbk..',
  '..........kBWWk.',
  '.k........kWWeWk',
  'kWk.......kbWWWn',
  '.kWkkkkkkkkWWWk.',
  '..kWWWBBBWWWWk..',
  '..kWWBBBBWWWWk..',
  '..kWWWWWWWWWWk..',
  '..kWkkWkkkWkkWk.',
  '..kWk.kWk.kWkWk.',
  '..kkk.kkk.kkkkk.',
  '................',
];
const DOG_PAL = { k: OUTLINE, W: '#f4f2ec', B: '#24201e', b: '#b8743a', e: OUTLINE, n: OUTLINE };

/** Silas: tall, brown hair, sunglasses, earring in his right ear, blue tee, black jeans. */
const SILAS = [
  '................',
  '.....kkkkkk.....',
  '....khHHHhhk....',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kgggGggggk...',
  '...essssssssk...',
  '....kssmmssk....',
  '...kttTTTTttk...',
  '..kstttTTtttsk..',
  '..ksttttttttsk..',
  '...kjjjjjjjjk...',
  '...kjjJkkJjjk...',
  '...kjjk..kjjk...',
  '...kffk..kffk...',
  '...kkkk..kkkk...',
];
const SILAS_PAL = {
  k: OUTLINE,
  h: '#6a4426',
  H: '#8a5a34',
  s: '#f0c8a0',
  g: '#101014',
  G: '#5a6a8a',
  e: '#f0c840',
  m: '#c07060',
  t: '#2f6ad0',
  T: '#4a86e8',
  j: '#22222a',
  J: '#3a3a46',
  f: '#e8e8e8',
};

/** Markus: long-ish blond hair, green-blue eyes, fluffy white jacket, green trousers, Adidas shoes. */
const MARKUS = [
  '................',
  '....kkkkkkk.....',
  '...kyYYYYyyk....',
  '..kyyyyyyyyyk...',
  '..kyysssssyyk...',
  '..kysesssesyk...',
  '..kysssssssyk...',
  '..kyyssmssyyk...',
  '.kFwwwWwwwwFk...',
  'kFwwwwWwwwwwFk..',
  'kFswwwWwwwwsFk..',
  '.kFFFFFFFFFFk...',
  '..kppPppPppk....',
  '..kppk..kppk....',
  '..kabk..kbak....',
  '..kkkk..kkkk....',
];
const MARKUS_PAL = {
  k: OUTLINE,
  y: '#f0d070',
  Y: '#fff0a0',
  s: '#f4d0b0',
  e: '#3aa0a0',
  m: '#c07060',
  w: '#f4f4f4',
  W: '#d8d8e0',
  F: '#ffffff',
  p: '#3a7a3a',
  P: '#4a9a4a',
  a: '#f8f8f8',
  b: '#1a1a1a',
};

const MARKUS_HEAD = [
  '................',
  '....kkkkkkk.....',
  '...kyYYYYyyk....',
  '..kyyyyyyyyyk...',
  '..kyysssssyyk...',
  '..kyszssszsyk...',
  '..kysssssssyk...',
  '..kyyssmssyyk...',
  '...kkssssskk....',
];

/** Vivaan: black hair, dark eyes, dark skin, dark blue sweater, green trousers. */
const VIVAAN = [
  '................',
  '.....kkkkkk.....',
  '....khhHhhhk....',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...ksessssesk...',
  '...kssssssssk...',
  '....kssmmssk....',
  '...kbbbBBbbbk...',
  '..kbbbbBBbbbbk..',
  '..ksbbbbbbbbsk..',
  '...kbbbbbbbbk...',
  '...kggGkkGggk...',
  '...kggk..kggk...',
  '...kffk..kffk...',
  '...kkkk..kkkk...',
];
const VIVAAN_PAL = {
  k: OUTLINE,
  h: '#141216',
  H: '#2e2a36',
  s: '#7a4e34',
  e: '#120c0c',
  m: '#4a2a20',
  b: '#1e2a5a',
  B: '#2c3c7a',
  g: '#2e6a34',
  G: '#3e8444',
  f: '#2a2a2a',
};

const VIVAAN_HEAD = [
  '................',
  '.....kkkkkk.....',
  '....khhHhhhk....',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kszsssszsk...',
  '...kssssssssk...',
  '....kssmmssk....',
  '.....kkkkkk.....',
];

// ---------------------------------------------------------------- Christmas skins and elves

const SNOWMAN = [
  '................',
  '.....kkkkkk.....',
  '.....khhhhk.....',
  '....kkkkkkkk....',
  '.....kwwwwk.....',
  '....kwewwewk....',
  '....kwwoowwk....',
  '.....kwwwwk.....',
  '....krrrrrrk....',
  '...kwwwrrwwwk...',
  '..kwwwwbwwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwbwwwwwk..',
  '...kwwwwwwwwk...',
  '....kkkkkkkk....',
  '................',
];
const SNOWMAN_PAL = { k: OUTLINE, h: '#2a2a30', w: '#f4f7fb', e: OUTLINE, o: '#f08a20', r: '#d02030', b: '#2a2a30' };

const PRESENT = [
  '................',
  '.....kk..kk.....',
  '....kyykkyyk....',
  '.....kkyykk.....',
  '..kkkkkyykkkkk..',
  '..krrrryyrrrrk..',
  '..krerryyrrerk..',
  '..krrrryyrrrrk..',
  '..kyyyyyyyyyyk..',
  '..krrrryyrrrrk..',
  '..krrrryyrrrrk..',
  '..krrrryyrrrrk..',
  '..kkkkkkkkkkkk..',
  '....kfk..kfk....',
  '....kkk..kkk....',
  '................',
];
const PRESENT_PAL = { k: OUTLINE, y: '#f0d040', r: '#d02040', e: OUTLINE, f: '#2a2a30' };

const SANTA = [
  '...........kk...',
  '.....kkkkkkwwk..',
  '....krrrrrrk....',
  '...kwwwwwwwwk...',
  '...ksessssesk...',
  '...kssssssssk...',
  '...kwwwwwwwwk...',
  '....kwwwwwwk....',
  '..krrrwwwwrrrk..',
  '.krrrrrrrrrrrrk.',
  '.ksrbbbybbbbrsk.',
  '..krrrrrrrrrrk..',
  '..krrrrkkrrrrk..',
  '...kbbk..kbbk...',
  '...kkkk..kkkk...',
  '................',
];
const SANTA_PAL = { k: OUTLINE, r: '#d02030', w: '#f4f4f4', s: '#f0c8a0', e: OUTLINE, b: '#1a1a1e', y: '#e8c038' };

const ELF = [
  '.......k........',
  '......kgk.......',
  '.....kgggk......',
  '....kgggggk.....',
  '...kWWWWWWWk....',
  '..sksssssssks...',
  '...ksesssesk....',
  '...kssmmmssk....',
  '....kkkkkkk.....',
  '...kgggyggggk...',
  '..ksgggyggggsk..',
  '...kbbbybbbbk...',
  '...kggggggggk...',
  '...krrk..krrk...',
  '...kggk..kggk...',
  '...kkkk..kkkk...',
];
const ELF_PAL = { k: OUTLINE, g: '#2e8a3a', W: '#f4f4f4', s: '#f4d0b0', e: OUTLINE, m: '#c07060', y: '#e8c038', b: '#5a3a1e', r: '#d02030' };

/** Bank guard: navy uniform and cap with a gold badge. */
const BANKGUARD = [
  '................',
  '.....kkkkkk.....',
  '....kccccccK....',
  '...kccccyccck...',
  '...kKKKKKKKKk...',
  '...khsssssshk...',
  '...ksessssesk...',
  '....kssmmssk....',
  '...kuuuwwuuuk...',
  '..kuuuuwwuyuuk..',
  '..ksuuuwwuuusk..',
  '...kbbbbbbbbk...',
  '...knnnkknnnk...',
  '...knnk..knnk...',
  '...kffk..kffk...',
  '...kkkk..kkkk...',
];
const BANKGUARD_PAL = {
  k: OUTLINE, c: '#1e2a4a', K: '#10182e', y: '#e8c038', h: '#4a3020', s: '#f0c8a0', e: OUTLINE, m: '#c07060',
  u: '#24345e', w: '#e8e8f0', b: '#1a1a1e', n: '#1e2a4a', f: '#101014',
};

const REINDEER = [
  '..k.k....k.k....',
  '..kbk....kbk....',
  '...kbk..kbk.....',
  '....kbkkbk......',
  '....kddddk......',
  '...kddddddk.....',
  '...kdeddedk.....',
  '...kddddddk.....',
  '....kddrrk......',
  '...kddddddk.....',
  '..kdddwwdddk....',
  '..kdddwwdddk....',
  '...kddddddk.....',
  '...kdk..kdk.....',
  '...kkk..kkk.....',
  '................',
];
const REINDEER_PAL = { k: OUTLINE, b: '#6a4426', d: '#9a6a3a', e: OUTLINE, r: '#e02020', w: '#e8d8c0' };

const GINGERBREAD = [
  '................',
  '.....kkkkkk.....',
  '....kggggggk....',
  '...kgeggggegk...',
  '...kggggggggk...',
  '...kggwwwwggk...',
  '....kggggggk....',
  '..kkkggrrgggkk..',
  '.kggggggggggggk.',
  '.kgwgggwwgggwgk.',
  '..kkkggrrgggkk..',
  '....kggggggk....',
  '....kggkkggk....',
  '...kggk..kggk...',
  '...kkkk..kkkk...',
  '................',
];
const GINGERBREAD_PAL = { k: OUTLINE, g: '#b06a30', w: '#f4f4f4', e: OUTLINE, r: '#d02030' };

const NUTCRACKER = [
  '.....kkkkkk.....',
  '.....kbbbbk.....',
  '.....kbybbk.....',
  '....kkkkkkkk....',
  '....kssssssk....',
  '....ksessesk....',
  '....kwwwwwwk....',
  '....kwkkkkwk....',
  '...krrrrrrrrk...',
  '..ksrryyyyrrsk..',
  '..ksrrrrrrrrsk..',
  '...kbbbybbbbk...',
  '...kwwwkkwwwk...',
  '...kwwk..kwwk...',
  '...kbbk..kbbk...',
  '...kkkk..kkkk...',
];
const NUTCRACKER_PAL = { k: OUTLINE, b: '#1a1a2e', y: '#e8c038', s: '#f0c8a0', e: OUTLINE, w: '#f4f4f4', r: '#c02030' };

const PRO = [
  '......rr........',
  '.....krrk.......',
  '....kaAAAak.....',
  '...kaAAAAAak....',
  '...kaaaaaaak....',
  '...keeeeeeek..x.',
  '...kdaaaaadk..x.',
  '..kkkdddddkkk.x.',
  '.kAakTTTTTkaAkx.',
  '.kaakTyTyTkaakx.',
  '.kddkTTTTTkdkky.',
  '..kkktttttkkk...',
  '...kaaakaaak....',
  '...kaak.kaak....',
  '...kffk.kffk....',
  '...kkkk.kkkk....',
];
const PRO_PAL = {
  k: OUTLINE,
  r: '#c0303a',
  a: '#a8b0b8',
  A: '#d8dee4',
  d: '#6a7078',
  e: '#1a1418',
  T: '#2a4a8a',
  t: '#22407a',
  y: '#d8b040',
  f: '#3a3a44',
  x: '#e4eaf0',
};

const KING_HEAD = [
  '................',
  '...y...y...y....',
  '...yy.yyy.yy....',
  '...yyyyryyyy....',
  '...YYYYYYYYY....',
  '..ksssssssssk...',
  '..kszzssszzsk...',
  '..kssssnssssk...',
  '..kwssssssswk...',
  '..kwwwssswwwk...',
  '..kwwwwwwwwwk...',
  '...kwwwWwwwk....',
  '....kwwWwwk.....',
  '.....kwwwk......',
  '......kkk.......',
  '................',
];
const KING_PAL = {
  k: OUTLINE,
  y: '#e8c038',
  Y: '#b08a20',
  r: '#d02040',
  s: '#e8b890',
  n: '#d09070',
  w: '#f0f0f0',
  W: '#c8c8c8',
};

// ---------------------------------------------------------------- items

const ITEM_DRAW: Record<ItemType, (p: Pen) => void> = {
  diamond: (p) => {
    const k = OUTLINE;
    p.rect(5, 3, 6, 1, k);
    p.rect(4, 4, 8, 1, k);
    p.rect(3, 5, 10, 1, k);
    p.rect(5, 4, 6, 1, '#e8ffff');
    p.rect(4, 5, 8, 1, '#a8eefc');
    p.rect(3, 6, 10, 1, '#6fd6f0');
    for (let i = 0; i < 5; i++) {
      p.rect(3 + i, 7 + i, 10 - i * 2, 1, i % 2 ? '#2e9cc0' : '#4fc0e0');
      p.pix(2 + i, 6 + i, k);
      p.pix(13 - i, 6 + i, k);
    }
    p.pix(7, 12, k);
    p.pix(8, 12, k);
    p.pix(6, 4, '#ffffff');
  },
  brunost: (p) => {
    p.rect(2, 5, 12, 8, OUTLINE);
    p.rect(3, 6, 10, 6, '#a0561e');
    p.rect(3, 6, 10, 2, '#c47a3a');
    p.rect(3, 11, 10, 1, '#7e4012');
    p.rect(5, 8, 6, 2, '#e8d8b0');
    p.rect(6, 8, 1, 2, '#c03030');
  },
  ostehovel: (p) => {
    p.rect(2, 3, 7, 6, OUTLINE);
    p.rect(3, 4, 5, 4, '#d8dee4');
    p.rect(4, 5, 3, 1, '#7a8088');
    p.rect(5, 9, 2, 1, OUTLINE);
    p.rect(6, 9, 2, 5, OUTLINE);
    p.rect(7, 10, 1, 1, '#a0a8b0');
    p.rect(7, 11, 6, 3, OUTLINE);
    p.rect(8, 12, 4, 1, '#8a5a32');
  },
  fiskekaker: (p) => {
    for (const [x, y] of [
      [5, 10],
      [5, 7],
      [5, 4],
    ]) {
      p.oval(x + 3, y + 1.5, 5, 2.5, OUTLINE);
      p.oval(x + 3, y + 1.5, 4, 1.7, '#e8dcb8');
      p.rect(x, y + 1, 6, 1, '#d4c49c');
    }
  },
  brus: (p) => {
    p.rect(1, 6, 14, 9, OUTLINE);
    p.rect(2, 7, 12, 7, '#c0303a');
    p.rect(2, 10, 12, 1, '#901c24');
    for (let i = 0; i < 4; i++) {
      p.rect(3 + i * 3, 2, 2, 5, OUTLINE);
      p.rect(3 + i * 3, 3, 2, 3, i % 2 ? '#3a8a3a' : '#7a3a1a');
      p.rect(3 + i * 3, 2, 2, 1, '#e8c038');
    }
    p.rect(5, 11, 6, 2, '#f0f0f0');
  },
  krone: (p) => {
    p.oval(8, 8, 6, 6, OUTLINE);
    p.oval(8, 8, 5, 5, '#c8ccd0');
    p.oval(7.5, 7.5, 4, 4, '#dfe3e6');
    p.oval(8, 8, 1.6, 1.6, OUTLINE);
    p.pix(5, 5, '#ffffff');
  },
  pokemon: (p) => {
    p.rect(3, 1, 10, 14, OUTLINE);
    p.rect(4, 2, 8, 12, '#f0d040');
    p.rect(5, 3, 6, 5, '#5a90d0');
    p.oval(8, 5.5, 2.2, 2.2, '#f0f0f0');
    p.rect(6, 5, 4, 1, '#d03030');
    p.rect(6, 4, 4, 1, '#d03030');
    p.pix(8, 5, OUTLINE);
    p.rect(5, 9, 6, 1, '#a08020');
    p.rect(5, 11, 4, 1, '#a08020');
  },
  nintendo: (p) => {
    p.rect(0, 4, 16, 9, OUTLINE);
    p.rect(1, 5, 3, 7, '#e03c3c');
    p.rect(12, 5, 3, 7, '#3ab0e8');
    p.rect(4, 5, 8, 7, '#202428');
    p.rect(5, 6, 6, 5, '#4a7ab0');
    p.pix(2, 7, OUTLINE);
    p.pix(13, 9, OUTLINE);
    p.rect(6, 7, 2, 2, '#f0d040');
  },
  playstation: (p) => {
    p.rect(3, 0, 10, 16, OUTLINE);
    p.rect(4, 1, 3, 14, '#f4f4f8');
    p.rect(9, 1, 3, 14, '#f4f4f8');
    p.rect(7, 1, 2, 14, '#1a1a22');
    p.rect(7, 2, 2, 1, '#3a7aff');
    p.rect(7, 13, 2, 1, '#3a7aff');
    p.rect(4, 1, 1, 14, '#d8d8e0');
  },
  gta6: (p) => {
    p.rect(3, 0, 10, 16, OUTLINE);
    p.rect(4, 1, 8, 2, '#2a6ae0');
    p.rect(4, 3, 8, 4, '#ff9a40');
    p.rect(4, 7, 8, 4, '#ff6aa0');
    p.rect(4, 11, 8, 4, '#a04ad0');
    // "VI"
    p.pix(5, 6, '#fff');
    p.pix(5, 7, '#fff');
    p.pix(6, 8, '#fff');
    p.pix(6, 9, '#fff');
    p.pix(7, 7, '#fff');
    p.pix(7, 6, '#fff');
    p.rect(9, 6, 1, 4, '#fff');
  },
  mac: (p) => {
    p.rect(2, 2, 12, 9, OUTLINE);
    p.rect(3, 3, 10, 7, '#c8ccd0');
    p.rect(4, 4, 8, 5, '#5ab0f0');
    p.rect(4, 7, 8, 2, '#3a8ad0');
    p.rect(0, 11, 16, 3, OUTLINE);
    p.rect(1, 11, 14, 2, '#dfe3e6');
    p.rect(6, 11, 4, 1, '#b0b4b8');
  },
  pc: (p) => {
    p.rect(3, 0, 10, 16, OUTLINE);
    p.rect(4, 1, 8, 14, '#22222a');
    const fans: [number, string][] = [
      [4, '#ff40a0'],
      [8, '#40d0ff'],
      [12, '#a0ff40'],
    ];
    for (const [y, c] of fans) {
      p.oval(8, y, 2.6, 2.6, c);
      p.oval(8, y, 1.4, 1.4, '#22222a');
    }
    p.rect(4, 1, 1, 14, '#5a5a6a');
  },
  snute: (p) => p.sprite(DOG, DOG_PAL),
  bosscard: (p) => {
    const rainbow = ['#ff5050', '#ffb040', '#f0f050', '#50e070', '#50b0ff', '#b070ff'];
    for (let y = 0; y < 16; y++) p.rect(2, y, 12, 1, rainbow[y % rainbow.length]);
    p.rect(3, 1, 10, 14, OUTLINE);
    p.rect(4, 2, 4, 9, '#6a3aa0');
    p.rect(8, 2, 4, 9, '#f0d040');
    p.pix(5, 5, '#ff3030');
    p.pix(6, 5, '#ff3030');
    p.pix(9, 5, OUTLINE);
    p.pix(10, 5, OUTLINE);
    p.rect(5, 7, 2, 1, '#f0f0f0');
    p.rect(4, 11, 8, 3, '#e8e0c8');
    p.rect(5, 12, 6, 1, '#a08020');
  },
  backpack: (p) => {
    p.rect(3, 2, 10, 13, OUTLINE);
    p.rect(4, 3, 8, 11, '#d0602a');
    p.rect(4, 3, 8, 3, '#a84820');
    p.rect(5, 8, 6, 5, '#e88a40');
    p.rect(5, 8, 6, 1, '#a84820');
    p.rect(6, 1, 4, 2, OUTLINE);
    p.pix(7, 10, '#f0d040');
  },
  ipad: (p) => {
    p.rect(2, 1, 12, 14, OUTLINE);
    p.rect(3, 2, 10, 12, '#c8ccd0');
    p.rect(4, 3, 8, 10, '#3a5ad0');
    p.rect(4, 3, 8, 3, '#6a8af0');
    p.rect(5, 7, 2, 2, '#f0d040');
    p.rect(8, 7, 2, 2, '#40d080');
    p.rect(5, 10, 2, 2, '#ff6080');
  },
  phone: (p) => {
    p.rect(4, 0, 8, 16, OUTLINE);
    p.rect(5, 1, 6, 14, '#2a2a30');
    p.rect(5, 2, 6, 11, '#40c0f0');
    p.rect(5, 2, 6, 4, '#a060f0');
    p.rect(7, 14, 2, 1, '#8a8a92');
    p.pix(6, 3, '#ffffff');
  },
  sushi: (p) => {
    p.rect(0, 9, 16, 5, OUTLINE);
    p.rect(1, 10, 14, 3, '#2a2a2a');
    for (const x of [2, 9]) {
      p.rect(x, 4, 6, 6, OUTLINE);
      p.rect(x + 1, 6, 4, 3, '#f8f8f0');
      p.rect(x + 1, 5, 4, 2, '#ff7a4a');
      p.rect(x + 1, 5, 4, 1, '#ffa070');
      p.rect(x + 2, 7, 2, 1, '#1a3a1a');
    }
  },
  gomu: (p) => {
    // A purple fruit covered in swirls.
    p.oval(8, 9, 6.5, 6, OUTLINE);
    p.oval(8, 9, 5.5, 5, '#7a3ab8');
    for (const [x, y] of [[6, 7], [10, 8], [7, 11], [10, 12]]) {
      p.pix(x, y, '#c08af0');
      p.pix(x + 1, y, '#c08af0');
      p.pix(x + 1, y + 1, '#c08af0');
    }
    p.rect(7, 1, 2, 3, OUTLINE);
    p.rect(8, 2, 1, 2, '#3a7a2a');
    p.rect(9, 2, 3, 1, '#3a7a2a');
  },
  strawhat: (p) => {
    p.oval(8, 10, 7.5, 3.5, OUTLINE);
    p.oval(8, 10, 6.5, 2.5, '#f0d070');
    p.oval(8, 7, 4.5, 3.5, OUTLINE);
    p.oval(8, 7, 3.5, 2.5, '#f8e08a');
    p.rect(4, 8, 8, 2, '#d02020');
    p.pix(6, 6, '#ffffff');
  },
  vivaanchest: (p) => {
    p.rect(1, 4, 14, 11, OUTLINE);
    p.rect(2, 5, 12, 9, '#e0b830');
    p.rect(2, 5, 12, 3, '#f8e070');
    p.rect(2, 8, 12, 1, '#a07a10');
    p.rect(7, 7, 2, 4, OUTLINE);
    p.pix(7, 8, '#ff4060');
    for (const [x, y] of [[3, 3], [11, 2], [7, 2]]) p.pix(x, y, '#fff8d0');
  },
  cash: (p) => {
    p.oval(8, 10, 6, 5, OUTLINE);
    p.oval(8, 10, 5, 4, '#b8975e');
    p.rect(6, 3, 4, 3, OUTLINE);
    p.rect(7, 4, 2, 1, '#8a6d3f');
    p.rect(7, 8, 2, 5, '#3a8a3a');
    p.rect(6, 9, 4, 1, '#3a8a3a');
    p.rect(6, 11, 4, 1, '#3a8a3a');
  },
  watch: (p) => {
    p.rect(6, 0, 4, 16, OUTLINE);
    p.rect(7, 1, 2, 14, '#6a4426');
    p.oval(8, 8, 5, 5, OUTLINE);
    p.oval(8, 8, 4, 4, '#e0b830');
    p.oval(8, 8, 3, 3, '#f8f8f0');
    p.rect(8, 6, 1, 3, OUTLINE);
    p.rect(8, 8, 2, 1, OUTLINE);
  },
  goldbar: (p) => {
    for (const [x, y] of [[1, 9], [8, 9], [4, 4]]) {
      p.rect(x, y, 7, 5, OUTLINE);
      p.rect(x + 1, y + 1, 5, 3, '#e8c038');
      p.rect(x + 1, y + 1, 5, 1, '#fff0a0');
    }
  },
  candycane: (p) => {
    p.rect(5, 2, 6, 2, OUTLINE);
    p.rect(3, 3, 3, 3, OUTLINE);
    p.rect(10, 3, 3, 3, OUTLINE);
    p.rect(10, 5, 3, 10, OUTLINE);
    p.rect(6, 3, 4, 1, '#f4f4f4');
    p.rect(4, 4, 1, 1, '#d02030');
    p.rect(11, 4, 1, 1, '#f4f4f4');
    for (let y = 5; y < 14; y++) p.pix(11, y, y % 3 ? '#f4f4f4' : '#d02030');
    p.pix(7, 3, '#d02030');
  },
  gingerbread: (p) => {
    p.oval(8, 4, 3.5, 3.5, OUTLINE);
    p.oval(8, 4, 2.5, 2.5, '#b06a30');
    p.rect(4, 7, 8, 6, OUTLINE);
    p.rect(2, 8, 12, 2, OUTLINE);
    p.rect(5, 8, 6, 5, '#b06a30');
    p.rect(3, 8, 10, 1, '#b06a30');
    p.rect(4, 13, 3, 2, OUTLINE);
    p.rect(9, 13, 3, 2, OUTLINE);
    p.pix(7, 3, OUTLINE);
    p.pix(9, 3, OUTLINE);
    p.pix(8, 9, '#f4f4f4');
    p.pix(8, 11, '#f4f4f4');
  },
  gift: (p) => {
    p.rect(2, 5, 12, 10, OUTLINE);
    p.rect(3, 6, 10, 8, '#3a6ad0');
    p.rect(7, 6, 2, 8, '#f0d040');
    p.rect(3, 9, 10, 2, '#f0d040');
    p.rect(4, 2, 3, 3, OUTLINE);
    p.rect(9, 2, 3, 3, OUTLINE);
    p.pix(5, 3, '#f0d040');
    p.pix(10, 3, '#f0d040');
  },
  goldgift: (p) => {
    p.rect(2, 5, 12, 10, OUTLINE);
    p.rect(3, 6, 10, 8, '#e8c038');
    p.rect(3, 6, 10, 2, '#fff0a0');
    p.rect(7, 6, 2, 8, '#d02040');
    p.rect(3, 9, 10, 2, '#d02040');
    p.rect(4, 2, 3, 3, OUTLINE);
    p.rect(9, 2, 3, 3, OUTLINE);
    p.pix(5, 3, '#d02040');
    p.pix(10, 3, '#d02040');
    p.pix(12, 4, '#ffffff');
  },
  token: (p) => {
    p.oval(8, 8, 6.5, 6.5, OUTLINE);
    p.oval(8, 8, 5.5, 5.5, '#d02030');
    p.oval(8, 8, 4, 4, '#f4f4f4');
    // a little star
    p.rect(7, 5, 2, 6, '#2e8a3a');
    p.rect(5, 7, 6, 2, '#2e8a3a');
    p.pix(8, 8, '#e8c038');
  },
  safe: (p) => {
    p.rect(1, 1, 14, 14, OUTLINE);
    p.rect(2, 2, 12, 12, '#6a7078');
    p.rect(2, 2, 12, 2, '#8a9098');
    p.oval(8, 8.5, 3.5, 3.5, OUTLINE);
    p.oval(8, 8.5, 2.5, 2.5, '#e8c038');
    p.rect(8, 6, 1, 3, OUTLINE);
    p.rect(12, 6, 1, 5, '#d0d4d8');
    p.rect(3, 14, 2, 2, OUTLINE);
    p.rect(11, 14, 2, 2, OUTLINE);
  },
  crown: (p) => {
    p.rect(2, 6, 12, 8, OUTLINE);
    p.rect(1, 3, 2, 4, OUTLINE);
    p.rect(7, 2, 2, 5, OUTLINE);
    p.rect(13, 3, 2, 4, OUTLINE);
    p.rect(3, 7, 10, 6, '#e8c038');
    p.rect(3, 7, 10, 1, '#fff0a0');
    p.rect(2, 4, 1, 3, '#e8c038');
    p.rect(13, 4, 1, 3, '#e8c038');
    p.rect(7, 3, 2, 4, '#e8c038');
    p.pix(5, 10, '#d02040');
    p.pix(8, 10, '#3a6ad0');
    p.pix(10, 10, '#2e8a3a');
    p.pix(8, 1, '#ffffff');
  },
  trophy: (p) => {
    p.rect(3, 1, 10, 8, OUTLINE);
    p.rect(4, 2, 8, 6, '#e8c038');
    p.rect(4, 2, 8, 1, '#fff0a0');
    p.rect(1, 2, 2, 4, OUTLINE);
    p.rect(13, 2, 2, 4, OUTLINE);
    p.rect(7, 9, 2, 3, OUTLINE);
    p.rect(4, 12, 8, 3, OUTLINE);
    p.rect(5, 13, 6, 1, '#b08a20');
    // a tiny dog paw
    p.oval(8, 5.5, 1.5, 1.3, '#6a4426');
    p.pix(6, 3, '#6a4426');
    p.pix(10, 3, '#6a4426');
  },
};

// ---------------------------------------------------------------- furniture

const WOOD = '#6e4524';
const WOOD_L = '#8a5a32';
const WOOD_D = '#4a2e17';

function drawFurniture(kind: FurnitureKind, p: Pen, w: number, h: number, rng: Rng) {
  const W = w * ART;
  const H = h * ART;
  switch (kind) {
    case 'bed':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, WOOD);
      p.rect(1, 1, W - 2, 3, WOOD_D);
      p.rect(3, 4, W - 6, 7, '#f0ece0');
      p.rect(3, 10, W - 6, H - 13, '#8a2030');
      p.rect(3, 10, W - 6, 2, '#c9a24a');
      p.rect(3, H - 4, W - 6, 1, '#6a1824');
      break;
    case 'wardrobe':
      p.rect(0, 2, W, H - 2, OUTLINE);
      p.rect(1, 3, W - 2, H - 4, WOOD);
      for (let x = 16; x < W; x += 16) p.rect(x, 3, 1, H - 4, WOOD_D);
      for (let x = 13; x < W; x += 16) p.rect(x, 8, 1, 2, '#c9a24a');
      p.rect(1, 3, W - 2, 1, WOOD_L);
      break;
    case 'chest':
      p.rect(1, 4, 14, 11, OUTLINE);
      p.rect(2, 5, 12, 9, WOOD_L);
      p.rect(2, 5, 12, 3, WOOD);
      p.rect(4, 5, 1, 9, '#4a4a52');
      p.rect(11, 5, 1, 9, '#4a4a52');
      p.rect(7, 8, 2, 3, '#e0b830');
      break;
    case 'shelf':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, WOOD_D);
      for (let y = 2; y < H - 2; y += 5) {
        for (let x = 2; x < W - 2; x++) if (rng() < 0.85) p.rect(x, y, 1, 4, shade(rng, ['#8a2030', '#2a4a8a', '#3a6a2a', '#c9a24a', '#6a3a7a']));
        p.rect(1, y + 4, W - 2, 1, WOOD);
      }
      break;
    case 'tub':
      p.oval(W / 2, H / 2, W / 2, H / 2, OUTLINE);
      p.oval(W / 2, H / 2, W / 2 - 1, H / 2 - 1, '#eef0f2');
      p.oval(W / 2, H / 2, W / 2 - 4, H / 2 - 4, '#6ab0d8');
      p.rect(W / 2 - 6, H / 2 - 2, 4, 1, '#a8d8f0');
      break;
    case 'toilet':
      p.rect(3, 0, 10, 5, OUTLINE);
      p.rect(4, 1, 8, 3, '#e8eaec');
      p.oval(8, 10, 5, 5, OUTLINE);
      p.oval(8, 10, 4, 4, '#f4f6f8');
      p.oval(8, 10, 2.2, 2.4, '#9ac8e0');
      break;
    case 'fireplace': {
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#7c766e');
      for (let x = 1; x < W - 1; x += 5) p.rect(x, 1, 1, H - 2, '#5a5550');
      p.rect(W / 2 - 8, 5, 16, H - 5, '#1a1214');
      p.oval(W / 2, H - 3, 6, 5, '#d85a20');
      p.oval(W / 2, H - 2, 4, 4, '#f0a030');
      p.oval(W / 2, H - 1, 2, 2.5, '#f8e070');
      break;
    }
    case 'sofa':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#8a2a3a');
      p.rect(1, 1, W - 2, 5, '#6a1c2a');
      p.rect(1, 1, 4, H - 2, '#6a1c2a');
      p.rect(W - 5, 1, 4, H - 2, '#6a1c2a');
      for (let x = 5; x < W - 5; x += 14) p.rect(x, 7, 1, H - 8, '#5a1622');
      break;
    case 'table':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 3, WOOD_L);
      for (let y = 4; y < H - 2; y += 4) p.rect(1, y, W - 2, 1, WOOD);
      p.rect(1, H - 2, W - 2, 1, WOOD_D);
      // a candle and a plate
      p.rect(W / 2 - 1, H / 2 - 4, 2, 4, '#f0e8d0');
      p.pix(W / 2 - 1, H / 2 - 5, '#f0a030');
      p.oval(W / 2 + 7, H / 2 + 1, 3, 2, '#e0e0e0');
      break;
    case 'counter':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#c8bca0');
      for (let x = 1; x < W - 1; x += 8) p.rect(x, 1, 1, H - 2, '#a89c80');
      if (w > 2) {
        p.oval(10, H / 2, 4, 4, '#3a3a3a');
        p.oval(24, H / 2, 4, 4, '#3a3a3a');
        p.rect(40, 4, 10, 8, '#7a8a9a');
        p.rect(41, 5, 8, 6, '#a8c8e0');
      }
      break;
    case 'barrel':
      p.oval(8, 8, 7, 7, OUTLINE);
      p.oval(8, 8, 6, 6, WOOD_L);
      p.oval(8, 8, 4, 4, WOOD);
      p.rect(2, 7, 12, 1, '#4a4a52');
      break;
    case 'plant':
      p.rect(5, 10, 6, 5, OUTLINE);
      p.rect(6, 11, 4, 3, '#b0582a');
      p.oval(8, 7, 6, 5, '#2a5220');
      p.oval(7, 6, 4, 3.5, '#3e7a2e');
      p.pix(6, 5, '#5a9a44');
      break;
    case 'armor':
      p.sprite(PRO, { ...PRO_PAL, r: '#7a7a7a', T: '#6a7078', t: '#5a6068', y: '#a8b0b8', x: '' });
      break;
    case 'statue':
      p.rect(2, 12, 12, 4, OUTLINE);
      p.rect(3, 12, 10, 3, '#8d8577');
      p.sprite(PRO.slice(0, 13), {
        k: '#4a4a4a',
        r: '#9a9a9a',
        a: '#a8a8a8',
        A: '#c0c0c0',
        d: '#8a8a8a',
        e: '#6a6a6a',
        T: '#9a9a9a',
        t: '#8a8a8a',
        y: '#b0b0b0',
        x: '#c0c0c0',
      }, 0, -1);
      break;
    case 'tree':
      // Drawn on a 24x24 canvas, overhanging its one-tile footprint.
      p.oval(12, 20, 7, 3, 'rgba(0,0,0,0.25)');
      p.rect(10, 15, 4, 6, '#5a3a1e');
      p.oval(12, 10, 11, 10, '#1f3d17');
      p.oval(12, 9.5, 10, 9, '#2f5a22');
      p.oval(10, 8, 6.5, 5.5, '#3e7330');
      p.oval(8.5, 6.5, 3, 2.5, '#548f40');
      break;
    case 'lounger':
      p.rect(1, 0, W - 2, H, OUTLINE);
      p.rect(2, 1, W - 4, H - 2, '#f0f0f0');
      for (let y = 2; y < H - 2; y += 4) p.rect(2, y, W - 4, 2, '#3a7ab8');
      p.rect(2, 1, W - 4, 6, '#d8d8d8');
      break;
    case 'cart': {
      p.rect(2, 4, W - 4, H - 10, OUTLINE);
      p.rect(3, 5, W - 6, H - 12, WOOD_L);
      for (let x = 3; x < W - 3; x += 6) p.rect(x, 5, 1, H - 12, WOOD);
      // hay and loot sacks
      p.oval(16, 12, 10, 6, '#d8b850');
      p.oval(30, 13, 7, 6, '#b8975e');
      p.oval(30, 12, 5, 4, '#cfae72');
      // wheels
      for (const x of [10, W - 10]) {
        p.oval(x, H - 5, 5, 5, OUTLINE);
        p.oval(x, H - 5, 4, 4, '#5a3a1e');
        p.oval(x, H - 5, 1.5, 1.5, '#a8a8a8');
      }
      // handles
      p.rect(W - 3, 10, 3, 2, OUTLINE);
      p.rect(W - 3, 18, 3, 2, OUTLINE);
      break;
    }
    // -------------------------------------------- modern furniture (World 2)
    case 'modernbed':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#e8e8ec');
      p.rect(1, 1, W - 2, 3, '#9aa0aa');
      p.rect(3, 4, W - 6, 6, '#ffffff');
      p.rect(2, 10, W - 4, H - 12, '#3a6ab0');
      for (let y = 13; y < H - 2; y += 6) for (let x = 5; x < W - 4; x += 8) p.oval(x, y, 1.6, 1.6, '#f0d040');
      break;
    case 'closet':
      p.rect(0, 2, W, H - 2, OUTLINE);
      p.rect(1, 3, W - 2, H - 4, '#f0f0f2');
      for (let x = 16; x < W; x += 16) p.rect(x, 3, 1, H - 4, '#c0c0c8');
      for (let x = 13; x < W; x += 16) p.rect(x, 7, 1, 4, '#8a8a92');
      break;
    case 'beanbag':
      p.oval(8, 9, 7, 6, OUTLINE);
      p.oval(8, 9, 6, 5, shade(rng, ['#d04040', '#4070d0', '#40a060', '#d08030']));
      p.oval(7, 7, 3, 2, 'rgba(255,255,255,0.3)');
      break;
    case 'pcdesk':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#2a2a32');
      if (w >= h) {
        for (let x = 4; x < W - 10; x += 16) {
          p.rect(x, 2, 12, 6, '#101014');
          p.rect(x + 1, 3, 10, 4, '#4ab0ff');
        }
        p.rect(4, H - 5, W - 8, 2, '#ff40a0');
      } else {
        p.rect(3, 4, 8, 12, '#101014');
        p.rect(4, 5, 6, 10, '#4ab0ff');
        p.rect(12, 6, 2, H - 12, '#40ff90');
      }
      break;
    case 'gamingchair':
      p.oval(8, 8, 7, 7, OUTLINE);
      p.oval(8, 8, 6, 6, '#1a1a1e');
      p.rect(3, 2, 10, 4, '#d02030');
      p.oval(8, 9, 4, 3, '#2a2a30');
      break;
    case 'arcade':
      p.rect(1, 0, 14, 16, OUTLINE);
      p.rect(2, 1, 12, 14, '#6a2ab0');
      p.rect(3, 2, 10, 6, '#101014');
      p.rect(4, 3, 8, 4, '#40ff90');
      p.oval(5, 11, 1.5, 1.5, '#ff4040');
      p.oval(10, 11, 1.5, 1.5, '#f0d040');
      break;
    case 'tv':
      p.rect(0, 2, W, H - 4, OUTLINE);
      p.rect(1, 3, W - 2, H - 6, '#1a1a22');
      p.rect(2, 4, W - 4, H - 8, '#3a8ad0');
      p.rect(2, H - 8, W - 4, 4, '#4ac060');
      p.oval(W / 2, 6, 3, 1.5, '#f0e070');
      break;
    case 'couch':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#7a808c');
      p.rect(1, 1, W - 2, 5, '#5e646e');
      p.rect(1, 1, 4, H - 2, '#5e646e');
      p.rect(W - 5, 1, 4, H - 2, '#5e646e');
      for (let x = 5; x < W - 5; x += 14) p.rect(x, 7, 1, H - 8, '#5a6068');
      break;
    case 'coffeetable':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#a8d8e8');
      p.rect(2, 2, W / 3, 1, '#e0f4fa');
      break;
    case 'kcounter':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#f4f4f6');
      p.rect(1, H - 3, W - 2, 2, '#c8c8d0');
      p.rect(4, 3, 8, Math.min(8, H - 6), '#a8b0b8');
      p.rect(5, 4, 6, Math.min(6, H - 8), '#8a929a');
      if (w > 3) {
        p.rect(W - 26, 2, 20, 11, '#1a1a1e');
        for (const [x, y] of [[W - 21, 5], [W - 11, 5], [W - 21, 10], [W - 11, 10]]) p.oval(x, y, 2.5, 2, '#5a5a60');
      }
      break;
    case 'fridge':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#c8ccd0');
      p.rect(W / 2, 1, 1, H - 2, '#9aa0a6');
      p.rect(W / 2 - 3, 5, 1, 6, '#6a7076');
      p.rect(W / 2 + 2, 5, 1, 6, '#6a7076');
      break;
    case 'diningtable':
      p.rect(0, 0, W, H, OUTLINE);
      p.rect(1, 1, W - 2, H - 2, '#d0a878');
      p.rect(1, H - 2, W - 2, 1, '#a88050');
      for (let x = 6; x < W - 4; x += 12) p.oval(x, H / 2, 3, 2, '#ffffff');
      break;
    case 'aquarium':
      p.rect(0, 2, W, H - 4, OUTLINE);
      p.rect(1, 3, W - 2, H - 6, '#3a9ad8');
      p.rect(1, H - 6, W - 2, 2, '#d8c080');
      for (let i = 0; i < 4; i++) {
        const x = 6 + i * 14;
        p.rect(x, 6 + (i % 2) * 3, 3, 2, shade(rng, ['#ff8a30', '#f0d040', '#ff5080']));
      }
      break;
    case 'trampoline':
      p.oval(W / 2, H / 2, W / 2, H / 2, '#2a5ad0');
      p.oval(W / 2, H / 2, W / 2 - 3, H / 2 - 3, '#16161c');
      p.oval(W / 2 - 6, H / 2 - 6, 4, 3, 'rgba(255,255,255,0.15)');
      break;
    case 'car':
      p.rect(2, 3, W - 4, H - 6, OUTLINE);
      p.rect(3, 4, W - 6, H - 8, '#d02030');
      p.rect(12, 6, 8, H - 12, '#2a3a5a');
      p.rect(30, 6, 6, H - 12, '#2a3a5a');
      p.rect(20, 6, 10, H - 12, '#e03848');
      for (const [x, y] of [[8, 2], [W - 12, 2], [8, H - 4], [W - 12, H - 4]]) p.rect(x, y, 6, 2, OUTLINE);
      p.rect(W - 4, 6, 1, 4, '#f0f0a0');
      p.rect(W - 4, H - 10, 1, 4, '#f0f0a0');
      break;
    // -------------------------------------------- the secret village (World 3)
    case 'house_blue':
    case 'house_green': {
      const [roof, roofD, door] = kind === 'house_blue' ? ['#3a6ad0', '#2a4a98', '#1e3a7a'] : ['#3aa04a', '#287a34', '#1e5a26'];
      p.rect(0, 0, W, H - 14, OUTLINE);
      // shingled roof seen from above, ridge in the middle
      for (let y = 1; y < H - 15; y += 3) {
        p.rect(1, y, W - 2, 3, y < (H - 14) / 2 ? roof : roofD);
        for (let x = (y % 2) * 4 + 1; x < W - 1; x += 8) p.rect(x, y + 2, 1, 1, OUTLINE);
      }
      p.rect(1, (H - 14) / 2, W - 2, 1, '#e8e8f0');
      p.rect(W - 18, 4, 6, 8, '#7a3a2a');
      p.rect(W - 18, 4, 6, 1, OUTLINE);
      // front wall with a door and two windows
      p.rect(0, H - 14, W, 14, OUTLINE);
      p.rect(1, H - 13, W - 2, 12, '#e8dcc0');
      p.rect(W / 2 - 5, H - 12, 10, 12, OUTLINE);
      p.rect(W / 2 - 4, H - 11, 8, 11, door);
      p.pix(W / 2 + 2, H - 6, '#f0d040');
      for (const x of [8, W - 18]) {
        p.rect(x, H - 11, 10, 7, OUTLINE);
        p.rect(x + 1, H - 10, 8, 5, '#a8d8f0');
        p.rect(x + 5, H - 10, 1, 5, OUTLINE);
      }
      break;
    }
    // -------------------------------------------- the North Pole (Christmas mode)
    case 'pine':
      // Drawn on a 24x24 canvas like 'tree'.
      p.oval(12, 21, 7, 2.5, 'rgba(0,0,0,0.2)');
      p.rect(10, 17, 4, 5, '#5a3a1e');
      for (const [top, r] of [[12, 10], [7, 8], [2, 6]] as const) {
        for (let i = 0; i < 6; i++) {
          const half = Math.max(1, Math.round((r * (i + 1)) / 6));
          p.rect(12 - half, top + i, half * 2, 1, i < 2 ? '#f4f7fb' : i === 5 ? '#184a24' : '#1f5a2e');
        }
      }
      p.rect(11, 0, 2, 2, '#f4f7fb');
      break;
    case 'reindeer':
      p.oval(W / 2 - 2, H / 2 + 4, 10, 6, OUTLINE);
      p.oval(W / 2 - 2, H / 2 + 4, 9, 5, '#8a5a32');
      p.rect(W / 2 - 10, H / 2 + 8, 2, 6, OUTLINE);
      p.rect(W / 2 + 4, H / 2 + 8, 2, 6, OUTLINE);
      p.oval(W / 2 + 9, H / 2 - 3, 4, 3.5, OUTLINE);
      p.oval(W / 2 + 9, H / 2 - 3, 3, 2.5, '#9a6a3a');
      p.pix(W / 2 + 12, H / 2 - 3, '#e02020'); // a red nose
      p.pix(W / 2 + 13, H / 2 - 3, '#e02020');
      for (const x of [W / 2 + 6, W / 2 + 10]) {
        p.rect(x, H / 2 - 12, 1, 7, '#6a4426');
        p.rect(x - 2, H / 2 - 11, 2, 1, '#6a4426');
        p.rect(x + 1, H / 2 - 9, 2, 1, '#6a4426');
      }
      break;
    case 'hay':
      p.rect(1, 3, 14, 11, OUTLINE);
      p.rect(2, 4, 12, 9, '#d4b060');
      for (let y = 5; y < 13; y += 2) p.rect(2, y, 12, 1, '#b8943c');
      p.rect(5, 4, 1, 9, '#8a6a28');
      p.rect(10, 4, 1, 9, '#8a6a28');
      break;
    case 'sleigh':
      p.rect(2, 2, W - 8, H - 8, OUTLINE);
      p.rect(3, 3, W - 10, H - 10, '#c02030');
      p.rect(3, 3, W - 10, 3, '#e8c038');
      p.oval(16, H / 2 - 2, 9, 5, '#3a6ad0');
      p.oval(28, H / 2 - 1, 6, 4, '#2e8a3a');
      p.rect(0, H - 5, W - 2, 2, '#e8c038');
      p.rect(W - 4, H - 9, 2, 6, '#e8c038');
      p.rect(4, H - 6, 2, 2, OUTLINE);
      p.rect(W - 14, H - 6, 2, 2, OUTLINE);
      break;
    case 'xmastree': {
      p.rect(W / 2 - 2, H - 5, 4, 5, '#5a3a1e');
      for (let i = 0; i < H - 6; i++) {
        const half = Math.round(1 + (i * (W / 2 - 2)) / (H - 6));
        p.rect(W / 2 - half, i + 1, half * 2, 1, i % 6 < 2 ? '#2e8a3a' : '#1f6a2c');
      }
      const balls = ['#d02030', '#e8c038', '#3a6ad0', '#f4f4f4'];
      for (let i = 0; i < 9; i++) p.pix(W / 2 - 6 + Math.floor(rng() * 12), 8 + Math.floor(rng() * (H - 16)), shade(rng, balls));
      p.rect(W / 2 - 1, 0, 2, 2, '#f0d040');
      break;
    }
    case 'giftpile':
      for (const [x, y, c] of [[2, 14, '#d02040'], [16, 16, '#3a6ad0'], [8, 4, '#2e8a3a'], [20, 4, '#e8c038']] as const) {
        p.rect(x, y, 11, 10, OUTLINE);
        p.rect(x + 1, y + 1, 9, 8, c);
        p.rect(x + 5, y + 1, 1, 8, '#f4f4f4');
        p.rect(x + 1, y + 4, 9, 1, '#f4f4f4');
      }
      break;
    case 'well':
      p.oval(8, 9, 7, 6, OUTLINE);
      p.oval(8, 9, 6, 5, '#8d8577');
      p.oval(8, 9, 4, 3, '#1a2a3a');
      p.rect(2, 1, 12, 2, WOOD_D);
      p.rect(2, 1, 1, 8, WOOD_D);
      p.rect(13, 1, 1, 8, WOOD_D);
      break;
  }
}

// ---------------------------------------------------------------- public API

export const furnitureKey = (f: Furniture) => `f_${f.kind}_${f.w}x${f.h}`;
export const itemKey = (t: ItemType) => `item_${t}`;

export function generateArt(scene: Phaser.Scene, furniture: Furniture[]) {
  makeCanvas(scene, 'tiles', ART * TILE_COUNT, ART, (p) => {
    for (let i = 0; i < TILE_COUNT; i++) {
      p.ox = i * ART;
      TILE_DRAW[i as T](p, seeded(1000 + i));
    }
  });

  makeCanvas(scene, 'thief', ART, ART, (p) => p.sprite(THIEF, THIEF_PAL));
  makeCanvas(scene, 'snute', ART, ART, (p) => p.sprite(DOG, DOG_PAL));
  makeCanvas(scene, 'silas', ART, ART, (p) => p.sprite(SILAS, SILAS_PAL));
  makeCanvas(scene, 'silas_white', ART, ART, (p) => p.sprite(SILAS, { ...SILAS_PAL, t: '#f0f0f0', T: '#ffffff' }));
  makeCanvas(scene, 'markus', ART, ART, (p) => p.sprite(MARKUS, MARKUS_PAL));
  makeCanvas(scene, 'king_sleep', ART, ART, (p) => p.sprite(KING_HEAD, { ...KING_PAL, z: '#a06a50' }));
  makeCanvas(scene, 'king_awake', ART, ART, (p) =>
    p.sprite(KING_HEAD, { ...KING_PAL, z: OUTLINE, s: '#f0a080' }),
  );
  makeCanvas(scene, 'markus_sleep', ART, ART, (p) => p.sprite(MARKUS_HEAD, { ...MARKUS_PAL, z: '#b08070' }));
  makeCanvas(scene, 'markus_awake', ART, ART, (p) => p.sprite(MARKUS_HEAD, { ...MARKUS_PAL, z: '#3aa0a0' }));
  makeCanvas(scene, 'vivaan', ART, ART, (p) => p.sprite(VIVAAN, VIVAAN_PAL));
  makeCanvas(scene, 'vivaan_sleep', ART, ART, (p) => p.sprite(VIVAAN_HEAD, { ...VIVAAN_PAL, z: '#4a2a20' }));
  makeCanvas(scene, 'vivaan_awake', ART, ART, (p) => p.sprite(VIVAAN_HEAD, { ...VIVAAN_PAL, z: '#ffffff' }));
  makeCanvas(scene, 'skin_snowman', ART, ART, (p) => p.sprite(SNOWMAN, SNOWMAN_PAL));
  makeCanvas(scene, 'skin_present', ART, ART, (p) => p.sprite(PRESENT, PRESENT_PAL));
  makeCanvas(scene, 'skin_santa', ART, ART, (p) => p.sprite(SANTA, SANTA_PAL));
  makeCanvas(scene, 'skin_elf', ART, ART, (p) => p.sprite(ELF, { ...ELF_PAL, g: '#c02030', b: '#2e8a3a', r: '#f4f4f4' }));
  makeCanvas(scene, 'elf_guard', ART, ART, (p) => p.sprite(ELF, ELF_PAL));
  makeCanvas(scene, 'bankguard', ART, ART, (p) => p.sprite(BANKGUARD, BANKGUARD_PAL));
  makeCanvas(scene, 'skin_reindeer', ART, ART, (p) => p.sprite(REINDEER, REINDEER_PAL));
  makeCanvas(scene, 'skin_gingerbread', ART, ART, (p) => p.sprite(GINGERBREAD, GINGERBREAD_PAL));
  makeCanvas(scene, 'skin_nutcracker', ART, ART, (p) => p.sprite(NUTCRACKER, NUTCRACKER_PAL));
  makeCanvas(scene, 'skin_goldthief', ART, ART, (p) =>
    p.sprite(THIEF, { ...THIEF_PAL, h: '#c09020', H: '#f0d050', c: '#a07810', b: '#fff0a0', B: '#e8c038' }),
  );
  makeCanvas(scene, 'snute_angry', ART, ART, (p) => {
    p.sprite(DOG, { ...DOG_PAL, e: '#ff2020', b: '#c04020' });
    p.rect(12, 5, 3, 1, OUTLINE); // angry brow
  });

  for (const type of Object.keys(ITEM_DRAW) as ItemType[]) makeCanvas(scene, itemKey(type), ART, ART, ITEM_DRAW[type]);

  // Markus throws Gengar and Mimikyu cards during the boss fight.
  makeCanvas(scene, 'proj_gengar', 6, 8, (p) => {
    p.rect(0, 0, 6, 8, OUTLINE);
    p.rect(1, 1, 4, 6, '#6a3aa0');
    p.pix(2, 3, '#ff3030');
    p.pix(3, 3, '#ff3030');
  });
  makeCanvas(scene, 'proj_mimikyu', 6, 8, (p) => {
    p.rect(0, 0, 6, 8, OUTLINE);
    p.rect(1, 1, 4, 6, '#f0d040');
    p.pix(2, 3, OUTLINE);
    p.pix(3, 3, OUTLINE);
  });
  // Vivaan throws sushi.
  makeCanvas(scene, 'proj_sushi', 7, 6, (p) => {
    p.rect(0, 0, 7, 6, OUTLINE);
    p.rect(1, 2, 5, 3, '#f8f8f0');
    p.rect(1, 1, 5, 2, '#ff7a4a');
  });
  makeCanvas(scene, 'flame', 6, 6, (p) => {
    p.oval(3, 3, 3, 3, '#ff7a20');
    p.oval(3, 3, 2, 2, '#ffd040');
  });
  makeCanvas(scene, 'locked_door', ART, ART, (p) => {
    p.rect(0, 0, 16, 16, '#5a5e66');
    for (let y = 2; y < 16; y += 4) p.rect(0, y, 16, 1, '#3c3f45');
    p.oval(8, 8, 3, 3, '#e8c038');
    p.rect(7, 8, 2, 3, OUTLINE);
  });

  for (const f of furniture) {
    const key = furnitureKey(f);
    const size = f.kind === 'tree' || f.kind === 'pine' ? 24 : 0;
    makeCanvas(scene, key, size || f.w * ART, size || f.h * ART, (p) => drawFurniture(f.kind, p, f.w, f.h, seeded(f.x * 97 + f.y)));
  }

  // Soft round shadow and a sparkle used for valuable items.
  makeCanvas(scene, 'shadow', ART, 8, (p) => p.oval(8, 4, 6, 2.5, 'rgba(0,0,0,0.3)'));
  makeCanvas(scene, 'sparkle', 5, 5, (p) => {
    p.rect(2, 0, 1, 5, '#fff8d0');
    p.rect(0, 2, 5, 1, '#fff8d0');
    p.pix(2, 2, '#ffffff');
  });
  makeCanvas(scene, 'dot', 4, 4, (p) => p.oval(2, 2, 2, 2, '#ffffff'));
}
