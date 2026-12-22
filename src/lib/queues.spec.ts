import { describe, expect, it } from 'vitest';

import type { AdminQueue, AdminQueueKey } from '@/shared';

import {
  navBadge,
  openCountBadge,
  orderQueues,
  queueStatusLine,
  summarizeNeedsYou,
} from './queues';

const queue = (key: AdminQueueKey, open: number, overdue = 0, atRisk = 0): AdminQueue => ({
  key,
  open,
  overdue,
  atRisk,
  urgent: 0,
  oldestSince: null,
  slaHours: 24,
  oldest: [],
});

describe('navBadge', () => {
  it('shows overdue in tally when any item is overdue', () => {
    expect(navBadge(queue('reports', 7, 2))).toEqual({
      value: 2,
      tone: 'tally',
      label: '2 overdue',
    });
  });

  it('falls back to a neutral open count', () => {
    expect(navBadge(queue('projects', 4, 0, 3))).toEqual({
      value: 4,
      tone: 'neutral',
      label: '4 open',
    });
  });

  it('is hidden for an empty or unknown queue', () => {
    expect(navBadge(queue('verifications', 0))).toBeNull();
    expect(navBadge(undefined)).toBeNull();
  });
});

describe('openCountBadge', () => {
  it('shows a neutral open count, never tally: there is no SLA to be overdue on', () => {
    expect(openCountBadge(3)).toEqual({ value: 3, tone: 'neutral', label: '3 open' });
  });

  it('is hidden when nothing is open or the API sends no count', () => {
    expect(openCountBadge(0)).toBeNull();
    expect(openCountBadge(undefined)).toBeNull();
  });
});

describe('queueStatusLine', () => {
  it('names overdue and at-risk items', () => {
    expect(queueStatusLine(queue('projects', 5, 2, 1))).toBe('2 overdue · 1 at risk');
    expect(queueStatusLine(queue('projects', 5, 0, 1))).toBe('1 at risk');
    expect(queueStatusLine(queue('projects', 5, 3))).toBe('3 overdue');
  });

  it('distinguishes a calm queue from an empty one', () => {
    expect(queueStatusLine(queue('projects', 5))).toBe('Within SLA');
    expect(queueStatusLine(queue('projects', 0))).toBe('Clear');
  });
});

describe('summarizeNeedsYou', () => {
  it('totals the queues and focuses the most overdue', () => {
    const summary = summarizeNeedsYou([
      queue('projects', 3, 1, 1),
      queue('reports', 6, 4),
      queue('verifications', 2, 0, 2),
    ]);
    expect(summary).toEqual({ open: 11, overdue: 5, atRisk: 3, focus: 'reports' });
  });

  it('focuses the most at-risk queue when nothing is overdue', () => {
    expect(
      summarizeNeedsYou([queue('projects', 3, 0, 1), queue('bookingAttention', 2, 0, 2)]).focus,
    ).toBe('bookingAttention');
  });

  it('has no focus when everything is within SLA', () => {
    expect(summarizeNeedsYou([queue('projects', 3)]).focus).toBeNull();
    expect(summarizeNeedsYou([])).toEqual({ open: 0, overdue: 0, atRisk: 0, focus: null });
  });
});

describe('orderQueues', () => {
  it('uses the operator work order regardless of API order', () => {
    const ordered = orderQueues([
      queue('bookingAttention', 1),
      queue('reports', 1),
      queue('projects', 1),
      queue('verifications', 1),
    ]);
    expect(ordered.map((q) => q.key)).toEqual([
      'projects',
      'verifications',
      'reports',
      'bookingAttention',
    ]);
  });
});
