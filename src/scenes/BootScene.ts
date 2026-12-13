import Phaser from 'phaser';
import { generateArt } from '../art';
import { maps, bus } from '../world';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    generateArt(this, [...maps.w1.furniture, ...maps.w2.furniture, ...maps.w3.furniture, ...maps.xmas.furniture, ...maps.w4.furniture]);
    this.scene.start('Title');
    bus.emit('ready');
  }
}
