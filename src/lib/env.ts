// Single place env vars are read (Clubfeast `EnvironmentHelper` idiom).
// NEXT_PUBLIC_* values are inlined at build time, so reference them literally.
// The name is product-prefixed on purpose: a generic NEXT_PUBLIC_API_BASE_URL
// exported by another project's shell profile would silently win over
// .env.local and point this app at the wrong backend.
const DEFAULT_API_BASE_URL = 'http://localhost:3000/v1';
const isProduction = process.env.NODE_ENV === 'production';
const configuredApiBaseUrl = process.env.NEXT_PUBLIC_ONSET_API_BASE_URL;

// A production bundle silently pointed at localhost is a deploy bug — fail
// loudly at build/boot instead of at the first admin click.
if (isProduction && !configuredApiBaseUrl) {
  throw new Error('NEXT_PUBLIC_ONSET_API_BASE_URL must be set for a production build');
}

export const Env = {
  /** API origin + `/v1`. The admin app only calls `/admin/**` beneath it. */
  apiBaseUrl: (configuredApiBaseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/, ''),
  isProduction,
} as const;
