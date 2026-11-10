import { ATTACK_SECONDS, CUE_NOTES, MASTER_GAIN, type SoundCue } from './cues';

// =============================================================================
// The sound engine. Browser autoplay rules (and good manners) mean nothing
// plays until the operator has interacted with the page. The AudioContext is
// created and resumed inside that first gesture (Safari keeps a context made
// outside a gesture suspended). A cue asked for while the context is not
// running is dropped, not queued: a chime that plays late is worse than none.
// =============================================================================

/** The slice of AudioContext the engine uses (mockable in tests). */
export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: AudioNode;
  resume(): Promise<void>;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
}

export interface SoundEngine {
  /** Call from inside the first pointerdown/keydown: creates and resumes the context. */
  noteGesture(): void;
  hasGesture(): boolean;
  /** Plays when enabled and after a gesture. Returns whether it scheduled anything. */
  play(cue: SoundCue, enabled: boolean): boolean;
}

export type AudioContextFactory = () => AudioContextLike | null;

const SILENT_GAIN = 0.0001;
const STOP_PADDING_SECONDS = 0.03;

export const browserAudioContextFactory: AudioContextFactory = () => {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
};

export function createSoundEngine(createContext: AudioContextFactory): SoundEngine {
  let ctx: AudioContextLike | null = null;
  let master: GainNode | null = null;
  let gestured = false;

  const ensureContext = (): { ctx: AudioContextLike; master: GainNode } | null => {
    if (!ctx) {
      ctx = createContext();
      if (!ctx) return null;
      master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(ctx.destination);
    }
    return master ? { ctx, master } : null;
  };

  const resume = (audio: { ctx: AudioContextLike }) => {
    if (audio.ctx.state !== 'running') audio.ctx.resume().catch(() => undefined);
  };

  return {
    noteGesture() {
      gestured = true;
      const audio = ensureContext();
      if (audio) resume(audio);
    },
    hasGesture: () => gestured,
    play(cue, enabled) {
      if (!enabled || !gestured) return false;
      const audio = ensureContext();
      if (!audio) return false;
      if (audio.ctx.state !== 'running') {
        // Suspended (tab backgrounded, Safari policy…): try to wake it for
        // next time, and drop this cue rather than let it play late.
        resume(audio);
        return false;
      }
      scheduleCue(audio.ctx, audio.master, cue);
      return true;
    },
  };
}

function scheduleCue(ctx: AudioContextLike, master: GainNode, cue: SoundCue): void {
  const start = ctx.currentTime;
  for (const note of CUE_NOTES[cue]) {
    const t0 = start + note.at;
    const t1 = t0 + note.duration;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = note.type;
    osc.frequency.setValueAtTime(note.frequency, t0);
    if (note.glideTo) osc.frequency.exponentialRampToValueAtTime(note.glideTo, t1);
    env.gain.setValueAtTime(SILENT_GAIN, t0);
    env.gain.linearRampToValueAtTime(note.peak, t0 + ATTACK_SECONDS);
    env.gain.exponentialRampToValueAtTime(SILENT_GAIN, t1);
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t1 + STOP_PADDING_SECONDS);
  }
}
