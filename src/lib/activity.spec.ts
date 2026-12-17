import { describe, expect, it } from 'vitest';

import type { ActivityItem } from '@/shared';

import { describeActivity, isNotifyingKind, isUrgentItem, newActivityIds } from './activity';

const item = (overrides: Partial<ActivityItem>): ActivityItem => ({
  id: 'x:1',
  kind: 'talentJoined',
  at: '2026-11-10T08:00:00Z',
  actor: null,
  target: null,
  action: null,
  tag: null,
  typeKey: null,
  subject: null,
  ...overrides,
});

const text = (overrides: Partial<ActivityItem>) => describeActivity(item(overrides)).text;

describe('describeActivity sentences', () => {
  it('phrases sign-ups', () => {
    expect(text({ kind: 'talentJoined', actor: 'Mona Adel' })).toBe('Mona Adel joined as talent');
    expect(text({ kind: 'producerJoined', actor: 'Nile Pictures' })).toBe(
      'Nile Pictures joined as a producer',
    );
  });

  it('phrases project flow', () => {
    expect(text({ kind: 'projectSubmitted', actor: 'Nile Pictures', target: 'Crossroads' })).toBe(
      'Nile Pictures submitted Crossroads for review',
    );
    expect(text({ kind: 'projectPublished', target: 'Crossroads' })).toBe('Crossroads went live');
  });

  it('phrases marketplace events', () => {
    expect(text({ kind: 'application', actor: 'Omar', target: 'Lead — Daniel’s sister' })).toBe(
      'Omar applied for Lead — Daniel’s sister',
    );
    expect(text({ kind: 'bookingAccepted', actor: 'Omar', target: 'Salt & Sugar' })).toBe(
      'Omar accepted a booking on Salt & Sugar',
    );
    expect(text({ kind: 'bookingAccepted', actor: 'Omar' })).toBe('Omar accepted a booking');
  });

  it('calls out urgent reports', () => {
    expect(text({ kind: 'reportFiled', actor: 'Sara', target: 'Crossroads' })).toBe(
      'Sara reported Crossroads',
    );
    expect(text({ kind: 'reportFiled', actor: 'Sara', target: 'Crossroads', tag: 'URGENT' })).toBe(
      'Sara filed an urgent report on Crossroads',
    );
  });

  it('phrases verification requests with the kind as detail', () => {
    expect(
      text({ kind: 'verificationSubmitted', actor: 'Magdy Saleh', target: 'National ID' }),
    ).toBe('Magdy Saleh asked to be verified · National ID');
  });

  it('turns audit actions into verbs', () => {
    expect(
      text({
        kind: 'adminAction',
        actor: 'ops@on-set.app',
        action: 'admin.project_approve',
        target: 'Crossroads',
      }),
    ).toBe('ops@on-set.app approved Crossroads');
    expect(
      text({ kind: 'adminAction', actor: 'ops@on-set.app', action: 'report.dismiss', target: 'X' }),
    ).toBe('ops@on-set.app dismissed a report on X');
    expect(
      text({
        kind: 'adminAction',
        actor: 'ops@on-set.app',
        action: 'admin.role_close',
        target: 'Y',
      }),
    ).toBe('ops@on-set.app role close on Y');
  });

  it('never prints "null" when names are missing', () => {
    expect(text({ kind: 'projectSubmitted' })).toBe('A producer submitted a project for review');
    expect(text({ kind: 'adminAction' })).toBe('An admin acted on an item');
    expect(text({ kind: 'application', actor: '  ' })).toBe('Someone applied for a role');
  });

  it('marks names as strong parts', () => {
    const { parts } = describeActivity(
      item({ kind: 'projectSubmitted', actor: 'Nile', target: 'Crossroads' }),
    );
    expect(parts.filter((p) => p.strong).map((p) => p.text)).toEqual(['Nile', 'Crossroads']);
  });
});

describe('describeActivity links', () => {
  it('links users and projects to their pages, reports and verifications to their queues', () => {
    expect(describeActivity(item({ subject: { type: 'user', id: 'u1' } })).href).toBe('/users/u1');
    expect(describeActivity(item({ subject: { type: 'project', id: 'p/1' } })).href).toBe(
      '/projects/p%2F1',
    );
    expect(describeActivity(item({ subject: { type: 'report', id: 'r1' } })).href).toBe('/reports');
    expect(describeActivity(item({ subject: { type: 'verification', id: 'v1' } })).href).toBe(
      '/verifications',
    );
  });

  it('has no link where no page exists', () => {
    expect(describeActivity(item({ subject: { type: 'booking', id: 'b1' } })).href).toBeNull();
    expect(describeActivity(item({ subject: { type: 'application', id: 'a1' } })).href).toBeNull();
    expect(describeActivity(item({ subject: null })).href).toBeNull();
  });
});

describe('helpers', () => {
  it('knows which kinds notify', () => {
    expect(isNotifyingKind('reportFiled')).toBe(true);
    expect(isNotifyingKind('projectSubmitted')).toBe(true);
    expect(isNotifyingKind('verificationSubmitted')).toBe(true);
    expect(isNotifyingKind('application')).toBe(false);
  });

  it('flags only urgent reports', () => {
    expect(isUrgentItem({ kind: 'reportFiled', tag: 'URGENT' })).toBe(true);
    expect(isUrgentItem({ kind: 'reportFiled', tag: 'NORMAL' })).toBe(false);
    expect(isUrgentItem({ kind: 'projectSubmitted', tag: 'URGENT' })).toBe(false);
  });

  it('finds ids new since the previous poll, none on first load', () => {
    expect(newActivityIds(null, [{ id: 'a' }])).toEqual(new Set());
    expect(newActivityIds(new Set(['a']), [{ id: 'b' }, { id: 'a' }])).toEqual(new Set(['b']));
  });
});
