import { describe, expect, it } from 'vitest';

import { ROUTES } from '@/lib/routes';

import { activeNav, NAV_GROUPS } from './navItems';

describe('navItems', () => {
  it('lists Talent blocks right after Reports', () => {
    const operate = NAV_GROUPS.find((g) => g.label === 'Operate')!;
    const hrefs = operate.items.map((i) => i.href);
    expect(hrefs.indexOf(ROUTES.TALENT_BLOCKS)).toBe(hrefs.indexOf(ROUTES.REPORTS) + 1);
  });

  it('marks Talent blocks active on its page', () => {
    expect(activeNav('/talent-blocks')).toMatchObject({
      group: 'Operate',
      item: { label: 'Talent blocks' },
    });
    expect(activeNav(ROUTES.REPORTS)?.item.label).not.toBe('Talent blocks');
  });

  it('lists Producer types under Configure, after Skills', () => {
    const configure = NAV_GROUPS.find((g) => g.label === 'Configure')!;
    const hrefs = configure.items.map((i) => i.href);
    expect(hrefs.indexOf(ROUTES.PRODUCER_ACCOUNT_TYPES)).toBe(hrefs.indexOf(ROUTES.SKILLS) + 1);
    expect(activeNav('/producer-account-types')).toMatchObject({
      group: 'Configure',
      item: { label: 'Producer types' },
    });
  });

  it('lists Project types under Configure, after Producer types', () => {
    const configure = NAV_GROUPS.find((g) => g.label === 'Configure')!;
    const hrefs = configure.items.map((i) => i.href);
    expect(hrefs.indexOf(ROUTES.PROJECT_TYPES)).toBe(
      hrefs.indexOf(ROUTES.PRODUCER_ACCOUNT_TYPES) + 1,
    );
    expect(activeNav('/project-types')).toMatchObject({
      group: 'Configure',
      item: { label: 'Project types' },
    });
  });

  it('lists Support requests at the end of Operate, active on its page', () => {
    const operate = NAV_GROUPS.find((g) => g.label === 'Operate')!;
    expect(operate.items.at(-1)?.href).toBe(ROUTES.SUPPORT_REQUESTS);
    expect(activeNav('/support-requests')).toMatchObject({
      group: 'Operate',
      item: { label: 'Support requests' },
    });
  });
});
