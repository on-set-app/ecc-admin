import { describe, expect, it } from 'vitest';

import { GEO_METRIC_FIELD, parseGeoMetric } from './geoMetric';

describe('parseGeoMetric', () => {
  it('accepts talent, producers and projects; defaults to talent', () => {
    expect(parseGeoMetric('producers')).toBe('producers');
    expect(parseGeoMetric('projects')).toBe('projects');
    expect(parseGeoMetric(null)).toBe('talent');
    expect(parseGeoMetric('liveProjects')).toBe('talent');
  });

  it('maps the URL value onto the API field', () => {
    expect(GEO_METRIC_FIELD.projects).toBe('liveProjects');
  });
});
