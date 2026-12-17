import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { navigation, replace } from './urlRouter';

describe('urlRouter stand-in', () => {
  beforeEach(() => window.history.replaceState(null, '', '/reports?status=ALL'));

  it('returns the same params object until the URL changes', () => {
    const { result, rerender } = renderHook(() => navigation.useSearchParams());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);

    act(() => replace('/reports?source=BLOCK'));
    expect(result.current).not.toBe(first);
    expect(result.current.get('source')).toBe('BLOCK');
  });

  it('refuses writes, like Next’s read-only search params', () => {
    const { result } = renderHook(() => navigation.useSearchParams());
    expect(() => result.current.set('status', 'OPEN')).toThrow(/read-only/);
    expect(() => result.current.delete('status')).toThrow(/read-only/);
    expect(result.current.get('status')).toBe('ALL');
  });
});
