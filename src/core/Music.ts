import { Sfx } from './Audio';
import { SaveManager } from './SaveManager';

/**
 * ADAPTIVE PROCEDURAL MUSIC
 * Four synthesised tracks with a lookahead scheduler. Switching tracks crossfades; night darkens the mix with a
 * low-pass filter; pausing ducks the volume. No audio files are needed.
 *   menu   slow, airy pads and bells
 *   heaven bright major pads, bell arpeggios, soft shaker
 *   hell   low drone, minor stabs, heavy toms
 *   boss   driving drums, ostinato bass, tense arpeggio
 */
export type Track = 'menu' | 'heaven' | 'hell' | 'boss' | 'none';

interface TrackDef {
  bpm: number;
  root: number;            // MIDI note of the key centre
  chords: number[][];      // one chord per bar (semitones from root)
  step: (t: TrackCtx) => void;
}
interface TrackCtx { m: MusicEngine; time: number; step: number; bar: number; chord: number[]; root: number; dur16: number; out: GainNode; }

const mtof = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

const TRACKS: Record<Exclude<Track, 'none'>, TrackDef> = {
  menu: {
    bpm: 66, root: 62, chords: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 18]],
    step: (c) => {
      if (c.step === 0) c.m.pad(c, c.chord.map((n) => c.root + n - 12), c.dur16 * 16, 0.05);
      if (c.step % 4 === 2 && Math.random() < 0.6) c.m.bell(c, c.root + 12 + c.chord[(c.step / 4 + c.bar) % c.chord.length | 0], 0.05);
    },
  },
  heaven: {
    bpm: 84, root: 62, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
    step: (c) => {
      if (c.step === 0) { c.m.pad(c, c.chord.map((n) => c.root + n - 12), c.dur16 * 16, 0.045); c.m.bass(c, c.root + c.chord[0] - 24, c.dur16 * 8, 0.09); }
      if (c.step === 8) c.m.bass(c, c.root + c.chord[0] - 24, c.dur16 * 8, 0.07);
      if (c.step % 2 === 0) c.m.bell(c, c.root + 12 + c.chord[(c.step / 2) % c.chord.length] + (c.step >= 8 ? 12 : 0), 0.035);
      if (c.step % 4 === 2) c.m.hat(c, 0.025);
    },
  },
  hell: {
    bpm: 92, root: 50, chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]],
    step: (c) => {
      if (c.step === 0) { c.m.drone(c, c.root - 12 + c.chord[0], c.dur16 * 16, 0.06); c.m.pad(c, c.chord.map((n) => c.root + n), c.dur16 * 4, 0.04, 'sawtooth', 900); }
      if (c.step === 0 || c.step === 6 || c.step === 10) c.m.kick(c, 0.22);
      if (c.step === 12) c.m.tom(c, c.root - 12, 0.12);
      if (c.step === 14) c.m.tom(c, c.root - 17, 0.12);
      if (c.step % 8 === 4) c.m.snare(c, 0.06);
      if (c.bar % 2 === 1 && c.step === 8) c.m.pad(c, [c.root + 1, c.root + 13], c.dur16 * 2, 0.035, 'square', 1400);
    },
  },
  boss: {
    bpm: 132, root: 52, chords: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]],
    step: (c) => {
      if (c.step % 4 === 0) c.m.kick(c, 0.24);
      if (c.step % 8 === 4) c.m.snare(c, 0.1);
      if (c.step % 2 === 1) c.m.hat(c, 0.03);
      c.m.bass(c, c.root - 24 + c.chord[0] + (c.step % 4 === 3 ? 12 : 0), c.dur16 * 0.9, 0.08, 'sawtooth');
      if (c.step % 2 === 0) c.m.bell(c, c.root + 12 + c.chord[(c.step / 2) % c.chord.length] + (c.step % 8 >= 4 ? 7 : 0), 0.03, 'square');
      if (c.step === 0) c.m.pad(c, c.chord.map((n) => c.root + n), c.dur16 * 16, 0.03, 'sawtooth', 1600);
    },
  },
};

class MusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private buses: Partial<Record<Track, GainNode>> = {};
  private current: Track = 'none';
  private wanted: Track = 'none';
  private nextTime = 0;
  private step = 0;
  private bar = 0;
  private timer: number | null = null;
  private noise: AudioBuffer | null = null;
  private ducked = false;
  private night = 0;

  /** Requests a track; it starts (or crossfades in) once audio is unlocked. */
  play(track: Track) {
    this.wanted = track;
    this.ensure();
  }

  setNight(n: number) {
    this.night = n;
    if (this.filter && this.ctx) this.filter.frequency.setTargetAtTime(9000 - n * 7600, this.ctx.currentTime, 0.8);
  }

  duck(on: boolean) {
    this.ducked = on;
    this.applyVolume();
  }

  refresh() { this.applyVolume(); }

  private applyVolume() {
    if (!this.master || !this.ctx) return;
    const v = SaveManager.settings.music ? (this.ducked ? 0.12 : 0.42) : 0;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.3);
  }

  private ensure() {
    if (this.timer === null) this.timer = window.setInterval(() => this.tick(), 50);
  }

  private setup(): boolean {
    if (this.ctx) return true;
    const ctx = Sfx.context;
    if (!ctx || ctx.state !== 'running') return false;
    this.ctx = ctx;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 9000;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.filter).connect(ctx.destination);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextTime = ctx.currentTime + 0.1;
    this.applyVolume();
    this.setNight(this.night);
    return true;
  }

  private bus(t: Track): GainNode {
    if (!this.buses[t]) { const g = this.ctx!.createGain(); g.gain.value = 0; g.connect(this.master!); this.buses[t] = g; }
    return this.buses[t]!;
  }

  private tick() {
    if (!this.setup()) return;
    const ctx = this.ctx!;
    if (this.wanted !== this.current) {
      // crossfade
      if (this.current !== 'none') this.bus(this.current).gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      if (this.wanted !== 'none') this.bus(this.wanted).gain.setTargetAtTime(1, ctx.currentTime, 0.6);
      if (this.wanted !== 'none' && (this.current === 'none' || TRACKS[this.wanted].bpm !== TRACKS[this.current as Exclude<Track, 'none'>]?.bpm)) { this.step = 0; }
      this.current = this.wanted;
    }
    if (this.current === 'none' || !SaveManager.settings.music) { this.nextTime = Math.max(this.nextTime, ctx.currentTime + 0.05); return; }
    const def = TRACKS[this.current];
    const dur16 = 60 / def.bpm / 4;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.25) {
      const chord = def.chords[this.bar % def.chords.length];
      def.step({ m: this, time: this.nextTime, step: this.step, bar: this.bar, chord, root: def.root, dur16, out: this.bus(this.current) });
      this.nextTime += dur16;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar++;
    }
  }

  // ── voices ──
  private env(c: TrackCtx, g: GainNode, vol: number, a: number, dur: number) {
    g.gain.setValueAtTime(0.0001, c.time);
    g.gain.exponentialRampToValueAtTime(vol, c.time + a);
    g.gain.exponentialRampToValueAtTime(0.0001, c.time + dur);
  }

  pad(c: TrackCtx, notes: number[], dur: number, vol: number, type: OscillatorType = 'triangle', cutoff = 2400) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    const g = ctx.createGain();
    this.env(c, g, vol, Math.min(0.6, dur * 0.3), dur * 1.05);
    f.connect(g).connect(c.out);
    for (const n of notes) for (const det of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(n); o.detune.value = det;
      o.connect(f); o.start(c.time); o.stop(c.time + dur * 1.1);
    }
  }

  drone(c: TrackCtx, note: number, dur: number, vol: number) { this.pad(c, [note, note + 7], dur, vol, 'sawtooth', 500); }

  bell(c: TrackCtx, note: number, vol: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    this.env(c, g, vol, 0.005, 0.9);
    g.connect(c.out);
    for (const [ratio, v] of [[1, 1], [2.76, 0.35]] as const) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(note) * ratio;
      const og = ctx.createGain(); og.gain.value = v; o.connect(og).connect(g);
      o.start(c.time); o.stop(c.time + 1);
    }
  }

  bass(c: TrackCtx, note: number, dur: number, vol: number, type: OscillatorType = 'triangle') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(note);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
    const g = ctx.createGain();
    this.env(c, g, vol, 0.01, dur);
    o.connect(f).connect(g).connect(c.out);
    o.start(c.time); o.stop(c.time + dur + 0.05);
  }

  kick(c: TrackCtx, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(130, c.time); o.frequency.exponentialRampToValueAtTime(38, c.time + 0.18);
    const g = ctx.createGain(); this.env(c, g, vol, 0.004, 0.28);
    o.connect(g).connect(c.out); o.start(c.time); o.stop(c.time + 0.3);
  }

  tom(c: TrackCtx, note: number, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(mtof(note) * 2, c.time); o.frequency.exponentialRampToValueAtTime(mtof(note), c.time + 0.2);
    const g = ctx.createGain(); this.env(c, g, vol, 0.004, 0.35);
    o.connect(g).connect(c.out); o.start(c.time); o.stop(c.time + 0.4);
  }

  private noiseHit(c: TrackCtx, vol: number, dur: number, type: BiquadFilterType, freq: number) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); this.env(c, g, vol, 0.002, dur);
    s.connect(f).connect(g).connect(c.out);
    s.start(c.time, Math.random() * 0.5); s.stop(c.time + dur + 0.02);
  }
  snare(c: TrackCtx, vol: number) { this.noiseHit(c, vol, 0.16, 'bandpass', 1800); }
  hat(c: TrackCtx, vol: number) { this.noiseHit(c, vol, 0.05, 'highpass', 7000); }
}

export const Music = new MusicEngine();
