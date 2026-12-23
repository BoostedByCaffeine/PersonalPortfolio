import type {
  AmbientAudioBed,
  PrinterFoleyProfile,
  UiSoundscapeMode,
} from '../../../lib/siteExperience';

/**
 * Procedural Web Audio API synthesizer for AV-WORKBENCH & modular hero studio.
 * Muted by default; only creates/resumes AudioContext upon explicit user unmute.
 * Zero external audio assets.
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = true;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientBed: AmbientAudioBed = 'none';
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private vinylPopTimer: number | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (!nextMuted) {
      this.ensureContext();
      this.syncAmbientBed();
    } else {
      this.stopAmbientNodes();
    }
  }

  public setAmbientBed(bed: AmbientAudioBed): void {
    this.ambientBed = bed;
    if (!this.muted) {
      this.syncAmbientBed();
    } else {
      this.stopAmbientNodes();
    }
  }

  public getAmbientBed(): AmbientAudioBed {
    return this.ambientBed;
  }

  private stopAmbientNodes(): void {
    if (this.vinylPopTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.vinylPopTimer);
      this.vinylPopTimer = null;
    }
    try {
      this.ambientSource?.stop();
    } catch {
      // Ignore already stopped
    }
    try {
      this.ambientSource?.disconnect();
      this.ambientFilter?.disconnect();
      this.ambientGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.ambientSource = null;
    this.ambientFilter = null;
    this.ambientGain = null;
  }

  private syncAmbientBed(): void {
    this.stopAmbientNodes();
    if (this.muted || this.ambientBed === 'none') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const durationSec = 2.0;
    const buffer = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * durationSec),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    let last = 0;
    let seed = 44719;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = ((seed >>> 16) / 32768) - 1;
      if (this.ambientBed === 'rain') {
        last = (last + 0.08 * white) / 1.08;
        data[i] = last * 2.2 + white * 0.14;
      } else if (this.ambientBed === 'vinyl') {
        last = (last + 0.03 * white) / 1.03;
        data[i] = last * 0.6;
      } else {
        // cafe warm murmur floor
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 1.4;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (this.ambientBed === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1250;
      filter.Q.value = 0.65;
    } else if (this.ambientBed === 'vinyl') {
      filter.type = 'lowpass';
      filter.frequency.value = 900;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.9;
    }

    const gain = ctx.createGain();
    gain.gain.value =
      this.ambientBed === 'rain'
        ? 0.035
        : this.ambientBed === 'vinyl'
          ? 0.018
          : 0.024;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.ambientSource = source;
    this.ambientFilter = filter;
    this.ambientGain = gain;

    if (this.ambientBed === 'vinyl' && typeof window !== 'undefined') {
      this.vinylPopTimer = window.setInterval(() => {
        if (this.muted || this.ambientBed !== 'vinyl') return;
        if (Math.random() < 0.35) {
          this.playFilteredNoise(0.008, 3200 + Math.random() * 1800, 3.0, 0.016, 0);
        }
      }, 280);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playBlip(660, 0.05);
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 918273;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = ((seed >>> 16) / 32768) - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(30, freqEnd),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playFilteredNoise(
    duration: number,
    filterFreq: number,
    q: number,
    gainPeak: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  public playDiskInsert(): void {
    // Mechanical latch click + brief stepper motor seek whir
    this.playFilteredNoise(0.045, 1100, 1.8, 0.14, 0);
    this.playTone(145, 72, 0.06, 'triangle', 0.11, 0.02);
    this.playTone(110, 148, 0.18, 'sawtooth', 0.035, 0.12);
    this.playFilteredNoise(0.16, 480, 3.0, 0.05, 0.14);
    this.playTone(520, 780, 0.07, 'square', 0.045, 0.34);
  }

  public playDiskEject(): void {
    // Spring latch release + slide out
    this.playTone(210, 95, 0.07, 'triangle', 0.12, 0);
    this.playFilteredNoise(0.08, 1400, 1.4, 0.11, 0.03);
    this.playTone(420, 260, 0.08, 'square', 0.04, 0.11);
  }

  public playTick(): void {
    this.playTone(720, 520, 0.03, 'triangle', 0.045, 0);
  }

  public playSwitchClick(): void {
    // Crisp pocket-hardware mechanical micro-switch transient (Braun / TE tactile click)
    this.playFilteredNoise(0.018, 2200, 2.4, 0.06, 0);
    this.playTone(940, 560, 0.022, 'triangle', 0.042, 0.002);
  }

  public playUsagiChirp(): void {
    // Playful two-note cheerful chirp when tapping McDonald's Crew Usagi
    this.playTone(740, 880, 0.055, 'triangle', 0.055, 0);
    this.playTone(960, 1140, 0.065, 'triangle', 0.05, 0.065);
  }

  public playCompanionChirp(): void {
    // Friendly WALL-E inspired servo chirp triad
    this.playTone(520, 680, 0.06, 'sine', 0.05, 0);
    this.playTone(840, 1020, 0.05, 'triangle', 0.04, 0.065);
    this.playTone(760, 920, 0.07, 'sine', 0.045, 0.12);
  }

  public playAlertBuzz(): void {
    this.playTone(190, 145, 0.12, 'sawtooth', 0.05, 0);
  }

  public playPrinterFeed(): void {
    // Subtle rhythmic thermal stepper-motor ticks across the 750ms paper feed stage
    const steps = [0, 0.11, 0.22, 0.34, 0.46, 0.58];
    for (let i = 0; i < steps.length; i++) {
      const delay = steps[i];
      this.playFilteredNoise(0.022, 1850 + (i % 2) * 260, 3.2, 0.026, delay);
      this.playTone(260 + (i % 2) * 40, 195, 0.024, 'triangle', 0.018, delay);
    }
  }

  public playPaperTear(): void {
    // Crisp brief archival paper tear across the serrated platinum tear bar
    this.playFilteredNoise(0.052, 2600, 1.8, 0.036, 0);
    this.playTone(620, 380, 0.03, 'triangle', 0.016, 0.012);
  }

  public playPinSnap(): void {
    // Tactile low-mid steel pushpin / drafting-tape settle snap
    this.playTone(320, 138, 0.026, 'triangle', 0.036, 0);
    this.playFilteredNoise(0.016, 1500, 2.2, 0.024, 0);
  }

  public playAdminChime(): void {
    // Subtle quiet two-tone harmonic chime (D5 -> A5) when hidden studio console unlocks
    this.playTone(587.33, 587.33, 0.075, 'sine', 0.03, 0);
    this.playTone(880, 880, 0.12, 'triangle', 0.028, 0.085);
  }

  public playBlip(freq = 540, duration = 0.065): void {
    this.playTone(freq, freq * 1.18, duration, 'square', 0.055, 0);
  }

  public playPowerUp(): void {
    this.playTone(440, 660, 0.08, 'square', 0.055, 0);
    this.playTone(660, 990, 0.11, 'square', 0.055, 0.075);
  }

  public playLaser(): void {
    this.playTone(980, 240, 0.09, 'square', 0.05, 0);
  }

  public playExplosion(): void {
    this.playFilteredNoise(0.24, 340, 0.85, 0.15, 0);
    this.playTone(130, 42, 0.22, 'sawtooth', 0.075, 0);
  }

  public playLevelClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.11, 'square', 0.055, idx * 0.095);
    });
  }

  public playGameOver(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.94, 0.16, 'triangle', 0.08, idx * 0.13);
    });
  }

  public playExorcismPulse(): void {
    this.playTone(220, 290, 0.07, 'square', 0.032, 0);
    this.playFilteredNoise(0.055, 1650, 2.2, 0.04, 0);
  }

  public playHorrorStinger(): void {
    // Low dissonant tritone + static burst inspired by 1987 8-bit MORTIS screens
    this.playTone(98, 65.4, 0.42, 'sawtooth', 0.095, 0);
    this.playTone(138.6, 92.5, 0.42, 'square', 0.065, 0.02);
    this.playFilteredNoise(0.28, 420, 1.1, 0.09, 0.04);
  }

  public playUiSound(
    mode: UiSoundscapeMode,
    kind: 'click' | 'hover' | 'toggle' = 'click',
  ): void {
    if (mode === 'silent' || this.muted) return;
    if (mode === 'mechanical') {
      if (kind === 'hover') {
        this.playFilteredNoise(0.01, 3100, 3.2, 0.012, 0);
      } else {
        this.playFilteredNoise(0.018, 2200, 2.2, 0.04, 0);
        this.playTone(kind === 'toggle' ? 760 : 920, 420, 0.024, 'triangle', 0.028, 0.002);
      }
    } else if (mode === 'analog-clicks') {
      if (kind === 'hover') {
        this.playTone(340, 260, 0.014, 'sine', 0.012, 0);
      } else {
        this.playTone(kind === 'toggle' ? 480 : 380, 180, 0.028, 'sine', 0.036, 0);
      }
    } else if (mode === 'crt-chirps') {
      if (kind === 'hover') {
        this.playTone(880, 1020, 0.018, 'square', 0.01, 0);
      } else {
        this.playTone(kind === 'toggle' ? 660 : 580, 940, 0.032, 'square', 0.022, 0);
      }
    }
  }

  public playRelayClick(): void {
    this.playFilteredNoise(0.022, 1800, 2.6, 0.055, 0);
    this.playTone(320, 140, 0.028, 'triangle', 0.04, 0.004);
  }

  public playCoinClink(): void {
    this.playTone(1760, 2093, 0.08, 'sine', 0.045, 0);
    this.playTone(2637, 2637, 0.16, 'triangle', 0.032, 0.045);
  }

  public playWaterPour(): void {
    for (let i = 0; i < 6; i++) {
      this.playFilteredNoise(0.09, 1100 + i * 220, 2.0, 0.026, i * 0.08);
      this.playTone(360 + i * 90, 520 + i * 80, 0.045, 'sine', 0.015, i * 0.085);
    }
  }

  public playBrassChime(): void {
    this.playTone(659.25, 659.25, 0.22, 'sine', 0.04, 0);
    this.playTone(987.77, 987.77, 0.34, 'triangle', 0.032, 0.06);
  }

  public playPrinterFoley(
    profile: PrinterFoleyProfile,
    phase: 'feed' | 'tear' | 'reload',
  ): void {
    if (profile === 'silent' || this.muted) return;
    if (phase === 'tear') {
      if (profile === 'mechanical-clicks') {
        this.playRelayClick();
      }
      this.playPaperTear();
      return;
    }
    if (phase === 'reload') {
      this.playFilteredNoise(0.14, 720, 1.5, 0.04, 0);
      this.playTone(240, 420, 0.12, 'triangle', 0.028, 0.12);
      return;
    }
    if (profile === 'thermal-whir') {
      this.playPrinterFeed();
    } else if (profile === 'mechanical-clicks') {
      const steps = [0, 0.085, 0.17, 0.255, 0.34, 0.425, 0.51];
      steps.forEach((d, idx) => {
        this.playFilteredNoise(0.016, 2100 + (idx % 2) * 200, 2.8, 0.034, d);
      });
    } else if (profile === 'dot-matrix-buzz') {
      for (let i = 0; i < 8; i++) {
        this.playTone(540 + (i % 3) * 140, 460, 0.042, 'sawtooth', 0.016, i * 0.08);
      }
    }
  }

  public dispose(): void {
    this.stopAmbientNodes();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
