import { beforeEach, describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';

import {
  createThemeStorage,
  LEGACY_DARK_MODE_STORAGE_KEY,
  resolveTheme,
  THEME_BOOT_SCRIPT,
  THEME_STORAGE_KEY,
  themeModeFromLegacy,
  useThemeStore,
} from './theme';

function memoryStorage(seed: Record<string, string> = {}): StateStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const legacy = (dark: boolean) => JSON.stringify({ state: { dark }, version: 0 });

describe('themeModeFromLegacy', () => {
  it('maps the v1 boolean to an explicit mode', () => {
    expect(themeModeFromLegacy(legacy(true))).toBe('dark');
    expect(themeModeFromLegacy(legacy(false))).toBe('light');
  });

  it('ignores missing or malformed values', () => {
    expect(themeModeFromLegacy(null)).toBeNull();
    expect(themeModeFromLegacy('not json')).toBeNull();
    expect(themeModeFromLegacy(JSON.stringify({ state: { dark: 'yes' } }))).toBeNull();
  });
});

describe('createThemeStorage', () => {
  it('migrates a v1 value once and retires the old key', () => {
    const base = memoryStorage({ [LEGACY_DARK_MODE_STORAGE_KEY]: legacy(true) });
    const storage = createThemeStorage(base);

    const value = storage.getItem(THEME_STORAGE_KEY) as string;
    expect(JSON.parse(value)).toEqual({ state: { mode: 'dark' }, version: 1 });
    expect(base.data.has(LEGACY_DARK_MODE_STORAGE_KEY)).toBe(false);
    expect(base.data.get(THEME_STORAGE_KEY)).toBe(value);
  });

  it('prefers the new key when both exist', () => {
    const current = JSON.stringify({ state: { mode: 'auto' }, version: 1 });
    const base = memoryStorage({
      [THEME_STORAGE_KEY]: current,
      [LEGACY_DARK_MODE_STORAGE_KEY]: legacy(true),
    });
    expect(createThemeStorage(base).getItem(THEME_STORAGE_KEY)).toBe(current);
  });

  it('returns null with nothing stored', () => {
    expect(createThemeStorage(memoryStorage()).getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('never throws when storage is blocked', () => {
    const throwing: StateStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const storage = createThemeStorage(throwing);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(() => storage.setItem(THEME_STORAGE_KEY, '{}')).not.toThrow();
    expect(() => storage.removeItem(THEME_STORAGE_KEY)).not.toThrow();
  });
});

describe('useThemeStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('rehydrates a migrated v1 dark choice', async () => {
    window.localStorage.setItem(LEGACY_DARK_MODE_STORAGE_KEY, legacy(true));
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().mode).toBe('dark');
  });

  it('ignores an unknown persisted mode', async () => {
    useThemeStore.setState({ mode: 'auto' });
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { mode: 'sepia' }, version: 1 }),
    );
    await useThemeStore.persist.rehydrate();
    expect(useThemeStore.getState().mode).toBe('auto');
  });

  it('persists a new choice', () => {
    useThemeStore.getState().setMode('light');
    expect(JSON.parse(window.localStorage.getItem(THEME_STORAGE_KEY) as string).state).toEqual({
      mode: 'light',
    });
  });
});

describe('resolveTheme', () => {
  it('follows the OS only in auto', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('THEME_BOOT_SCRIPT', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('paints the stored mode before hydration', () => {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { mode: 'dark' }, version: 1 }),
    );
    new Function(THEME_BOOT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('reads a legacy v1 value too', () => {
    window.localStorage.setItem(LEGACY_DARK_MODE_STORAGE_KEY, legacy(true));
    new Function(THEME_BOOT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('treats an unrecognised stored mode as auto (OS preference)', () => {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { mode: 'sepia' }, version: 1 }),
    );
    const media = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      ...media(q),
      matches: true,
    })) as typeof window.matchMedia;
    try {
      new Function(THEME_BOOT_SCRIPT)();
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    } finally {
      window.matchMedia = media;
    }
  });

  it('falls back to the OS preference (light in jsdom)', () => {
    new Function(THEME_BOOT_SCRIPT)();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
