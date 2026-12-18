import type { RarityValue } from "@/lib/gacha-rates";

const STORAGE_KEY = "gacha-sound-muted";
const SFX_MASTER_LEVEL = 0.85;
const REVERB_RETURN_LEVEL = 0.42;
const BGM_REVERB_SEND_LEVEL = 0.14;

interface ToneOptions {
  freq: number;
  endFreq?: number;
  type?: OscillatorType;
  startOffset?: number;
  duration: number;
  peakGain: number;
  attack?: number;
  detune?: number;
  lowpassHz?: number;
  filterType?: BiquadFilterType;
  filterHz?: number;
  filterEndHz?: number;
  q?: number;
  reverbSend?: number;
  pan?: number;
}

interface NoiseOptions {
  startOffset?: number;
  duration: number;
  peakGain: number;
  attack?: number;
  filterType?: BiquadFilterType;
  filterHz: number;
  filterEndHz?: number;
  q?: number;
  reverbSend?: number;
  pan?: number;
}

interface ChordOptions {
  type?: OscillatorType;
  startOffset?: number;
  duration: number;
  peakGain: number;
  attack?: number;
  detuneSpread?: number;
  filterHz?: number;
  filterEndHz?: number;
  reverbSend?: number;
  stereoSpread?: number;
}

/**
 * Synthesizes lightweight UI and gacha sound effects via the Web Audio API
 * without external audio assets or third-party dependencies.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private mutedCache: boolean | null = null;
  private listeners = new Set<() => void>();
  private bgmRouteActive = false;
  private bgmPlaying = false;
  private bgmIntervalId: number | null = null;
  private bgmMasterGain: GainNode | null = null;
  private bgmReverbSend: GainNode | null = null;
  private bgmStep = 0;
  private visibilityListenerAttached = false;

  // Persistent master audio graph nodes (initialized lazily once per AudioContext)
  private graphReady = false;
  private sfxMasterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private masterLimiterGain: GainNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbReturnGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private readMutedFromStorage(): boolean {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(STORAGE_KEY) !== "false";
    } catch {
      return false;
    }
  }

  isMuted(): boolean {
    if (typeof window === "undefined") return false;
    if (this.mutedCache === null) {
      this.mutedCache = this.readMutedFromStorage();
    }
    return this.mutedCache;
  }

  setMuted(muted: boolean): void {
    this.mutedCache = muted;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, muted ? "true" : "false");
      } catch {
        // Ignore storage errors (e.g. private mode quota)
      }
    }

    if (this.ctx && this.graphReady) {
      const now = this.ctx.currentTime;
      const targetSfx = muted ? 0.0001 : SFX_MASTER_LEVEL;
      const targetRev = muted ? 0.0001 : REVERB_RETURN_LEVEL;
      try {
        if (this.sfxMasterGain) {
          this.sfxMasterGain.gain.cancelScheduledValues(now);
          this.sfxMasterGain.gain.setValueAtTime(
            Math.max(0.0001, this.sfxMasterGain.gain.value),
            now
          );
          this.sfxMasterGain.gain.linearRampToValueAtTime(targetSfx, now + 0.03);
        }
        if (this.reverbReturnGain) {
          this.reverbReturnGain.gain.cancelScheduledValues(now);
          this.reverbReturnGain.gain.setValueAtTime(
            Math.max(0.0001, this.reverbReturnGain.gain.value),
            now
          );
          this.reverbReturnGain.gain.linearRampToValueAtTime(targetRev, now + 0.03);
        }
      } catch {
        // Ignore gain scheduling errors
      }
    }

    if (muted) {
      this.stopBgm();
    } else if (this.bgmRouteActive && !this.isTabHidden()) {
      this.startBgm();
    }
    this.emitChange();
  }

  private isTabHidden(): boolean {
    if (typeof document === "undefined") return false;
    return document.visibilityState === "hidden";
  }

  private ensureVisibilityListener(): void {
    if (typeof document === "undefined" || this.visibilityListenerAttached) {
      return;
    }
    this.visibilityListenerAttached = true;
    document.addEventListener("visibilitychange", () => {
      if (this.isTabHidden()) {
        this.stopBgm();
      } else if (this.bgmRouteActive && !this.isMuted()) {
        this.startBgm();
      }
    });
  }

  private createHallImpulseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const durationSec = 1.65;
    const length = Math.floor(sampleRate * durationSec);
    const preDelaySamples = Math.floor(sampleRate * 0.018);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    // One-pole lowpass damping (~4200 Hz) for warm concert hall tail
    const cutoffHz = 4200;
    const rc = 1 / (2 * Math.PI * cutoffHz);
    const dt = 1 / sampleRate;
    const alpha = dt / (rc + dt);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        if (i < preDelaySamples) {
          data[i] = 0;
          continue;
        }
        const t = (i - preDelaySamples) / (length - preDelaySamples);
        const decay = Math.pow(1 - t, 2.6) * Math.exp(-3.2 * t);
        const white = Math.random() * 2 - 1;
        prev = prev + alpha * (white - prev);
        data[i] = prev * decay * 0.9;
      }
    }

    return buffer;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ensureAudioGraph(ctx: AudioContext): void {
    if (this.graphReady && this.masterCompressor && this.sfxMasterGain) {
      return;
    }

    const now = ctx.currentTime;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, now);
    compressor.knee.setValueAtTime(18, now);
    compressor.ratio.setValueAtTime(4, now);
    compressor.attack.setValueAtTime(0.004, now);
    compressor.release.setValueAtTime(0.18, now);

    const limiterGain = ctx.createGain();
    limiterGain.gain.setValueAtTime(0.92, now);

    const sfxMaster = ctx.createGain();
    sfxMaster.gain.setValueAtTime(
      this.isMuted() ? 0.0001 : SFX_MASTER_LEVEL,
      now
    );

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(1.0, now);

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createHallImpulseBuffer(ctx);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(
      this.isMuted() ? 0.0001 : REVERB_RETURN_LEVEL,
      now
    );

    sfxMaster.connect(compressor);
    reverbSend.connect(convolver);
    convolver.connect(reverbReturn);
    reverbReturn.connect(compressor);
    compressor.connect(limiterGain);
    limiterGain.connect(ctx.destination);

    this.sfxMasterGain = sfxMaster;
    this.masterCompressor = compressor;
    this.masterLimiterGain = limiterGain;
    this.reverbSendGain = reverbSend;
    this.convolver = convolver;
    this.reverbReturnGain = reverbReturn;
    this.noiseBuffer = this.createNoiseBuffer(ctx);
    this.graphReady = true;
  }

  unlockAudio(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().then(() => {
        if (this.bgmRouteActive && !this.isMuted() && !this.isTabHidden()) {
          this.startBgm();
        }
      }).catch(() => {});
    } else if (this.bgmRouteActive && !this.isMuted() && !this.isTabHidden()) {
      this.startBgm();
    }
  }

  syncBgmWithRoute(isBgmRoute: boolean): void {
    this.bgmRouteActive = isBgmRoute;
    this.ensureVisibilityListener();
    if (isBgmRoute && !this.isMuted() && !this.isTabHidden()) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  startBgm(): void {
    if (
      typeof window === "undefined" ||
      this.isMuted() ||
      !this.bgmRouteActive ||
      this.isTabHidden()
    ) {
      return;
    }

    this.ensureVisibilityListener();
    const ctx = this.getContext();
    if (!ctx || ctx.state !== "running") {
      return;
    }

    if (this.bgmPlaying) {
      return;
    }

    this.ensureAudioGraph(ctx);
    const destinationNode = this.masterCompressor ?? ctx.destination;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.6);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(920, ctx.currentTime);

    filter.connect(masterGain);
    masterGain.connect(destinationNode);

    let bgmRevSend: GainNode | null = null;
    if (this.reverbSendGain) {
      bgmRevSend = ctx.createGain();
      bgmRevSend.gain.setValueAtTime(BGM_REVERB_SEND_LEVEL, ctx.currentTime);
      masterGain.connect(bgmRevSend);
      bgmRevSend.connect(this.reverbSendGain);
    }

    this.bgmMasterGain = masterGain;
    this.bgmReverbSend = bgmRevSend;
    this.bgmPlaying = true;
    this.bgmStep = 0;

    // Gentle anime lobby chord progression: Fmaj7 -> G6 -> Em7 -> Am7
    const chords: number[][] = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
      [164.81, 196.0, 246.94, 293.66], // Em7
      [220.0, 261.63, 329.63, 392.0], // Am7
    ];
    const arpNotes = [523.25, 659.25, 587.33, 783.99, 659.25, 493.88, 523.25, 392.0];

    const playAmbientStep = () => {
      if (!this.bgmPlaying || !this.ctx || !this.bgmMasterGain) return;
      if (this.ctx.state !== "running" || this.isMuted() || this.isTabHidden()) {
        return;
      }

      const now = this.ctx.currentTime;
      const chord = chords[this.bgmStep % chords.length];
      const stepDur = 2.0;

      // Soft ambient pad voices
      for (let i = 0; i < chord.length; i++) {
        const osc = this.ctx.createOscillator();
        const voiceGain = this.ctx.createGain();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(chord[i], now);
        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(i === 0 ? 0.28 : 0.14, now + 0.45);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + stepDur + 0.2);

        osc.connect(voiceGain);
        voiceGain.connect(filter);
        osc.onended = () => {
          try {
            osc.disconnect();
            voiceGain.disconnect();
          } catch {
            // ignore
          }
        };
        osc.start(now);
        osc.stop(now + stepDur + 0.25);
      }

      // Soft bell arpeggio note
      const arpFreq = arpNotes[this.bgmStep % arpNotes.length];
      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arpOsc.type = "sine";
      arpOsc.frequency.setValueAtTime(arpFreq, now + 0.25);
      arpGain.gain.setValueAtTime(0.0001, now + 0.25);
      arpGain.gain.linearRampToValueAtTime(0.16, now + 0.32);
      arpGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
      arpOsc.connect(arpGain);
      arpGain.connect(filter);
      arpOsc.onended = () => {
        try {
          arpOsc.disconnect();
          arpGain.disconnect();
        } catch {
          // ignore
        }
      };
      arpOsc.start(now + 0.25);
      arpOsc.stop(now + 1.55);

      this.bgmStep = (this.bgmStep + 1) % 8;
    };

    playAmbientStep();
    this.bgmIntervalId = window.setInterval(playAmbientStep, 2000);
  }

  stopBgm(): void {
    this.bgmPlaying = false;
    if (this.bgmIntervalId !== null && typeof window !== "undefined") {
      window.clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }

    if (this.bgmMasterGain && this.ctx) {
      const gainNode = this.bgmMasterGain;
      const revSendNode = this.bgmReverbSend;
      const now = this.ctx.currentTime;
      try {
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(
          Math.max(0.0001, gainNode.gain.value),
          now
        );
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        window.setTimeout(() => {
          try {
            gainNode.disconnect();
            revSendNode?.disconnect();
          } catch {
            // ignore disconnect errors
          }
        }, 160);
      } catch {
        // ignore audio scheduling errors
      }
      this.bgmMasterGain = null;
      this.bgmReverbSend = null;
    }
  }

  toggleMuted(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emitChange(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === "undefined" || this.isMuted()) {
      return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (
          window as unknown as {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    this.ensureAudioGraph(this.ctx);
    return this.ctx;
  }

  private scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
    this.ensureAudioGraph(ctx);
    const {
      freq,
      endFreq,
      type = "sine",
      startOffset = 0,
      duration,
      peakGain,
      attack = 0.008,
      detune = 0,
      lowpassHz,
      filterType,
      filterHz,
      filterEndHz,
      q,
      reverbSend = 0,
      pan = 0,
    } = opts;

    const startTime = ctx.currentTime + startOffset;
    const attackEnd = startTime + Math.min(attack, duration * 0.45);
    const stopTime = startTime + duration;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    let filter: BiquadFilterNode | null = null;
    let panner: StereoPannerNode | null = null;
    let wetGain: GainNode | null = null;

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        stopTime
      );
    }
    if (detune !== 0) {
      osc.detune.setValueAtTime(detune, startTime);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, attackEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

    const resolvedFilterHz = filterHz ?? lowpassHz;
    if (resolvedFilterHz) {
      filter = ctx.createBiquadFilter();
      filter.type = filterType ?? "lowpass";
      filter.frequency.setValueAtTime(resolvedFilterHz, startTime);
      if (filterEndHz !== undefined && filterEndHz !== resolvedFilterHz) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, filterEndHz),
          stopTime
        );
      }
      if (q !== undefined) {
        filter.Q.setValueAtTime(q, startTime);
      }
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    let outputNode: AudioNode = gain;
    if (pan !== 0 && typeof ctx.createStereoPanner === "function") {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), startTime);
      gain.connect(panner);
      outputNode = panner;
    }

    const dryTarget = this.sfxMasterGain ?? ctx.destination;
    outputNode.connect(dryTarget);

    if (reverbSend > 0 && this.reverbSendGain) {
      wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(Math.min(1, reverbSend), startTime);
      outputNode.connect(wetGain);
      wetGain.connect(this.reverbSendGain);
    }

    osc.onended = () => {
      try {
        osc.disconnect();
        filter?.disconnect();
        gain.disconnect();
        panner?.disconnect();
        wetGain?.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };

    osc.start(startTime);
    osc.stop(stopTime + 0.02);
  }

  private scheduleNoise(ctx: AudioContext, opts: NoiseOptions): void {
    this.ensureAudioGraph(ctx);
    if (!this.noiseBuffer) return;

    const {
      startOffset = 0,
      duration,
      peakGain,
      attack = 0.012,
      filterType = "bandpass",
      filterHz,
      filterEndHz,
      q = 1.4,
      reverbSend = 0,
      pan = 0,
    } = opts;

    const startTime = ctx.currentTime + startOffset;
    const attackEnd = startTime + Math.min(attack, duration * 0.45);
    const stopTime = startTime + duration;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = duration > 1.4;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, filterHz), startTime);
    if (filterEndHz !== undefined && filterEndHz !== filterHz) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, filterEndHz),
        stopTime
      );
    }
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, attackEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, stopTime);

    src.connect(filter);
    filter.connect(gain);

    let panner: StereoPannerNode | null = null;
    let outputNode: AudioNode = gain;
    if (pan !== 0 && typeof ctx.createStereoPanner === "function") {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), startTime);
      gain.connect(panner);
      outputNode = panner;
    }

    const dryTarget = this.sfxMasterGain ?? ctx.destination;
    outputNode.connect(dryTarget);

    let wetGain: GainNode | null = null;
    if (reverbSend > 0 && this.reverbSendGain) {
      wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(Math.min(1, reverbSend), startTime);
      outputNode.connect(wetGain);
      wetGain.connect(this.reverbSendGain);
    }

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
        panner?.disconnect();
        wetGain?.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };

    src.start(startTime);
    src.stop(stopTime + 0.02);
  }

  private scheduleChord(
    ctx: AudioContext,
    freqs: number[],
    opts: ChordOptions
  ): void {
    const {
      type = "triangle",
      startOffset = 0,
      duration,
      peakGain,
      attack = 0.04,
      detuneSpread = 6,
      filterHz = 3600,
      filterEndHz,
      reverbSend = 0.35,
      stereoSpread = 0.5,
    } = opts;

    const count = freqs.length;
    if (count === 0) return;

    const perVoiceGain = peakGain / Math.sqrt(count);
    freqs.forEach((freq, idx) => {
      const normalized = count === 1 ? 0 : (idx / (count - 1)) * 2 - 1;
      const pan = normalized * stereoSpread;
      const detune = (idx % 2 === 0 ? -1 : 1) * detuneSpread;
      this.scheduleTone(ctx, {
        freq,
        type,
        startOffset,
        duration,
        peakGain: perVoiceGain,
        attack,
        detune,
        filterType: "lowpass",
        filterHz,
        filterEndHz,
        reverbSend,
        pan,
      });
    });
  }

  playClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    // Crisp 2-layer UI click (~55 ms), dry for snappy responsiveness
    this.scheduleTone(ctx, {
      freq: 880,
      endFreq: 680,
      type: "sine",
      duration: 0.055,
      peakGain: 0.11,
      attack: 0.003,
      reverbSend: 0,
    });
    this.scheduleTone(ctx, {
      freq: 1760,
      endFreq: 1320,
      type: "triangle",
      duration: 0.032,
      peakGain: 0.035,
      attack: 0.002,
      filterType: "lowpass",
      filterHz: 3200,
      reverbSend: 0,
    });
  }

  playFlip(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    // Tactile card whoosh + soft harmonic chime (~160 ms)
    this.scheduleNoise(ctx, {
      duration: 0.15,
      peakGain: 0.075,
      attack: 0.025,
      filterType: "bandpass",
      filterHz: 900,
      filterEndHz: 2600,
      q: 1.8,
      reverbSend: 0.12,
    });
    this.scheduleTone(ctx, {
      freq: 360,
      endFreq: 720,
      type: "triangle",
      startOffset: 0.015,
      duration: 0.145,
      peakGain: 0.07,
      attack: 0.018,
      filterType: "lowpass",
      filterHz: 1800,
      filterEndHz: 2800,
      reverbSend: 0.12,
    });
  }

  playPull(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    // Tension-building summon riser (~0.85 s)
    // Sub swell
    this.scheduleTone(ctx, {
      freq: 110,
      endFreq: 220,
      type: "sine",
      duration: 0.85,
      peakGain: 0.16,
      attack: 0.36,
      reverbSend: 0.25,
    });

    // Detuned dual shimmer riser with opening lowpass filter sweep
    this.scheduleTone(ctx, {
      freq: 261.63,
      endFreq: 783.99,
      type: "triangle",
      duration: 0.84,
      peakGain: 0.1,
      attack: 0.34,
      detune: -6,
      filterType: "lowpass",
      filterHz: 600,
      filterEndHz: 4200,
      reverbSend: 0.3,
      pan: -0.22,
    });
    this.scheduleTone(ctx, {
      freq: 392.0,
      endFreq: 1174.66,
      type: "triangle",
      duration: 0.84,
      peakGain: 0.085,
      attack: 0.38,
      detune: 6,
      filterType: "lowpass",
      filterHz: 600,
      filterEndHz: 4200,
      reverbSend: 0.3,
      pan: 0.22,
    });

    // Filtered air noise riser toward climax
    this.scheduleNoise(ctx, {
      startOffset: 0.08,
      duration: 0.77,
      peakGain: 0.065,
      attack: 0.48,
      filterType: "bandpass",
      filterHz: 500,
      filterEndHz: 3600,
      q: 2.2,
      reverbSend: 0.3,
    });
  }

  playReveal(rarity: RarityValue): void {
    const ctx = this.getContext();
    if (!ctx) return;

    if (rarity === "R") {
      // Warm single crystal chime (~0.28 s)
      this.scheduleTone(ctx, {
        freq: 523.25, // C5
        type: "triangle",
        duration: 0.28,
        peakGain: 0.13,
        attack: 0.008,
        filterType: "lowpass",
        filterHz: 2600,
        reverbSend: 0.18,
      });
      this.scheduleTone(ctx, {
        freq: 1046.5, // C6 overtone
        type: "sine",
        startOffset: 0.01,
        duration: 0.24,
        peakGain: 0.045,
        attack: 0.006,
        reverbSend: 0.2,
      });
      return;
    }

    if (rarity === "SR") {
      // 3-note ascending sparkle arpeggio (C5 -> E5 -> G5) (~0.45 s)
      const notes = [523.25, 659.25, 783.99];
      const pans = [-0.2, 0, 0.2];
      notes.forEach((freq, idx) => {
        const startOffset = idx * 0.075;
        this.scheduleTone(ctx, {
          freq,
          type: "triangle",
          startOffset,
          duration: 0.28,
          peakGain: 0.12,
          attack: 0.008,
          filterType: "lowpass",
          filterHz: 3400,
          reverbSend: 0.26,
          pan: pans[idx],
        });
        this.scheduleTone(ctx, {
          freq: freq * 2,
          type: "sine",
          startOffset: startOffset + 0.006,
          duration: 0.24,
          peakGain: 0.04,
          attack: 0.006,
          reverbSend: 0.28,
          pan: -pans[idx],
        });
      });

      this.scheduleNoise(ctx, {
        startOffset: 0.04,
        duration: 0.22,
        peakGain: 0.032,
        attack: 0.02,
        filterType: "highpass",
        filterHz: 4200,
        q: 1.0,
        reverbSend: 0.26,
      });
      return;
    }

    if (rarity === "SSR") {
      // Grand golden fanfare (~1.1 s)
      // Warm impact bass (G2)
      this.scheduleTone(ctx, {
        freq: 98.0,
        endFreq: 73.42,
        type: "sine",
        duration: 0.48,
        peakGain: 0.22,
        attack: 0.01,
        reverbSend: 0.22,
      });

      // 4-note heroic arpeggio (C5 -> E5 -> G5 -> C6) with 3 layers
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const pans = [-0.38, -0.14, 0.14, 0.38];
      notes.forEach((freq, idx) => {
        const startOffset = idx * 0.068;
        const isFinal = idx === notes.length - 1;
        // Triangle body
        this.scheduleTone(ctx, {
          freq,
          type: "triangle",
          startOffset,
          duration: isFinal ? 0.52 : 0.34,
          peakGain: isFinal ? 0.13 : 0.11,
          attack: 0.008,
          filterType: "lowpass",
          filterHz: 4200,
          reverbSend: 0.4,
          pan: pans[idx],
        });
        // Detuned sine shimmer
        this.scheduleTone(ctx, {
          freq,
          type: "sine",
          startOffset,
          duration: isFinal ? 0.58 : 0.38,
          peakGain: 0.06,
          attack: 0.012,
          detune: 8,
          reverbSend: 0.42,
          pan: -pans[idx] * 0.8,
        });
        // Octave bell
        this.scheduleTone(ctx, {
          freq: freq * 2,
          type: "sine",
          startOffset: startOffset + 0.008,
          duration: isFinal ? 0.44 : 0.26,
          peakGain: 0.032,
          attack: 0.005,
          reverbSend: 0.44,
          pan: pans[idx],
        });
      });

      // Final major triad pad (C5-E5-G5-C6)
      this.scheduleChord(ctx, [523.25, 659.25, 783.99, 1046.5], {
        type: "triangle",
        startOffset: 0.24,
        duration: 0.86,
        peakGain: 0.13,
        attack: 0.08,
        detuneSpread: 7,
        filterHz: 3200,
        filterEndHz: 1800,
        reverbSend: 0.42,
        stereoSpread: 0.58,
      });

      // Golden sparkle noise burst
      this.scheduleNoise(ctx, {
        startOffset: 0.06,
        duration: 0.36,
        peakGain: 0.045,
        attack: 0.02,
        filterType: "bandpass",
        filterHz: 5200,
        filterEndHz: 2800,
        q: 1.5,
        reverbSend: 0.4,
      });
      return;
    }

    // UR: Epic symphonic prismatic fanfare (~1.6 s)
    // Deep cinematic sub-boom
    this.scheduleTone(ctx, {
      freq: 72,
      endFreq: 38,
      type: "sine",
      duration: 0.78,
      peakGain: 0.26,
      attack: 0.012,
      reverbSend: 0.24,
    });

    // Transient lowpass impact noise
    this.scheduleNoise(ctx, {
      startOffset: 0,
      duration: 0.28,
      peakGain: 0.09,
      attack: 0.006,
      filterType: "lowpass",
      filterHz: 1600,
      filterEndHz: 240,
      q: 1.1,
      reverbSend: 0.32,
    });

    // Ascending 6-note prismatic fanfare (C5 -> E5 -> G5 -> B5 -> D6 -> E6)
    const urNotes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51];
    urNotes.forEach((freq, idx) => {
      const startOffset = idx * 0.068;
      const isFinal = idx === urNotes.length - 1;
      const pan = idx % 2 === 0 ? -0.42 : 0.42;

      // Chorus detuned pair (-9 / +9 cents)
      this.scheduleTone(ctx, {
        freq,
        type: "triangle",
        startOffset,
        duration: isFinal ? 0.72 : 0.38,
        peakGain: isFinal ? 0.115 : 0.095,
        attack: 0.008,
        detune: -9,
        filterType: "lowpass",
        filterHz: 4800,
        reverbSend: 0.52,
        pan,
      });
      this.scheduleTone(ctx, {
        freq,
        type: "sine",
        startOffset,
        duration: isFinal ? 0.78 : 0.42,
        peakGain: isFinal ? 0.08 : 0.065,
        attack: 0.012,
        detune: 9,
        reverbSend: 0.52,
        pan: -pan,
      });
    });

    // Sustained celestial Cmaj9 chord pad
    this.scheduleChord(ctx, [261.63, 392.0, 493.88, 587.33, 659.25], {
      type: "triangle",
      startOffset: 0.34,
      duration: 1.24,
      peakGain: 0.15,
      attack: 0.12,
      detuneSpread: 9,
      filterHz: 3600,
      filterEndHz: 1900,
      reverbSend: 0.54,
      stereoSpread: 0.72,
    });

    // High crystalline sparkle cascade (2093–3136 Hz)
    const sparkles = [2093.0, 2637.02, 2349.32, 3135.96];
    sparkles.forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        freq,
        type: "sine",
        startOffset: 0.42 + idx * 0.11,
        duration: 0.42,
        peakGain: 0.038,
        attack: 0.005,
        reverbSend: 0.55,
        pan: (idx % 2 === 0 ? -1 : 1) * 0.55,
      });
    });

    // Shimmering high-end air wash
    this.scheduleNoise(ctx, {
      startOffset: 0.12,
      duration: 0.65,
      peakGain: 0.048,
      attack: 0.06,
      filterType: "highpass",
      filterHz: 4800,
      q: 1.0,
      reverbSend: 0.52,
    });
  }

  playError(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    // Gentle yet clear 2-note descending alert (Eb4 -> C4) (~0.24 s)
    this.scheduleTone(ctx, {
      freq: 311.13, // Eb4
      type: "triangle",
      startOffset: 0,
      duration: 0.11,
      peakGain: 0.11,
      attack: 0.006,
      filterType: "lowpass",
      filterHz: 1600,
      reverbSend: 0.08,
    });
    this.scheduleTone(ctx, {
      freq: 261.63, // C4
      type: "triangle",
      startOffset: 0.095,
      duration: 0.145,
      peakGain: 0.11,
      attack: 0.006,
      filterType: "lowpass",
      filterHz: 1400,
      reverbSend: 0.08,
    });
  }
}

export const soundManager = new SoundManager();
