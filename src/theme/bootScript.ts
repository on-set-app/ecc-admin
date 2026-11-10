// Server-safe theme constants and the pre-hydration boot script. Kept free of
// React and zustand so the root layout (a Server Component) can import it.

export const THEME_STORAGE_KEY = 'ecc-admin.theme';
export const THEME_STORE_VERSION = 1;
/** The v1 store: `{ state: { dark: boolean } }`. Only written after a toggle. */
export const LEGACY_DARK_MODE_STORAGE_KEY = 'ecc-admin.dark-mode.v1';
export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/**
 * Inline, pre-hydration script (an unrecognised stored mode resolves as
 * Auto, like the store's merge): paints the stored theme before React runs so
 * a dark-mode operator never sees a white flash. Kept tiny and dependency-free.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var s=localStorage,m='auto',r=s.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(r){var p=JSON.parse(r);if(p&&p.state&&p.state.mode)m=p.state.mode}else{var l=s.getItem(${JSON.stringify(
  LEGACY_DARK_MODE_STORAGE_KEY,
)});if(l){var q=JSON.parse(l);if(q&&q.state&&typeof q.state.dark==='boolean')m=q.state.dark?'dark':'light'}}if(m!=='light'&&m!=='dark')m=window.matchMedia&&window.matchMedia(${JSON.stringify(
  DARK_SCHEME_QUERY,
)}).matches?'dark':'light';document.documentElement.setAttribute('data-theme',m==='dark'?'dark':'light')}catch(e){}})();`;
