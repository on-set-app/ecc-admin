// Response security headers for production builds (wired in next.config.ts).
// Static, no nonces: every page is prerendered, and a nonce would force dynamic rendering.
// Next's bootstrap scripts are inline, so script-src needs 'unsafe-inline'; antd's css-in-js
// injects <style> tags at runtime, so style-src needs it too.

/** Public media bucket (R2 custom domain). */
export const PUBLIC_MEDIA_ORIGIN = 'https://media.on-set.app';
/** Presigned R2 links (identity documents, tapes) use the S3 endpoint host. */
export const PRESIGNED_MEDIA_ORIGIN = 'https://*.r2.cloudflarestorage.com';

const HSTS_ONE_YEAR = 'max-age=31536000; includeSubDomains';

export interface SecurityHeaderOptions {
  /** API base URL including `/v1`; only its origin goes into connect-src. */
  apiBaseUrl: string;
}

export interface Header {
  key: string;
  value: string;
}

export function buildContentSecurityPolicy({ apiBaseUrl }: SecurityHeaderOptions): string {
  const apiOrigin = new URL(apiBaseUrl).origin;
  const media = `'self' data: blob: ${PUBLIC_MEDIA_ORIGIN} ${PRESIGNED_MEDIA_ORIGIN}`;
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${media}`,
    `media-src ${media}`,
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function buildSecurityHeaders(options: SecurityHeaderOptions): Header[] {
  return [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(options) },
    { key: 'Strict-Transport-Security', value: HSTS_ONE_YEAR },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  ];
}
