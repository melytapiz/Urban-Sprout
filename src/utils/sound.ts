/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

class SoundFX {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private _enabled: boolean = true;
  private _volume: number = 0.8;
  private unlockBound: boolean = false;
  private unlocked: boolean = false;
  private lastDripTime: number = 0;

  constructor() {
    this.initUnlock();
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  public set enabled(val: boolean) {
    this._enabled = Boolean(val);
    this.applyMasterGain();
  }

  public get volume(): number {
    return this._volume;
  }

  public set volume(val: number) {
    this._volume = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 0.8));
    this.applyMasterGain();
  }

  private applyMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    try {
      const target = this._enabled ? this._volume : 0;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    } catch {
      // Ignore Web Audio timing errors
    }
  }

  private createContextIfNeeded(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext || (window as unknown as WebkitAudioWindow).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(
          this._enabled ? this._volume : 0,
          this.ctx.currentTime,
        );
        this.masterGain.connect(this.ctx.destination);
        this.buildNoiseBuffer(this.ctx);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private buildNoiseBuffer(ctx: AudioContext) {
    try {
      const length = Math.floor(ctx.sampleRate * 0.5);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    } catch {
      this.noiseBuffer = null;
    }
  }

  private handleUserGesture = () => {
    const ctx = this.createContextIfNeeded();
    if (!ctx) return;

    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().then(() => {
          if (ctx.state === 'running') {
            this.unlocked = true;
            this.removeUnlockListeners();
          }
        }).catch(() => {});
      } else if (ctx.state === 'running') {
        this.unlocked = true;
      }

      // Play a silent 1-sample buffer to unlock iOS / mobile Safari hardware audio
      const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      const zeroGain = ctx.createGain();
      zeroGain.gain.setValueAtTime(0, ctx.currentTime);
      src.connect(zeroGain);
      zeroGain.connect(ctx.destination);
      src.start(ctx.currentTime);

      if (ctx.state === 'running') {
        this.unlocked = true;
        this.removeUnlockListeners();
      }
    } catch {
      // Ignore unlock errors on restricted browsers
    }
  };

  private removeUnlockListeners() {
    if (typeof window === 'undefined' || !this.unlockBound) return;
    window.removeEventListener('pointerdown', this.handleUserGesture, true);
    window.removeEventListener('touchstart', this.handleUserGesture, true);
    window.removeEventListener('mousedown', this.handleUserGesture, true);
    window.removeEventListener('keydown', this.handleUserGesture, true);
    window.removeEventListener('click', this.handleUserGesture, true);
    this.unlockBound = false;
  }

  public initUnlock() {
    if (typeof window === 'undefined' || this.unlockBound || this.unlocked) return;
    this.unlockBound = true;
    window.addEventListener('pointerdown', this.handleUserGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', this.handleUserGesture, { capture: true, passive: true });
    window.addEventListener('mousedown', this.handleUserGesture, { capture: true, passive: true });
    window.addEventListener('keydown', this.handleUserGesture, { capture: true, passive: true });
    window.addEventListener('click', this.handleUserGesture, { capture: true, passive: true });
  }

  private getReadyBus(): { ctx: AudioContext; out: GainNode; now: number } | null {
    if (!this._enabled || this._volume <= 0.01) return null;
    const ctx = this.createContextIfNeeded();
    if (!ctx || !this.masterGain) return null;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
      return null;
    }
    if (ctx.state !== 'running') return null;

    this.applyMasterGain();
    return { ctx, out: this.masterGain, now: ctx.currentTime };
  }

  private playTone(
    bus: { ctx: AudioContext; out: GainNode; now: number },
    opts: {
      type?: OscillatorType;
      freqStart: number;
      freqEnd?: number;
      delay?: number;
      duration: number;
      peakGain: number;
      attack?: number;
    },
  ) {
    const { ctx, out, now } = bus;
    const start = now + (opts.delay || 0);
    const attack = opts.attack ?? 0.008;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freqStart, start);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.freqEnd),
        start + opts.duration * 0.88,
      );
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.peakGain, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + opts.duration + 0.02);
  }

  playClick() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      this.playTone(bus, {
        type: 'triangle',
        freqStart: 540,
        freqEnd: 740,
        duration: 0.055,
        peakGain: 0.11,
        attack: 0.004,
      });
    } catch {
      // Ignore audio errors
    }
  }

  playSoil() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      const { ctx, out, now } = bus;
      this.playTone(bus, {
        type: 'triangle',
        freqStart: 135,
        freqEnd: 46,
        duration: 0.16,
        peakGain: 0.24,
        attack: 0.006,
      });

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(380, now);
        filter.Q.setValueAtTime(1.4, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        src.start(now);
        src.stop(now + 0.17);
      }
    } catch {
      // Ignore
    }
  }

  playSeed() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      this.playTone(bus, {
        type: 'sine',
        freqStart: 350,
        freqEnd: 520,
        duration: 0.075,
        peakGain: 0.14,
      });
      this.playTone(bus, {
        type: 'triangle',
        freqStart: 560,
        freqEnd: 680,
        delay: 0.045,
        duration: 0.08,
        peakGain: 0.11,
      });
    } catch {
      // Ignore
    }
  }

  playWater() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      const { ctx, out, now } = bus;
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(860, now);
        filter.frequency.exponentialRampToValueAtTime(1480, now + 0.32);
        filter.Q.setValueAtTime(2.0, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        noise.start(now);
        noise.stop(now + 0.35);
      }

      // Soft droplet sparkles
      this.playTone(bus, {
        type: 'sine',
        freqStart: 680,
        freqEnd: 1020,
        delay: 0.06,
        duration: 0.09,
        peakGain: 0.09,
      });
      this.playTone(bus, {
        type: 'sine',
        freqStart: 880,
        freqEnd: 1240,
        delay: 0.15,
        duration: 0.09,
        peakGain: 0.08,
      });
    } catch {
      // Ignore
    }
  }

  playDrip() {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastDripTime < 750) return;
    const bus = this.getReadyBus();
    if (!bus) return;
    this.lastDripTime = nowMs;
    try {
      this.playTone(bus, {
        type: 'sine',
        freqStart: 640,
        freqEnd: 1180,
        duration: 0.095,
        peakGain: 0.09,
        attack: 0.005,
      });
    } catch {
      // Ignore
    }
  }

  playFertilizer() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      [523.25, 659.25, 987.77].forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'sine',
          freqStart: freq,
          freqEnd: freq * 1.03,
          delay: idx * 0.055,
          duration: 0.16,
          peakGain: 0.12,
        });
      });
    } catch {
      // Ignore
    }
  }

  playHarvest() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'triangle',
          freqStart: freq,
          delay: idx * 0.055,
          duration: 0.16,
          peakGain: 0.15,
        });
      });
    } catch {
      // Ignore
    }
  }

  playPurchase() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      [440, 554.37, 659.25].forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'sine',
          freqStart: freq,
          delay: idx * 0.048,
          duration: 0.14,
          peakGain: 0.14,
        });
      });
    } catch {
      // Ignore
    }
  }

  playUpgrade() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'triangle',
          freqStart: freq,
          delay: idx * 0.06,
          duration: 0.22,
          peakGain: 0.14,
        });
      });
    } catch {
      // Ignore
    }
  }

  playCoin() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      this.playTone(bus, {
        type: 'sine',
        freqStart: 987.77,
        duration: 0.11,
        peakGain: 0.18,
      });
      this.playTone(bus, {
        type: 'sine',
        freqStart: 1318.51,
        delay: 0.075,
        duration: 0.28,
        peakGain: 0.19,
      });
    } catch {
      // Ignore
    }
  }

  playOrderComplete(isVip = false) {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      const notes = isVip
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'sine',
          freqStart: freq,
          delay: idx * 0.07,
          duration: 0.26,
          peakGain: 0.16,
        });
      });
    } catch {
      // Ignore
    }
  }

  playDayEnd() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      [523.25, 440.0, 329.63].forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'sine',
          freqStart: freq,
          delay: idx * 0.11,
          duration: 0.36,
          peakGain: 0.14,
          attack: 0.02,
        });
      });
    } catch {
      // Ignore
    }
  }

  playDayStart() {
    const bus = this.getReadyBus();
    if (!bus) return;
    try {
      [440.0, 554.37, 659.25, 880.0].forEach((freq, idx) => {
        this.playTone(bus, {
          type: 'sine',
          freqStart: freq,
          delay: idx * 0.08,
          duration: 0.28,
          peakGain: 0.14,
          attack: 0.015,
        });
      });
    } catch {
      // Ignore
    }
  }
}

export const soundFX = new SoundFX();
