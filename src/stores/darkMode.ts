import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { browserStorage } from '@/lib/browserStorage';

export const DARK_MODE_STORAGE_KEY = 'ecc-admin.dark-mode.v1';

interface DarkModeState {
  dark: boolean;
  toggle: () => void;
}

export const useDarkModeStore = create<DarkModeState>()(
  persist(
    (set) => ({
      dark: false,
      toggle: () => set((s) => ({ dark: !s.dark })),
    }),
    { name: DARK_MODE_STORAGE_KEY, storage: createJSONStorage(browserStorage) },
  ),
);
