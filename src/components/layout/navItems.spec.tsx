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
});
