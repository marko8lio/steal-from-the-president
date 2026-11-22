import Phaser from 'phaser';
import './style.css';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UI } from './ui';
import { bus } from './world';
import { lang, setLang } from './i18n';

setLang(lang);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1a1418',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  input: { activePointers: 2 },
  scene: [BootScene, TitleScene, GameScene],
});

if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;

const ui = new UI(game);
bus.once('ready', () => void ui.start());
