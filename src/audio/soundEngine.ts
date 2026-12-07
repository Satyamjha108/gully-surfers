export class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private coinStreak = 0;
  private lastCoinAt = 0;
  private noiseBuffer: AudioBuffer | null = null;

  constructor(musicEnabled: boolean, sfxEnabled: boolean) {
    this.musicEnabled = musicEnabled;
    this.sfxEnabled = sfxEnabled;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.buildNoiseBuffer();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.ensureMusic();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicAudio) {
      if (enabled) {
        void this.musicAudio.play().catch(() => {});
      } else {
        this.musicAudio.pause();
      }
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public startMusic(): void {
    this.ensureMusic();
    if (this.musicAudio && this.musicEnabled) {
      this.musicAudio.volume = 0.38;
      void this.musicAudio.play().catch(() => {});
    }
  }

  public duckMusic(ducked: boolean): void {
    if (this.musicAudio) {
      this.musicAudio.volume = ducked ? 0.14 : 0.38;
    }
  }

  private ensureMusic(): void {
    if (this.musicAudio) return;
    const audio = new Audio('./audio/gully-beat.mp3');
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.38;
    this.musicAudio = audio;
    if (this.musicEnabled) {
      void audio.play().catch(() => {});
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const length = this.ctx.sampleRate * 0.6;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ensureSfxReady(): AudioContext | null {
    if (!this.sfxEnabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  public playUiClick(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playSwipe(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.08);
    filter.Q.value = 1.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.1);
  }

  public playJump(superShoes = false): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = superShoes ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(superShoes ? 260 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(superShoes ? 780 : 540, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playRoll(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playCoin(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCoinAt < 480) {
      this.coinStreak = Math.min(10, this.coinStreak + 1);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinAt = nowMs;

    // Pentatonic major steps (Subway Surfers signature rising coin chime)
    const semitones = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const baseFreq = 880 * Math.pow(2, semitones[this.coinStreak] / 12);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.setValueAtTime(baseFreq * 1.498, now + 0.045);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playPowerUp(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.05;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  public playHoverboard(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.24);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playStumble(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(45, now + 0.16);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(thudGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.19);

    // Police whistle trill
    const whistle = ctx.createOscillator();
    const wGain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(2650, now + 0.06);
    lfo.frequency.setValueAtTime(32, now + 0.06);
    lfoGain.gain.setValueAtTime(140, now + 0.06);
    lfo.connect(lfoGain).connect(whistle.frequency);
    wGain.gain.setValueAtTime(0.001, now);
    wGain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    whistle.connect(wGain).connect(ctx.destination);
    lfo.start(now + 0.06);
    whistle.start(now + 0.06);
    lfo.stop(now + 0.37);
    whistle.stop(now + 0.37);
  }

  public playCrash(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.35);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.37);
    }
    this.playStumble();
  }

  public playHonk(): void {
    const ctx = this.ensureSfxReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.13].forEach((offset) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(392, now + offset);
      osc2.frequency.setValueAtTime(493.88, now + offset);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      gain.gain.setValueAtTime(0.055, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(ctx.destination);
      osc1.start(now + offset);
      osc2.start(now + offset);
      osc1.stop(now + offset + 0.1);
      osc2.stop(now + offset + 0.1);
    });
  }
}
