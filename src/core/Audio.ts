import { SaveManager } from './SaveManager';

/**
 * Tiny procedural sound engine (WebAudio). No audio files needed; every effect is synthesised.
 * Replace with sampled audio later by swapping implementations behind the same functions.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last: Record<string, number> = {};

  unlock() {
    if (!this.ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx!.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx!.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  private ok(key: string, gapMs: number): boolean {
    if (!this.ctx || !this.master || !SaveManager.settings.sound) return false;
    const now = performance.now();
    if (this.last[key] && now - this.last[key] < gapMs) return false;
    this.last[key] = now;
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, filterFreq: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
  }

  eat(combo: number) {
    if (!this.ok('eat', 45)) return;
    const base = 420 * Math.pow(1.06, Math.min(combo, 16));
    this.tone(base, 0.09, 'triangle', 0.25, base * 1.5);
  }
  rareEat() {
    if (!this.ok('rareEat', 80)) return;
    [0, 0.06, 0.12].forEach((d, i) => this.tone(660 * (1 + i * 0.26), 0.18, 'sine', 0.2, undefined, d));
  }
  hit() {
    if (!this.ok('hit', 35)) return;
    this.noise(0.06, 0.18, 1800);
  }
  kill() {
    if (!this.ok('kill', 50)) return;
    this.tone(220, 0.12, 'square', 0.08, 90);
  }
  hurt() {
    if (!this.ok('hurt', 120)) return;
    this.tone(160, 0.22, 'sawtooth', 0.22, 60);
    this.noise(0.15, 0.2, 900);
  }
  dash() {
    if (!this.ok('dash', 60)) return;
    this.noise(0.18, 0.16, 3000);
    this.tone(300, 0.14, 'sine', 0.1, 700);
  }
  shoot() {
    if (!this.ok('shoot', 70)) return;
    this.tone(520, 0.08, 'triangle', 0.08, 260);
  }
  zap() {
    if (!this.ok('zap', 70)) return;
    this.noise(0.12, 0.2, 5000);
    this.tone(1200, 0.1, 'square', 0.06, 300);
  }
  levelUp() {
    if (!this.ok('lvl', 200)) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.18, undefined, i * 0.07));
  }
  select() {
    if (!this.ok('sel', 100)) return;
    this.tone(392, 0.4, 'sine', 0.2, 784);
    this.tone(588, 0.45, 'triangle', 0.12, 1176, 0.05);
  }
  ui() {
    if (!this.ok('ui', 60)) return;
    this.tone(700, 0.05, 'sine', 0.12);
  }
  ult() {
    if (!this.ok('ult', 300)) return;
    this.noise(0.6, 0.3, 1200);
    [262, 392, 523].forEach((f, i) => this.tone(f, 0.7, 'sawtooth', 0.08, f * 2, i * 0.04));
  }
  boss() {
    if (!this.ok('boss', 1000)) return;
    [110, 104, 98].forEach((f, i) => this.tone(f, 0.9, 'sawtooth', 0.18, f * 0.8, i * 0.35));
  }
  death() {
    if (!this.ok('death', 1000)) return;
    [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.2, f * 0.9, i * 0.16));
  }
}

export const Sfx = new AudioEngine();
