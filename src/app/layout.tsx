import { AntdRegistry } from '@ant-design/nextjs-registry';
import type { Metadata } from 'next';
import {
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  IBM_Plex_Sans_Arabic,
  IBM_Plex_Sans_Condensed,
} from 'next/font/google';
import type { ReactNode } from 'react';

import { AppProviders } from '@/components/providers/AppProviders';
import { THEME_BOOT_SCRIPT } from '@/theme/bootScript';

import './globals.css';

// Self-hosted by next/font at build time: no runtime request to Google, so
// the production CSP (font-src 'self') holds.
const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-sans',
  display: 'swap',
});
// Most marketplace content (names, project titles) is Arabic.
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
  display: 'swap',
});
const plexCondensed = IBM_Plex_Sans_Condensed({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-plex-condensed',
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ON-SET Back-office',
  description: 'Moderation and operations console for ON-SET',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Browser extensions stamp attributes on <html> and <body> before React
  // hydrates (Ember Inspector on <html>; Grammarly's data-gr-ext-installed /
  // data-new-gr-c-s-check-loaded and ColorZilla's cz-shortcut-listen on
  // <body>), and the boot script sets data-theme. None is a real mismatch.
  // suppressHydrationWarning only covers these two elements' own attributes,
  // so genuine mismatches deeper in the tree are still reported.
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plexSans.variable} ${plexArabic.variable} ${plexCondensed.variable} ${plexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <AntdRegistry>
          <AppProviders>{children}</AppProviders>
        </AntdRegistry>
      </body>
    </html>
  );
}
