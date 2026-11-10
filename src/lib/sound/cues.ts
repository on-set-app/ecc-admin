// =============================================================================
// Synthesised UI cues: no audio files, a few oscillator notes each. Values are
// in seconds / Hz / linear gain before the master gain.
// =============================================================================

export const SoundCues = {
  /** Drawer open/close: a ~25 ms soft click. */
  TICK: 'tick',
  /** A genuinely new notifying item arrived: two soft sine notes. */
  CHIME: 'chime',
  /** An approval landed: a rising two-note figure. */
  CONFIRM: 'confirm',
  /** A rejection or resolution landed: one lower note, falling slightly. */
  DISMISS: 'dismiss',
} as const satisfies Record<string, string>;
export type SoundCue = (typeof SoundCues)[keyof typeof SoundCues];

export interface CueNote {
  /** Offset from the cue start. */
  at: number;
  frequency: number;
  /** Optional glide target reached at the end of the note. */
  glideTo?: number;
  duration: number;
  type: OscillatorType;
  peak: number;
}

/** Overall loudness: quiet enough to sit under a call. */
export const MASTER_GAIN = 0.05;
export const ATTACK_SECONDS = 0.004;

export const CUE_NOTES: Record<SoundCue, readonly CueNote[]> = {
  tick: [{ at: 0, frequency: 1850, duration: 0.025, type: 'triangle', peak: 0.7 }],
  chime: [
    { at: 0, frequency: 1046.5, duration: 0.24, type: 'sine', peak: 0.9 }, // C6
    { at: 0.12, frequency: 1318.51, duration: 0.34, type: 'sine', peak: 0.8 }, // E6
  ],
  confirm: [
    { at: 0, frequency: 783.99, duration: 0.14, type: 'sine', peak: 0.9 }, // G5
    { at: 0.09, frequency: 1046.5, duration: 0.22, type: 'sine', peak: 0.9 }, // C6
  ],
  dismiss: [
    { at: 0, frequency: 440, glideTo: 392, duration: 0.2, type: 'sine', peak: 0.9 }, // A4 → G4
  ],
};
