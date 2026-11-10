import type { Page } from '@playwright/test';

import {
  METRICS_RANGE_SHAPE,
  type MetricsFunnel,
  type MetricsGeo,
  type MetricsOverview,
  type MetricsRange,
  type MetricsTeam,
} from '../../src/shared';
import { EgyptGovernorates } from '../../src/shared/taxonomy/egypt';

// Contract-shaped /v1/admin/metrics fixtures for UI e2e that must not depend
// on the backend's seeded numbers. Auth still goes to the real API.

const NOW = '2026-11-10T10:00:00.000Z';

function series(n: number, base: number): number[] {
  return Array.from({ length: n }, (_, i) => base + ((i * 7) % 5) * 3);
}

export function overviewFixture(range: MetricsRange): MetricsOverview {
  const { bucket, count } = METRICS_RANGE_SHAPE[range];
  const apps = series(count, 30);
  const books = apps.map((a, i) => (i % 4 === 2 ? a + 4 : Math.round(a / 3)));
  const kpi = (key: MetricsOverview['kpis'][number]['key'], s: number[]) => ({
    key,
    value: s.reduce((x, y) => x + y, 0),
    previous: Math.round(s.reduce((x, y) => x + y, 0) * 0.8),
    series: s,
  });
  return {
    range,
    bucket,
    bucketStarts: Array.from(
      { length: count },
      (_, i) => `2026-${String((i % 9) + 1).padStart(2, '0')}-01`,
    ),
    kpis: [
      kpi('talentSignups', series(count, 10)),
      kpi('producerSignups', series(count, 1)),
      kpi('projectsPublished', series(count, 1)),
      kpi('applications', apps),
      kpi('bookingsAccepted', books),
      kpi(
        'bookedEgp',
        books.map((b) => b * 5000),
      ),
    ],
    totals: { talent: 2400, producers: 140, liveProjects: 31, openRoles: 88 },
    generatedAt: NOW,
  };
}

export function funnelFixture(range: MetricsRange): MetricsFunnel {
  const values = [60, 380, 90, 30, 20, 12];
  const keys = [
    'rolesOpened',
    'applications',
    'shortlisted',
    'bookingsIssued',
    'bookingsAccepted',
    'bookingsCompleted',
  ] as const;
  return {
    range,
    steps: keys.map((key, i) => ({ key, value: values[i] })),
    health: {
      applicationsPerRole: 6.3,
      medianHoursToFirstApplication: 5.4,
      offerAcceptRatePct: 71,
      fillRatePct: 38,
    },
    generatedAt: NOW,
  };
}

export const geoFixture: MetricsGeo = {
  rows: EgyptGovernorates.map((governorate, i) => ({
    governorate,
    talent: Math.max(0, 300 - i * 15),
    producers: Math.max(0, 20 - i),
    liveProjects: i % 3,
  })),
  generatedAt: NOW,
};

export function teamFixture(range: MetricsRange): MetricsTeam {
  return {
    range,
    operators: [
      {
        userId: 'op-1',
        email: 'ops@on-set.app',
        decisions: 40,
        approvals: 30,
        rejections: 5,
        lastActiveAt: NOW,
      },
    ],
    speed: [
      { queue: 'verifications', decided: 12, medianHours: 6, p90Hours: 30, withinSlaPct: 92 },
      { queue: 'reports', decided: 4, medianHours: 3, p90Hours: 26, withinSlaPct: 75 },
    ],
    heatmap: Array.from({ length: 7 }, (_, r) =>
      Array.from({ length: 24 }, (_, h) => (h >= 9 && h <= 18 ? (r + h) % 6 : 0)),
    ),
    generatedAt: NOW,
  };
}

const RANGES = ['7d', '30d', '90d', '12m'] as const;
const asRange = (value: string | null): MetricsRange =>
  (RANGES as readonly string[]).includes(value ?? '') ? (value as MetricsRange) : '30d';

/** Serve the Insights/Team endpoints (and quiet live polls) from fixtures. */
export async function mockMetrics(page: Page): Promise<void> {
  await page.route('**/v1/admin/metrics/**', async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.split('/').pop();
    const range = asRange(url.searchParams.get('range'));
    const body =
      endpoint === 'overview'
        ? overviewFixture(range)
        : endpoint === 'funnel'
          ? funnelFixture(range)
          : endpoint === 'geo'
            ? geoFixture
            : endpoint === 'team'
              ? teamFixture(range)
              : endpoint === 'queues'
                ? { queues: [], generatedAt: NOW }
                : { items: [], nextBefore: null };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
}
