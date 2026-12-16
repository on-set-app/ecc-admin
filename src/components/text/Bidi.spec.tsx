import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ActivityRow } from '@/components/activity/ActivityRow';
import type { ActivityItem } from '@/shared';

import { Bidi } from './Bidi';

describe('Bidi', () => {
  it('isolates its text with an auto direction', () => {
    render(<Bidi>سارة منصور</Bidi>);
    const el = screen.getByText('سارة منصور');
    expect(el.tagName).toBe('BDI');
    expect(el).toHaveAttribute('dir', 'auto');
  });

  it('isolates every API-sourced name in an activity sentence, and only those', () => {
    const item: ActivityItem = {
      id: 'application:1',
      kind: 'application',
      at: '2026-11-10T08:00:00Z',
      actor: 'سارة منصور',
      target: 'Supporting — Mira · Crossroads',
      action: null,
      tag: null,
      typeKey: null,
      subject: null,
    };
    const { container } = render(<ActivityRow item={item} />);
    const isolated = [...container.querySelectorAll('bdi')].map((b) => b.textContent);
    expect(isolated).toEqual(['سارة منصور', 'Supporting — Mira · Crossroads']);
    expect(container.textContent).toContain('applied for');
  });
});
