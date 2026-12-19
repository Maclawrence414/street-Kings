class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;

  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private screechSource: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;

  public configure(sfx: boolean, music: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    if (!sfx) {
      this.stopContinuousLoops();
    }
    if (!music) {
      this.stopMusic();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startRaceLoops(): void {
    if (this.sfxEnabled) {
      const ctx = this.ensureContext();
      if (ctx && !this.engineOscA) {
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        oscA.type = 'sawtooth';
        oscB.type = 'triangle';
        oscA.frequency.value = 65;
        oscB.frequency.value = 130;

        filter.type = 'lowpass';
        filter.frequency.value = 320;

        gain.gain.value = 0.0001;

        oscA.connect(filter);
        oscB.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        oscA.start();
        oscB.start();

        this.engineOscA = oscA;
        this.engineOscB = oscB;
        this.engineFilter = filter;
        this.engineGain = gain;
      }

      if (ctx && !this.screechSource) {
        const bufferSize = ctx.sampleRate * 1.5;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1650;
        bp.Q.value = 5.5;

        const gain = ctx.createGain();
        gain.gain.value = 0.0001;

        src.connect(bp);
        bp.connect(gain);
        gain.connect(ctx.destination);
        src.start();

        this.screechSource = src;
        this.screechGain = gain;
      }
    }

    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusic();
    }
  }

  public updateTelemetry(speedNorm: number, driftIntensity: number, nitroActive: boolean): void {
    if (!this.sfxEnabled || !this.ctx || !this.engineOscA || !this.engineOscB || !this.engineGain || !this.engineFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    const baseFreq = 58 + speedNorm * 135 + (nitroActive ? 42 : 0);
    this.engineOscA.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.98, t, 0.04);
    this.engineFilter.frequency.setTargetAtTime(260 + speedNorm * 1100 + (nitroActive ? 500 : 0), t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.032 + speedNorm * 0.035 + (nitroActive ? 0.018 : 0), t, 0.05);

    if (this.screechGain) {
      const screechVol = Math.min(0.045, Math.max(0.0001, driftIntensity * 0.04));
      this.screechGain.gain.setTargetAtTime(screechVol, t, 0.04);
    }
  }

  public stopContinuousLoops(): void {
    try {
      if (this.engineOscA) {
        this.engineOscA.stop();
        this.engineOscA.disconnect();
      }
      if (this.engineOscB) {
        this.engineOscB.stop();
        this.engineOscB.disconnect();
      }
      if (this.engineGain) this.engineGain.disconnect();
      if (this.screechSource) {
        this.screechSource.stop();
        this.screechSource.disconnect();
      }
      if (this.screechGain) this.screechGain.disconnect();
    } catch {
      // ignore already stopped
    }
    this.engineOscA = null;
    this.engineOscB = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.screechSource = null;
    this.screechGain = null;
  }

  public stopAll(): void {
    this.stopContinuousLoops();
    this.stopMusic();
  }

  public playCountdown(isGo: boolean): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174, now + 0.22);
    }
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.36 : 0.18));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isGo ? 0.38 : 0.2));
  }

  public playCoin(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playNitroBurst(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playCollision(intensity = 1): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140 * (0.9 + Math.random() * 0.2), now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(Math.min(0.14, 0.08 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playFinish(won: boolean): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  private startMusic(): void {
    if (this.musicTimer !== null || !this.musicEnabled) return;
    const bassPattern = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const leadPattern = [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25];
    this.musicStep = 0;

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const step = this.musicStep % bassPattern.length;
      this.musicStep++;

      // Bass pulse
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(bassPattern[step], now);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      bassGain.gain.setValueAtTime(0.025, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      bassOsc.connect(filter);
      filter.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.18);

      // Lead synth arpeggio
      const leadFreq = leadPattern[step];
      if (leadFreq > 0) {
        const leadOsc = ctx.createOscillator();
        const leadGain = ctx.createGain();
        leadOsc.type = 'triangle';
        leadOsc.frequency.setValueAtTime(leadFreq, now);
        leadGain.gain.setValueAtTime(0.018, now);
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        leadOsc.connect(leadGain);
        leadGain.connect(ctx.destination);
        leadOsc.start(now);
        leadOsc.stop(now + 0.16);
      }
    }, 185);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audioEngine = new ArcadeAudioEngine();
