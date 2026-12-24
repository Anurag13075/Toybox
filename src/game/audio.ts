import { GameSettings } from './types';

class RacingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private motorOsc: OscillatorNode | null = null;
  private motorSubOsc: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private driftNoiseGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private settings: GameSettings | null = null;
  private racingActive = false;
  private systemMuted = false;

  unlock(settings: GameSettings): void {
    this.settings = settings;
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.setupMotorLoop();
      this.startMusicLoop();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.applySettings(settings);
  }

  setSystemMute(muted: boolean): void {
    this.systemMuted = muted;
    if (this.settings) {
      this.applySettings(this.settings);
    }
    if (this.ctx) {
      if (muted && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!muted && !this.settings?.muted && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const effectiveMuted = settings.muted || this.systemMuted;
    this.masterGain.gain.setTargetAtTime(effectiveMuted ? 0 : 1, now, 0.04);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.28, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume * 0.55, now, 0.05);
  }

  private setupMotorLoop(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.motorGain = this.ctx.createGain();
    this.motorGain.gain.value = 0;

    const motorFilter = this.ctx.createBiquadFilter();
    motorFilter.type = 'lowpass';
    motorFilter.frequency.value = 950;

    this.motorOsc = this.ctx.createOscillator();
    this.motorOsc.type = 'sawtooth';
    this.motorOsc.frequency.value = 110;

    this.motorSubOsc = this.ctx.createOscillator();
    this.motorSubOsc.type = 'triangle';
    this.motorSubOsc.frequency.value = 55;

    this.motorOsc.connect(motorFilter);
    this.motorSubOsc.connect(motorFilter);
    motorFilter.connect(this.motorGain);
    this.motorGain.connect(this.sfxGain);
    this.motorOsc.start();
    this.motorSubOsc.start();

    // Filtered noise for drift tire screech
    const bufferSize = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1450;
    band.Q.value = 2.6;

    this.driftNoiseGain = this.ctx.createGain();
    this.driftNoiseGain.gain.value = 0;

    noise.connect(band);
    band.connect(this.driftNoiseGain);
    this.driftNoiseGain.connect(this.sfxGain);
    noise.start();
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Upbeat sunny arcade racing synth bass & arpeggio
    const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    const bass = [130.81, 130.81, 164.81, 164.81, 146.83, 146.83, 196.0, 174.61];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.settings?.muted || this.systemMuted) return;
      const now = this.ctx.currentTime;
      const idx = this.musicStep % melody.length;
      this.musicStep++;

      const lead = this.ctx.createOscillator();
      const leadG = this.ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(melody[idx] * (this.racingActive ? 1 : 0.75), now);
      leadG.gain.setValueAtTime(0.001, now);
      leadG.gain.linearRampToValueAtTime(0.22, now + 0.02);
      leadG.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      lead.connect(leadG);
      leadG.connect(this.musicGain);
      lead.start(now);
      lead.stop(now + 0.21);

      const b = this.ctx.createOscillator();
      const bG = this.ctx.createGain();
      b.type = 'sine';
      b.frequency.setValueAtTime(bass[idx], now);
      bG.gain.setValueAtTime(0.28, now);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      b.connect(bG);
      bG.connect(this.musicGain);
      b.start(now);
      b.stop(now + 0.22);
    }, 220);
  }

  updateMotor(speed: number, isDrifting: boolean, isBoosting: boolean, active: boolean): void {
    this.racingActive = active;
    if (!this.ctx || !this.motorGain || !this.motorOsc || !this.motorSubOsc || !this.driftNoiseGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftNoiseGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const norm = Math.min(1.4, Math.abs(speed) / 42);
    const freq = 98 + norm * 310 + (isBoosting ? 95 : 0);
    this.motorOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.motorSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
    this.motorGain.gain.setTargetAtTime(0.05 + norm * 0.09, now, 0.06);
    this.driftNoiseGain.gain.setTargetAtTime(isDrifting ? 0.14 : 0, now, 0.04);
  }

  playTone(freq: number, duration: number, type: OscillatorType = 'triangle', volume = 0.25, slideTo?: number): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCountdown(go: boolean): void {
    this.playTone(go ? 880 : 440, go ? 0.34 : 0.16, 'triangle', 0.32);
  }

  playBoost(): void {
    this.playTone(260, 0.32, 'sawtooth', 0.24, 720);
  }

  playJump(): void {
    this.playTone(220, 0.24, 'sine', 0.26, 620);
  }

  playLapBell(): void {
    this.playTone(660, 0.15, 'triangle', 0.28);
    setTimeout(() => this.playTone(990, 0.28, 'triangle', 0.28), 110);
  }

  playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.28, 'triangle', 0.3), idx * 120);
    });
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const racingAudio = new RacingAudioEngine();
