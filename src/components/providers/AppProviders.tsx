'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd';
import { useState, type ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';

import { createQueryClient } from '@/lib/queryClient';
import { useDarkModeStore } from '@/stores/darkMode';

const PRIMARY_COLOR = '#1f5eff';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const dark = useDarkModeStore((s) => s.dark);

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider
        theme={{
          cssVar: { key: 'ecc-admin' },
          algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
          token: { colorPrimary: PRIMARY_COLOR, borderRadius: 6 },
        }}
      >
        <AntdApp>
          {children}
          <Toaster position="bottom-right" />
        </AntdApp>
      </ConfigProvider>
    </QueryClientProvider>
  );
}
