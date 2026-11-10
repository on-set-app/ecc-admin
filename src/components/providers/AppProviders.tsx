'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { App as AntdApp, ConfigProvider } from 'antd';
import { MotionConfig } from 'motion/react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';

import { createQueryClient } from '@/lib/queryClient';
import { trackFirstGesture } from '@/lib/sound';
import { useIsClient, useResolvedTheme } from '@/stores/theme';
import { buildAntdTheme } from '@/theme/antdTheme';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const resolved = useResolvedTheme();
  const isClient = useIsClient();
  const theme = useMemo(() => buildAntdTheme(resolved), [resolved]);

  // Keep <html data-theme> in step after the boot script's first paint
  // (theme switch, OS change in Auto). Not during hydration: that render is
  // pinned to light and would undo the boot script for a frame.
  useEffect(() => {
    if (isClient) document.documentElement.setAttribute('data-theme', resolved);
  }, [isClient, resolved]);

  useEffect(() => trackFirstGesture(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider theme={theme}>
        {/* "user": transforms and layout motion switch off under prefers-reduced-motion. */}
        <MotionConfig reducedMotion="user">
          <AntdApp>
            {children}
            <Toaster
              position="bottom-right"
              toastOptions={{
                style: {
                  background: 'var(--text-primary)',
                  color: 'var(--bg)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 14,
                  borderRadius: 12,
                },
              }}
            />
          </AntdApp>
        </MotionConfig>
      </ConfigProvider>
    </QueryClientProvider>
  );
}
