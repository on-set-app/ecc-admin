import type { StateStorage } from 'zustand/middleware';

// zustand's persist middleware silently disables itself (no `.persist` API at
// all) when the storage factory returns undefined — which is what happens
// during Next's server render. Hand it a no-op on the server so the API is
// always there and hydration simply never "finishes" until the client runs.
const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

export const browserStorage = (): StateStorage =>
  typeof window === 'undefined' ? noopStorage : window.localStorage;
