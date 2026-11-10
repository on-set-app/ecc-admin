import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CUE_NOTES, MASTER_GAIN } from './cues';
import { createSoundEngine, type AudioContextLike } from './engine';
import { __setSoundEngineForTests, playCue, trackFirstGesture, useSoundStore } from './index';

function param() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  };
}

function mockContext(state = 'running') {
  const oscillators: Array<{ start: ReturnType<typeof vi.fn>; type: string }> = [];
  const gains: Array<{ gain: ReturnType<typeof param> }> = [];
  const ctx = {
    currentTime: 1,
    state,
    destination: {} as AudioNode,
    resume: vi.fn(() => Promise.resolve()),
    createOscillator: vi.fn(() => {
      const osc = {
        type: 'sine',
        frequency: param(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc as unknown as OscillatorNode;
    }),
    createGain: vi.fn(() => {
      const gain = { gain: param(), connect: vi.fn() };
      gains.push(gain);
      return gain as unknown as GainNode;
    }),
  };
  return { ctx: ctx as AudioContextLike & typeof ctx, oscillators, gains };
}

describe('createSoundEngine gating', () => {
  it('stays silent and creates no AudioContext before a user gesture', () => {
    const factory = vi.fn(() => mockContext().ctx);
    const engine = createSoundEngine(factory);
    expect(engine.play('chime', true)).toBe(false);
    expect(factory).not.toHaveBeenCalled();
  });

  it('stays silent when sound is disabled, even after a gesture', () => {
    const mock = mockContext();
    const engine = createSoundEngine(() => mock.ctx);
    engine.noteGesture();
    expect(engine.play('chime', false)).toBe(false);
    expect(mock.oscillators).toHaveLength(0);
  });

  it('creates and resumes the context inside the first gesture (Safari)', () => {
    const mock = mockContext('suspended');
    const factory = vi.fn(() => mock.ctx);
    const engine = createSoundEngine(factory);
    engine.noteGesture();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(mock.ctx.resume).toHaveBeenCalledTimes(1);
  });

  it('creates the context once and schedules every note of the cue', () => {
    const mock = mockContext();
    const factory = vi.fn(() => mock.ctx);
    const engine = createSoundEngine(factory);
    engine.noteGesture();

    expect(engine.play('chime', true)).toBe(true);
    expect(engine.play('confirm', true)).toBe(true);

    expect(factory).toHaveBeenCalledTimes(1);
    expect(mock.oscillators).toHaveLength(CUE_NOTES.chime.length + CUE_NOTES.confirm.length);
    expect(mock.oscillators[0].start).toHaveBeenCalledWith(1 + CUE_NOTES.chime[0].at);
    // First gain node is the master bus.
    expect(mock.gains[0].gain.value).toBe(MASTER_GAIN);
  });

  it('drops a cue while the context is suspended instead of playing it late', () => {
    const mock = mockContext('suspended');
    const engine = createSoundEngine(() => mock.ctx);
    engine.noteGesture();
    expect(engine.play('chime', true)).toBe(false);
    expect(mock.oscillators).toHaveLength(0);
    // …and tries to wake it for next time.
    expect(mock.ctx.resume).toHaveBeenCalledTimes(2);
  });

  it('fails quietly without Web Audio', () => {
    const engine = createSoundEngine(() => null);
    engine.noteGesture();
    expect(engine.play('dismiss', true)).toBe(false);
  });
});

describe('playCue + trackFirstGesture', () => {
  let mock: ReturnType<typeof mockContext>;

  beforeEach(() => {
    mock = mockContext();
    __setSoundEngineForTests(createSoundEngine(() => mock.ctx));
    useSoundStore.setState({ soundEnabled: true });
  });

  afterEach(() => __setSoundEngineForTests(null));

  it('plays only after the first pointerdown or keydown', () => {
    const detach = trackFirstGesture(window);
    expect(playCue('chime')).toBe(false);

    window.dispatchEvent(new KeyboardEvent('keydown'));
    expect(playCue('chime')).toBe(true);
    detach();
  });

  it('respects the persisted soundEnabled toggle', () => {
    trackFirstGesture(window);
    window.dispatchEvent(new Event('pointerdown'));

    useSoundStore.getState().toggleSound();
    expect(useSoundStore.getState().soundEnabled).toBe(false);
    expect(playCue('confirm')).toBe(false);

    useSoundStore.getState().toggleSound();
    expect(playCue('confirm')).toBe(true);
  });
});
