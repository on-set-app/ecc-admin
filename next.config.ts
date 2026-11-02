import type { NextConfig } from 'next';

import { Env } from './src/lib/env';
import { buildSecurityHeaders } from './src/lib/securityHeaders';

// Security headers ship with production builds only: `next dev` needs eval and the HMR socket,
// and the dev server should behave as it always has.
const nextConfig: NextConfig = {
  async headers() {
    if (!Env.isProduction) return [];
    return [{ source: '/:path*', headers: buildSecurityHeaders({ apiBaseUrl: Env.apiBaseUrl }) }];
  },
};

export default nextConfig;
