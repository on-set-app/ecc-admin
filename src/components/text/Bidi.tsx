import type { ReactNode } from 'react';

/**
 * Isolates API-sourced text (names, titles — often Arabic) so it keeps its
 * own direction inside an English sentence or layout: "سارة منصور applied
 * for …" orders correctly, and an Arabic title's trailing number stays put.
 */
export function Bidi({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <bdi dir="auto" className={className}>
      {children}
    </bdi>
  );
}
