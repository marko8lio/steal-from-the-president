import Phaser from 'phaser';
import { buildVilla, buildHouse, buildSilasHouse, buildNorthPole, buildBank, W, H, type GameMap } from './map';
import { furnitureKey } from './art';
import { TILE, type World } from './config';

export const maps: Record<World, GameMap> = { w1: buildVilla(), w2: buildHouse(), w3: buildSilasHouse(), xmas: buildNorthPole(), w4: buildBank() };

/** Shared event bus between the Phaser scenes and the DOM UI. */
export const bus = new Phaser.Events.EventEmitter();

const FLAT = ['hay', 'bed', 'tub', 'table', 'counter', 'lounger', 'sofa', 'modernbed', 'couch', 'coffeetable', 'kcounter', 'diningtable', 'trampoline', 'pcdesk'];

/** Creates the tilemap and furniture for a world. Returns everything that was added. */
export function buildWorld(scene: Phaser.Scene, gm: GameMap) {
  const map = scene.make.tilemap({ width: W, height: H, tileWidth: TILE, tileHeight: TILE });
  const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
  const layer = map.createBlankLayer('floor', tileset)!;
  layer.putTilesAt(gm.tiles as number[][], 0, 0);
  layer.setDepth(-10000);

  const furniture = gm.furniture.map((f) => {
    const img = scene.add.image(f.x * TILE, f.y * TILE, furnitureKey(f)).setOrigin(0, 0);
    if (f.kind === 'tree' || f.kind === 'pine') img.setPosition(f.x * TILE - 8, f.y * TILE - 20);
    // Flat things sit under characters; tall things sort by their bottom edge.
    img.setDepth(FLAT.includes(f.kind) ? -5000 : (f.y + f.h) * TILE - 4);
    return img;
  });

  return { map, layer, furniture };
}
