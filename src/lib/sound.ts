import type { RarityValue } from "@/lib/gacha-rates";

const STORAGE_KEY = "gacha-sound-muted";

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
  private bgmStep = 0;
  private visibilityListenerAttached = false;

  private readMutedFromStorage(): boolean {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "true";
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

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.6);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(920, ctx.currentTime);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.bgmMasterGain = masterGain;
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
          } catch {
            // ignore disconnect errors
          }
        }, 160);
      } catch {
        // ignore audio scheduling errors
      }
      this.bgmMasterGain = null;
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

    return this.ctx;
  }

  private scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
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
    } = opts;

    const startTime = ctx.currentTime + startOffset;
    const attackEnd = startTime + Math.min(attack, duration * 0.45);
    const stopTime = startTime + duration;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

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

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(lowpassHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(stopTime + 0.015);
  }

  playClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.scheduleTone(ctx, {
      freq: 800,
      endFreq: 640,
      type: "sine",
      duration: 0.06,
      peakGain: 0.1,
      attack: 0.004,
    });
  }

  playFlip(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.scheduleTone(ctx, {
      freq: 300,
      endFreq: 600,
      type: "sawtooth",
      duration: 0.12,
      peakGain: 0.075,
      attack: 0.02,
      lowpassHz: 1500,
    });
  }

  playPull(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.scheduleTone(ctx, {
      freq: 200,
      endFreq: 900,
      type: "sine",
      duration: 0.5,
      peakGain: 0.16,
      attack: 0.28,
    });
    this.scheduleTone(ctx, {
      freq: 400,
      endFreq: 1350,
      type: "triangle",
      duration: 0.46,
      peakGain: 0.05,
      attack: 0.26,
      detune: 7,
    });
  }

  playReveal(rarity: RarityValue): void {
    const ctx = this.getContext();
    if (!ctx) return;

    if (rarity === "R") {
      this.scheduleTone(ctx, {
        freq: 523.25, // C5
        type: "triangle",
        duration: 0.18,
        peakGain: 0.12,
        attack: 0.008,
      });
      return;
    }

    if (rarity === "SR") {
      const notes = [523.25, 659.25]; // C5, E5
      notes.forEach((freq, idx) => {
        this.scheduleTone(ctx, {
          freq,
          type: "triangle",
          startOffset: idx * 0.085,
          duration: 0.24,
          peakGain: 0.13,
          attack: 0.01,
        });
      });
      return;
    }

    if (rarity === "SSR") {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const startOffset = idx * 0.075;
        this.scheduleTone(ctx, {
          freq,
          type: "triangle",
          startOffset,
          duration: 0.32,
          peakGain: 0.13,
          attack: 0.01,
        });
        this.scheduleTone(ctx, {
          freq,
          type: "sine",
          startOffset,
          duration: 0.36,
          peakGain: 0.06,
          attack: 0.015,
          detune: 10,
        });
      });
      return;
    }

    // UR: low boom (60 Hz) + 5-note epic fanfare arpeggio with shimmer
    this.scheduleTone(ctx, {
      freq: 60,
      endFreq: 46,
      type: "sine",
      duration: 0.65,
      peakGain: 0.24,
      attack: 0.015,
    });

    const urNotes = [523.25, 659.25, 783.99, 987.77, 1318.51]; // C5, E5, G5, B5, E6
    urNotes.forEach((freq, idx) => {
      const startOffset = idx * 0.07;
      const isFinal = idx === urNotes.length - 1;
      this.scheduleTone(ctx, {
        freq,
        type: "triangle",
        startOffset,
        duration: isFinal ? 0.55 : 0.34,
        peakGain: isFinal ? 0.16 : 0.13,
        attack: 0.01,
      });
      this.scheduleTone(ctx, {
        freq,
        type: "sine",
        startOffset,
        duration: isFinal ? 0.62 : 0.36,
        peakGain: 0.075,
        attack: 0.015,
        detune: 12,
      });
    });
  }

  playError(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    this.scheduleTone(ctx, {
      freq: 300,
      endFreq: 175,
      type: "triangle",
      duration: 0.22,
      peakGain: 0.13,
      attack: 0.008,
    });
  }
}

export const soundManager = new SoundManager();
