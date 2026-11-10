import type { MetricsGeoRow } from '@/shared';

// The hex map's metric, as it appears in the URL (`?map=`). `projects` reads
// better in a link than the API field name `liveProjects`.

export const MAP_PARAM = 'map';

export const GeoMetrics = {
  TALENT: 'talent',
  PRODUCERS: 'producers',
  PROJECTS: 'projects',
} as const satisfies Record<string, string>;
export type GeoMetric = (typeof GeoMetrics)[keyof typeof GeoMetrics];
export const GeoMetricValues = Object.values(GeoMetrics) as GeoMetric[];
export const DEFAULT_GEO_METRIC: GeoMetric = GeoMetrics.TALENT;

/** Which MetricsGeoRow field each map metric reads. */
export const GEO_METRIC_FIELD: Record<GeoMetric, keyof Omit<MetricsGeoRow, 'governorate'>> = {
  talent: 'talent',
  producers: 'producers',
  projects: 'liveProjects',
};

export const GEO_METRIC_LABELS: Record<GeoMetric, { label: string; noun: (n: number) => string }> =
  {
    talent: { label: 'Talent', noun: () => 'talent' },
    producers: { label: 'Producers', noun: (n) => (n === 1 ? 'producer' : 'producers') },
    projects: {
      label: 'Live projects',
      noun: (n) => (n === 1 ? 'live project' : 'live projects'),
    },
  };

export function parseGeoMetric(raw: string | null | undefined): GeoMetric {
  return (GeoMetricValues as string[]).includes(raw ?? '')
    ? (raw as GeoMetric)
    : DEFAULT_GEO_METRIC;
}
