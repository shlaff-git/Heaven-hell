import Phaser from 'phaser';
import { generateTextures } from '../gfx/Textures';
import { SaveManager } from '../core/SaveManager';
import { createNumberFont } from '../gfx/NumberFont';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    SaveManager.load();
    generateTextures(this);
    const fonts = (document as any).fonts;
    const ready: Promise<unknown> = fonts?.load
      ? Promise.race([
          Promise.all([fonts.load('800 32px Cinzel'), fonts.load('800 16px Nunito'), fonts.load('600 16px Nunito')]),
          new Promise((r) => setTimeout(r, 2500)),
        ])
      : Promise.resolve();
    ready.catch(() => undefined).then(() => {
      createNumberFont(this);
      document.getElementById('loading')?.remove();
      const start = new URLSearchParams(location.search).get('scene');
      this.scene.start(start === 'game' ? 'Game' : 'Menu');
    });
  }
}
