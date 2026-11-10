import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { browserStorage } from '@/lib/browserStorage';

// =============================================================================
// Theme mode: Auto (follow the OS), Light or Dark. Replaces the v1 dark-mode
// boolean store; a persisted v1 value is migrated on first read so nobody's
// choice flips when this ships.
// =============================================================================

export const ThemeModes = {
  AUTO: 'auto',
  LIGHT: 'light',
  DARK: 'dark',
} as const satisfies Record<string, string>;
export type ThemeMode = (typeof ThemeModes)[keyof typeof ThemeModes];
export type ResolvedTheme = Exclude<ThemeMode, 'auto'>;
export const ThemeModeValues = Object.values(ThemeModes) as ThemeMode[];

export const THEME_STORAGE_KEY = 'ecc-admin.theme';
export const THEME_STORE_VERSION = 1;
/** The v1 store: `{ state: { dark: boolean } }`. Only written after a toggle. */
export const LEGACY_DARK_MODE_STORAGE_KEY = 'ecc-admin.dark-mode.v1';

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (ThemeModeValues as string[]).includes(value);
}

/**
 * The v1 store only persisted after the operator pressed the toggle, so a
 * stored `false` is an explicit Light choice, not a default.
 */
export function themeModeFromLegacy(raw: string | null): ThemeMode | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { state?: { dark?: unknown } };
    const dark = parsed?.state?.dark;
    if (typeof dark !== 'boolean') return null;
    return dark ? ThemeModes.DARK : ThemeModes.LIGHT;
  } catch {
    return null;
  }
}

/** Storage that falls back to (and then retires) the v1 key. Never throws. */
export function createThemeStorage(base: StateStorage): StateStorage {
  return {
    getItem: (name) => {
      try {
        const current = base.getItem(name);
        if (current !== null) return current;
        const legacy = themeModeFromLegacy(
          base.getItem(LEGACY_DARK_MODE_STORAGE_KEY) as string | null,
        );
        if (!legacy) return null;
        const migrated = JSON.stringify({ state: { mode: legacy }, version: THEME_STORE_VERSION });
        base.setItem(name, migrated);
        base.removeItem(LEGACY_DARK_MODE_STORAGE_KEY);
        return migrated;
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        return base.setItem(name, value);
      } catch {
        return undefined;
      }
    },
    removeItem: (name) => {
      try {
        return base.removeItem(name);
      } catch {
        return undefined;
      }
    },
  };
}

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: ThemeModes.AUTO,
      setMode: (mode) => set({ mode }),
    }),
    {
      name: THEME_STORAGE_KEY,
      version: THEME_STORE_VERSION,
      storage: createJSONStorage(() => createThemeStorage(browserStorage())),
      partialize: (s) => ({ mode: s.mode }),
      merge: (persisted, current) => {
        const mode = (persisted as { mode?: unknown } | undefined)?.mode;
        return isThemeMode(mode) ? { ...current, mode } : current;
      },
    },
  ),
);

export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): ResolvedTheme {
  if (mode === ThemeModes.AUTO) return systemPrefersDark ? ThemeModes.DARK : ThemeModes.LIGHT;
  return mode;
}

function subscribeSystemScheme(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
  const media = window.matchMedia(DARK_SCHEME_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const getSystemPrefersDark = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.(DARK_SCHEME_QUERY).matches;
const getServerPrefersDark = () => false;

const subscribeNothing = () => () => undefined;
const getClientMounted = () => true;
const getServerMounted = () => false;

/** False on the server and during hydration, true once the client has mounted. */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribeNothing, getClientMounted, getServerMounted);
}

/**
 * The theme actually painted. Light on the server and during hydration so
 * the markup matches; the pre-paint script in the root layout has already set
 * `data-theme`, so CSS-token surfaces never flash.
 */
export function useResolvedTheme(): ResolvedTheme {
  const mode = useThemeStore((s) => s.mode);
  const prefersDark = useSyncExternalStore(
    subscribeSystemScheme,
    getSystemPrefersDark,
    getServerPrefersDark,
  );
  const mounted = useIsClient();
  return mounted ? resolveTheme(mode, prefersDark) : ThemeModes.LIGHT;
}

/**
 * Inline, pre-hydration script: paints the stored theme before React runs so
 * a dark-mode operator never sees a white flash. Kept tiny and dependency-free.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var s=localStorage,m='auto',r=s.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(r){var p=JSON.parse(r);if(p&&p.state&&p.state.mode)m=p.state.mode}else{var l=s.getItem(${JSON.stringify(
  LEGACY_DARK_MODE_STORAGE_KEY,
)});if(l){var q=JSON.parse(l);if(q&&q.state&&typeof q.state.dark==='boolean')m=q.state.dark?'dark':'light'}}if(m==='auto')m=window.matchMedia&&window.matchMedia(${JSON.stringify(
  DARK_SCHEME_QUERY,
)}).matches?'dark':'light';document.documentElement.setAttribute('data-theme',m==='dark'?'dark':'light')}catch(e){}})();`;
