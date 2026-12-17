// Звуки й музика синтезом (WebAudio), без файлів.
const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
/** Гармонія по такту: корінь баса й тризвук (MIDI). */
const CHORDS = [
  [36, [60, 64, 67]],
  [43, [59, 62, 67]],
  [45, [60, 64, 69]],
  [41, [60, 65, 69]],
] as const;
const ARP = [0, 2, 1, 2, 0, 1, 2, 1];
const BEAT = 60 / 116 / 4; // шістнадцята

export class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private mus!: GainNode;
  private noise!: AudioBuffer;
  private eng?: OscillatorNode;
  private engG?: GainNode;
  private screech?: GainNode;
  private last: Record<string, number> = {};
  private stepAt = 0;
  private stepN = 0;
  private sound = true;
  private music = true;
  private paused = false;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.paused) void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.connect(comp);
    this.mus = ctx.createGain();
    this.mus.connect(comp);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 50;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.value = 0;
    osc.connect(lp).connect(g).connect(this.master);
    osc.start();
    this.eng = osc;
    this.engG = g;
    // постійний шум: вереск шин (гучність керується щокадру)
    const loop = (freq: number, q: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const v = ctx.createGain();
      v.gain.value = 0;
      s.connect(f).connect(v).connect(this.master);
      s.start();
      return v;
    };
    this.screech = loop(2100, 6);
    this.stepAt = ctx.currentTime + 0.2;
    this.set(this.sound, this.music);
  }

  set(sound: boolean, music: boolean): void {
    this.sound = sound;
    this.music = music;
    if (!this.ctx) return;
    this.master.gain.value = sound ? 0.5 : 0;
    this.mus.gain.value = music ? 0.16 : 0;
  }

  /** Вкладку згорнули або йде реклама. */
  pause(on: boolean): void {
    this.paused = on;
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private ok(name: string, gap: number): AudioContext | null {
    const ctx = this.ctx;
    if (!ctx || !this.sound || ctx.state !== 'running') return null;
    const now = ctx.currentTime;
    if ((this.last[name] ?? -1) + gap > now) return null;
    this.last[name] = now;
    return ctx;
  }

  private burst(ctx: AudioContext, dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'bandpass', at = 0, out: AudioNode = this.master): void {
    const t0 = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  private tone(ctx: AudioContext, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', at = 0, out: AudioNode = this.master): void {
    const t0 = ctx.currentTime + at;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(out);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  clack(): void {
    const c = this.ok('clack', 0.05);
    if (!c) return;
    this.burst(c, 0.05, 2600, 3, 0.6);
    this.tone(c, 900, 260, 0.07, 0.25, 'square');
    this.tone(c, 1400, 700, 0.05, 0.12, 'square', 0.06);
  }
  thump(p: number): void {
    const c = this.ok('thump', 0.035);
    if (!c) return;
    this.tone(c, 150, 45, 0.2, 0.55 * p);
    this.burst(c, 0.14, 900, 1, 0.35 * p);
  }
  coin(): void {
    const c = this.ok('coin', 0.05);
    if (!c) return;
    this.tone(c, 988, 988, 0.06, 0.07, 'square');
    this.tone(c, 1318, 1318, 0.12, 0.07, 'square', 0.06);
  }
  snap(): void {
    const c = this.ok('snap', 0.2);
    if (!c) return;
    this.burst(c, 0.3, 3200, 0.7, 0.7, 'highpass');
    this.tone(c, 1300, 120, 0.4, 0.35, 'triangle');
    this.tone(c, 90, 40, 0.3, 0.5);
  }
  /** Трос рипить від натягу: що ближче до розриву, то вище. */
  creak(s: number): void {
    const c = this.ok('creak', 0.16 - 0.08 * s);
    if (!c) return;
    const f = 140 + 260 * s + Math.random() * 40;
    this.tone(c, f, f * 1.25, 0.07, 0.05 + 0.1 * s, 'sawtooth');
  }
  boom(): void {
    const c = this.ok('boom', 0.06);
    if (!c) return;
    this.tone(c, 130, 28, 0.5, 0.9);
    this.burst(c, 0.5, 500, 0.5, 0.8, 'lowpass');
  }
  /** Магніт зняв річ із хвоста: що довша серія, то вища нота. */
  lift(n: number): void {
    const c = this.ok('lift', 0.04);
    if (!c) return;
    const f = NOTE(60 + Math.min(24, n));
    this.tone(c, f * 0.7, f * 1.5, 0.12, 0.12, 'triangle');
  }
  /** Прес: удар + каса, мелодія піднімається мажорною гамою. */
  crush(n: number): void {
    const c = this.ok('crush', 0.05);
    if (!c) return;
    this.tone(c, 120, 38, 0.16, 0.6);
    this.burst(c, 0.12, 1600, 1, 0.35);
    const maj = [0, 2, 4, 5, 7, 9, 11];
    const k = Math.min(20, n);
    const f = NOTE(67 + maj[k % 7] + 12 * Math.floor(k / 7));
    this.tone(c, f, f, 0.16, 0.16, 'square', 0.03);
    this.tone(c, f * 2, f * 2, 0.22, 0.08, 'sine', 0.06);
  }
  buy(): void {
    const c = this.ok('buy', 0.05);
    if (!c) return;
    [72, 76, 79, 84].forEach((n, i) => this.tone(c, NOTE(n), NOTE(n), 0.16, 0.16, 'square', i * 0.055));
  }
  deny(): void {
    const c = this.ok('deny', 0.15);
    if (!c) return;
    this.tone(c, 200, 140, 0.16, 0.22, 'square');
  }
  fanfare(): void {
    const c = this.ok('fan', 0.5);
    if (!c) return;
    [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => {
      this.tone(c, NOTE(n), NOTE(n), 0.28, 0.18, 'square', i * 0.1);
      this.tone(c, NOTE(n - 12), NOTE(n - 12), 0.3, 0.2, 'triangle', i * 0.1);
    });
    this.burst(c, 0.7, 6000, 0.5, 0.15, 'highpass', 0.6);
  }
  yelp(): void {
    const c = this.ok('yelp', 0.25);
    if (!c) return;
    const f = 500 + Math.random() * 500;
    this.tone(c, f, f * 1.7, 0.12, 0.1, 'triangle');
    this.tone(c, f * 1.7, f * 0.9, 0.16, 0.1, 'triangle', 0.1);
  }

  /** Щокадру: двигун, шини й музика. */
  update(speed01: number, throttle: number, drift: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.eng || !this.engG) return;
    const t = ctx.currentTime;
    this.eng.frequency.setTargetAtTime(42 + speed01 * 95 + throttle * 12, t, 0.08);
    this.engG.gain.setTargetAtTime(0.04 + 0.04 * throttle, t, 0.1);
    this.screech!.gain.setTargetAtTime(0.14 * drift, t, 0.05);
    if (this.stepAt < t - 0.5) this.stepAt = t;
    while (this.stepAt < t + 0.12) {
      if (this.music) this.beat(ctx, this.stepAt - t, this.stepN);
      this.stepN++;
      this.stepAt += BEAT;
    }
  }

  private beat(ctx: AudioContext, at: number, n: number): void {
    const s = n % 16;
    const bar = Math.floor(n / 16);
    const [root, tri] = CHORDS[bar % 4];
    const m = this.mus;
    const full = bar % 16 >= 4;
    if (s === 0 || s === 8 || (s === 10 && bar % 2)) this.tone(ctx, 130, 45, 0.16, 0.9, 'sine', at, m);
    if (s === 4 || s === 12) this.burst(ctx, 0.13, 1900, 0.8, 0.55, 'bandpass', at, m);
    if (full && s % 2 === 0) this.burst(ctx, 0.035, 8000, 1, s % 4 === 2 ? 0.28 : 0.14, 'highpass', at, m);
    if ([0, 3, 6, 8, 11, 14].includes(s)) {
      const f = NOTE(root + (s === 6 || s === 14 ? 12 : 0));
      this.tone(ctx, f, f, 0.16, 0.5, 'triangle', at, m);
    }
    if (full && s % 2 === 0) {
      const f = NOTE(tri[ARP[s / 2]] + (bar % 8 >= 4 && s >= 8 ? 12 : 0));
      this.tone(ctx, f, f, 0.14, 0.16, 'square', at, m);
    }
    if (s === 2 || s === 6 || s === 10 || s === 14) for (const q of tri) this.tone(ctx, NOTE(q), NOTE(q), 0.08, 0.09, 'sawtooth', at, m);
  }
}
