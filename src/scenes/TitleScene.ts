import Phaser from 'phaser';
import { buildWorld, maps } from '../world';
import { W, H } from '../map';
import { TILE } from '../config';

/** Slowly pans across the villa behind the menus. */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const villa = maps.w1;
    buildWorld(this, villa);
    const bed = villa.sleeperBed!;
    this.add.image((bed.x + 1) * TILE, bed.y * TILE + 16, 'king_sleep').setDepth(-4000);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W * TILE, H * TILE);
    cam.setZoom(1.5);
    const points = [
      [30, 46],
      [30, 30],
      [14, 13],
      [38, 13],
      [50, 13],
      [63, 20],
      [45, 31],
      [21, 31],
    ];
    let i = 0;
    const next = () => {
      const [x, y] = points[i++ % points.length];
      cam.pan(x * TILE, y * TILE, 6000, 'Sine.easeInOut', true, (_c, p) => {
        if (p === 1) next();
      });
    };
    cam.centerOn(points[0][0] * TILE, points[0][1] * TILE);
    next();
  }
}
