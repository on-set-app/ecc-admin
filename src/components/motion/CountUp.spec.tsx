import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const motionState = vi.hoisted(() => ({ reduced: true as boolean | null }));

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => motionState.reduced };
});

import { CountUp } from './CountUp';

describe('CountUp', () => {
  afterEach(() => {
    motionState.reduced = true;
    vi.useRealTimers();
  });

  it('shows the final value immediately under reduced motion', () => {
    motionState.reduced = true;
    render(<CountUp value={1234} />);
    expect(screen.getByText('1,234')).toBeInTheDocument();
  });

  it('jumps straight to a changed value under reduced motion', () => {
    motionState.reduced = true;
    const { rerender } = render(<CountUp value={5} format={(n) => `${Math.round(n)} open`} />);
    rerender(<CountUp value={9} format={(n) => `${Math.round(n)} open`} />);
    expect(screen.getByText('9 open')).toBeInTheDocument();
  });

  it('starts from zero and rolls up when motion is allowed', async () => {
    motionState.reduced = false;
    render(<CountUp value={40} duration={0.05} />);
    expect(screen.getByText('0')).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(screen.getByText('40')).toBeInTheDocument();
  });

  it('does not animate on mount when told not to', () => {
    motionState.reduced = false;
    render(<CountUp value={12} animateOnMount={false} />);
    expect(screen.getByText('12')).toBeInTheDocument();
  });
});
