import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { browserStorage } from '@/lib/browserStorage';

import type { SoundCue } from './cues';
import { browserAudioContextFactory, createSoundEngine, type SoundEngine } from './engine';

export { SoundCues, type SoundCue } from './cues';

export const SOUND_STORAGE_KEY = 'ecc-admin.sound';

interface SoundState {
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
}

export const useSoundStore = create<SoundState>()(
  persist(
    (set) => ({
      soundEnabled: true,
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
    }),
    {
      name: SOUND_STORAGE_KEY,
      storage: createJSONStorage(browserStorage),
      partialize: (s) => ({ soundEnabled: s.soundEnabled }),
    },
  ),
);

let engine: SoundEngine | null = null;
const getEngine = (): SoundEngine => (engine ??= createSoundEngine(browserAudioContextFactory));

/** Plays a cue if sound is on and the operator has interacted with the page. */
export function playCue(cue: SoundCue): boolean {
  return getEngine().play(cue, useSoundStore.getState().soundEnabled);
}

const GESTURE_EVENTS = ['pointerdown', 'keydown'] as const;

/**
 * Starts listening for the first user gesture; returns a cleanup. Listeners
 * detach themselves after the first gesture.
 */
export function trackFirstGesture(target: Window = window): () => void {
  const current = getEngine();
  if (current.hasGesture()) return () => undefined;
  const onGesture = () => {
    current.noteGesture();
    detach();
  };
  const detach = () => {
    for (const type of GESTURE_EVENTS) target.removeEventListener(type, onGesture, true);
  };
  for (const type of GESTURE_EVENTS) target.addEventListener(type, onGesture, true);
  return detach;
}

/** Test seam: swap the engine (e.g. one built on a mocked AudioContext). */
export function __setSoundEngineForTests(next: SoundEngine | null): void {
  engine = next;
}
