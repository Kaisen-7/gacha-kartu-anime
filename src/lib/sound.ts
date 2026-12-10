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
    this.emitChange();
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
