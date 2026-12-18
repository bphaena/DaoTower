// Shown only when a HARDCORE journey ends in death (D41). Every other death carries on in the game.
import Phaser from 'phaser';
import { playSound, unlockAudio } from '../assets/loader';
import { DIFFICULTIES } from '../data/balance';
import { realmName } from '../sim/core';
import type { RunRecord } from '../sim/types';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { fitCamera, FONT } from './ui';

export interface EndData { record: RunRecord; saved: boolean }

export class EndScene extends Phaser.Scene {
  constructor() { super('End'); }

  create(data: EndData) {
    fitCamera(this, RES);
    const cx = 640, r = data.record;
    setFeedbackInfo(() => `end screen: fell on Hardcore at ${r.where}, level ${r.level}, after ${r.seconds}s`);
    addFeedbackButton(this, 16, 14);
    this.cameras.main.setBackgroundColor('#16060a');
    playSound(this, 'death');
    const title = this.add.text(cx, 130, 'YOUR JOURNEY ENDS', { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: '88px', color: '#ff3b3b', stroke: '#0b0710', strokeThickness: 12 }).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.05, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.text(cx, 212, `You fell in ${r.where}. On ${DIFFICULTIES[r.difficulty].name}, death is final.`, { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5);
    const mins = Math.floor(r.seconds / 60), secs = Math.floor(r.seconds % 60);
    const lines = [
      `Cultivation ...... ${realmName(r.level)} (level ${r.level})`,
      `Lands conquered .. ${r.segmentsCleared}`,
      `Kills ............ ${r.kills}`,
      `Weapon ........... ${r.weapon}`,
      `Year ............. ${r.year}`,
      `Time ............. ${mins}:${String(secs).padStart(2, '0')}`,
    ];
    this.add.text(cx, 372, lines.join('\n'), { fontFamily: FONT, fontSize: '22px', color: '#c8b8e0', lineSpacing: 8 }).setOrigin(0.5);
    this.add.text(cx, 500, data.saved ? 'This life has been written into your record of finished lives.' : 'This browser would not let the game save, so this life was not recorded.', { fontFamily: FONT, fontSize: '15px', color: data.saved ? '#ffe89a' : '#ff8a8a' }).setOrigin(0.5);

    const btn = this.add.rectangle(cx, 590, 420, 70, 0x2b1d3a).setStrokeStyle(4, 0xffd23e).setInteractive({ useHandCursor: true });
    this.add.text(cx, 590, 'BACK TO THE TITLE', { fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(cx, 640, '(or press ENTER)', { fontFamily: FONT, fontSize: '14px', color: '#8878a0' }).setOrigin(0.5);
    btn.on('pointerover', () => btn.setFillStyle(0x4a2f66));
    btn.on('pointerout', () => btn.setFillStyle(0x2b1d3a));
    const again = () => { unlockAudio(); this.scene.start('Title'); };
    btn.on('pointerdown', again);
    this.input.keyboard?.once('keydown-ENTER', again);
    (window as unknown as { __dst: Record<string, unknown> }).__dst.scene = () => 'end';
  }
}
