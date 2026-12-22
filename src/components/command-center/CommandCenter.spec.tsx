import { render, screen, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { AdminQueue, AdminQueues } from '@/shared';

vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => true };
});

// The Control Room reads, stubbed: the queues as each test sets them, the
// KPI strip and the activity feed still loading.
const metrics = vi.hoisted(() => ({ queues: undefined as AdminQueues | undefined }));
vi.mock('@/api/metrics', () => ({
  useQueuesQuery: () => ({ data: metrics.queues, isError: false, isFetching: false }),
  useOverviewQuery: () => ({ data: undefined, isError: false, isFetching: false }),
  useActivityQuery: () => ({ data: undefined, isError: false, isFetching: false }),
}));

import { CommandCenter, needsYouLine } from './CommandCenter';
import { QueueCard } from './QueueCard';
import { SupportCount } from './SupportCount';

const NOW = Date.parse('2026-11-10T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

const projects: AdminQueue = {
  key: 'projects',
  open: 7,
  overdue: 2,
  atRisk: 1,
  urgent: 0,
  oldestSince: hoursAgo(31),
  slaHours: 24,
  oldest: [
    { id: 'p1', label: 'Crossroads', detail: 'Nile Pictures', since: hoursAgo(31), overdue: true },
    { id: 'p2', label: 'Salt & Sugar', detail: null, since: hoursAgo(5), overdue: false },
  ],
};

describe('QueueCard', () => {
  // Ages come from the shared clock; pin it.
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterAll(() => vi.useRealTimers());

  it('shows the count, SLA status, oldest items and the review link', () => {
    render(<QueueCard queue={projects} index={0} focus />);
    const card = screen.getByRole('article', { name: 'Projects' });

    expect(within(card).getByText('7')).toBeInTheDocument();
    expect(within(card).getByText('2 overdue · 1 at risk')).toBeInTheDocument();
    expect(
      within(card).getByRole('img', { name: /7 waiting: 2 overdue, 1 at risk/ }),
    ).toBeVisible();

    const crossroads = within(card).getByRole('link', { name: /Crossroads/ });
    expect(crossroads).toHaveAttribute('href', '/projects/p1');
    expect(within(crossroads).getByText('31 h')).toHaveAttribute('data-overdue', 'true');

    expect(within(card).getByRole('link', { name: 'Review the projects queue' })).toHaveAttribute(
      'href',
      '/projects',
    );
  });

  it('reads calm when the queue is empty', () => {
    render(
      <QueueCard
        queue={{ ...projects, key: 'bookingAttention', open: 0, overdue: 0, atRisk: 0, oldest: [] }}
        index={3}

        focus={false}
      />,
    );
    expect(screen.getByText('Clear')).toBeInTheDocument();
    expect(screen.getByText('Nothing waiting. Nice.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review the bookings queue' })).toHaveAttribute(
      'href',
      '/bookings-attention',
    );
  });

  it('flags urgent reports', () => {
    render(<QueueCard queue={{ ...projects, key: 'reports', urgent: 1 }} index={2} focus />);
    expect(screen.getByText('1 urgent')).toBeInTheDocument();
  });
});

describe('needsYouLine', () => {
  it('leads with what is overdue, then what is close to SLA', () => {
    expect(needsYouLine({ open: 14, overdue: 3, atRisk: 2, focus: 'reports' })).toBe(
      '14 items are waiting on you — 3 overdue.',
    );
    expect(needsYouLine({ open: 1, overdue: 0, atRisk: 1, focus: 'projects' })).toBe(
      '1 item is waiting on you — 1 close to SLA.',
    );
    expect(needsYouLine({ open: 4, overdue: 0, atRisk: 0, focus: null })).toBe(
      '4 items are waiting on you, all within SLA.',
    );
    expect(needsYouLine({ open: 0, overdue: 0, atRisk: 0, focus: null })).toBe(
      'Every queue is clear.',
    );
  });
});

describe('open support requests (UX phase B8)', () => {
  const queues = (openSupportRequests?: number): AdminQueues => ({
    queues: [projects, { ...projects, key: 'reports', open: 0, overdue: 0, atRisk: 0, oldest: [] }],
    ...(openSupportRequests === undefined ? {} : { openSupportRequests }),
    generatedAt: '2026-11-10T12:00:00.000Z',
  });

  it('shows the count with a link to the support inbox', () => {
    render(<SupportCount open={3} />);
    const card = screen.getByRole('article', { name: 'Support' });
    expect(within(card).getByText('3')).toBeInTheDocument();
    expect(within(card).getByText('open requests')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Review the support requests' })).toHaveAttribute(
      'href',
      '/support-requests',
    );
  });

  it('reads one open request in the singular', () => {
    render(<SupportCount open={1} />);
    expect(screen.getByText('open request')).toBeInTheDocument();
  });

  it('sits beside the queue cards on the Command Center, zero included', () => {
    metrics.queues = queues(0);
    render(<CommandCenter />);
    const section = screen.getByRole('region', { name: 'Queues' });
    expect(within(section).getByRole('article', { name: 'Projects' })).toBeInTheDocument();
    expect(within(section).getByRole('article', { name: 'Support' })).toHaveTextContent(
      '0open requests',
    );
  });

  it('is left out when the API sends no count', () => {
    metrics.queues = queues();
    render(<CommandCenter />);
    expect(screen.getByRole('article', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Support' })).toBeNull();
  });
});
