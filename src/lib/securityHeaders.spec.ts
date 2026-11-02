import { describe, expect, it } from 'vitest';

import { buildContentSecurityPolicy, buildSecurityHeaders } from './securityHeaders';

const API = 'https://api.on-set.app/v1';

const directive = (csp: string, name: string): string =>
  csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

describe('buildContentSecurityPolicy', () => {
  it('lets the browser call only the API origin (not its path) besides self', () => {
    const csp = buildContentSecurityPolicy({ apiBaseUrl: API });
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.on-set.app");
  });

  it('allows inline styles for antd css-in-js and inline scripts for the Next bootstrap', () => {
    const csp = buildContentSecurityPolicy({ apiBaseUrl: API });
    expect(directive(csp, 'style-src')).toContain("'unsafe-inline'");
    expect(directive(csp, 'script-src')).toBe("script-src 'self' 'unsafe-inline'");
  });

  it('loads media from the public bucket and presigned R2 links', () => {
    const csp = buildContentSecurityPolicy({ apiBaseUrl: API });
    for (const name of ['img-src', 'media-src']) {
      expect(directive(csp, name)).toContain('https://media.on-set.app');
      expect(directive(csp, name)).toContain('https://*.r2.cloudflarestorage.com');
    }
  });

  it('forbids framing, plugins and foreign form targets', () => {
    const csp = buildContentSecurityPolicy({ apiBaseUrl: API });
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("base-uri 'self'");
  });
});

describe('buildSecurityHeaders', () => {
  it('sends HSTS, DENY framing, nosniff and a strict referrer policy', () => {
    const headers = Object.fromEntries(
      buildSecurityHeaders({ apiBaseUrl: API }).map((h) => [h.key, h.value]),
    );
    expect(headers['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Content-Security-Policy']).toContain("default-src 'self'");
  });
});
