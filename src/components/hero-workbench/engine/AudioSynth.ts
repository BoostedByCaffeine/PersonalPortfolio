/**
 * Procedural Web Audio API synthesizer for AV-WORKBENCH.
 * Muted by default; only creates/resumes AudioContext upon explicit user unmute.
 * Zero external audio assets.
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = true;
  private noiseBuffer: AudioBuffer | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (!nextMuted) {
      this.ensureContext();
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

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
