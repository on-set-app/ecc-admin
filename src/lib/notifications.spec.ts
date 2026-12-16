import { describe, expect, it } from 'vitest';

import type { ActivityItem } from '@/shared';

import {
  checkFresh,
  isUnread,
  itemsForTab,
  notifyingItems,
  NOTIFICATIONS_LAST_SEEN_KEY,
  readLastSeen,
  writeLastSeen,
} from './notifications';

const item = (kind: ActivityItem['kind'], at: string, id = `${kind}:${at}`): ActivityItem => ({
  id,
  kind,
  at,
  actor: null,
  target: null,
  action: null,
  tag: null,
  typeKey: null,
  subject: null,
});

const T1 = '2026-11-10T08:00:00Z';
const T2 = '2026-11-10T09:00:00Z';
const T3 = '2026-11-10T10:00:00Z';

describe('last-seen storage', () => {
  it('round-trips through localStorage', () => {
    writeLastSeen(1234, window.localStorage);
    expect(readLastSeen(window.localStorage)).toBe(1234);
    window.localStorage.removeItem(NOTIFICATIONS_LAST_SEEN_KEY);
    expect(readLastSeen(window.localStorage)).toBeNull();
  });

  it('survives blocked storage and junk values', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    } as unknown as Storage;
    expect(readLastSeen(blocked)).toBeNull();
    expect(() => writeLastSeen(1, blocked)).not.toThrow();
    window.localStorage.setItem(NOTIFICATIONS_LAST_SEEN_KEY, 'yesterday');
    expect(readLastSeen(window.localStorage)).toBeNull();
    expect(readLastSeen(undefined)).toBeNull();
  });
});

describe('filtering', () => {
  const feed = [
    item('projectSubmitted', T3),
    item('application', T2),
    item('reportFiled', T2),
    item('verificationSubmitted', T1),
  ];

  it('keeps only notifying kinds', () => {
    expect(notifyingItems(feed).map((i) => i.kind)).toEqual([
      'projectSubmitted',
      'reportFiled',
      'verificationSubmitted',
    ]);
    expect(notifyingItems(undefined)).toEqual([]);
  });

  it('splits by tab', () => {
    const notifying = notifyingItems(feed);
    expect(itemsForTab(notifying, 'all')).toHaveLength(3);
    expect(itemsForTab(notifying, 'reports').map((i) => i.kind)).toEqual(['reportFiled']);
    expect(itemsForTab(notifying, 'projects').map((i) => i.kind)).toEqual(['projectSubmitted']);
  });

  it('treats items newer than last-seen as unread', () => {
    expect(isUnread(item('reportFiled', T2), Date.parse(T1))).toBe(true);
    expect(isUnread(item('reportFiled', T1), Date.parse(T1))).toBe(false);
    expect(isUnread(item('reportFiled', T1), null)).toBe(true);
  });
});

describe('checkFresh', () => {
  it('never chimes on the first load', () => {
    expect(checkFresh(null, [item('reportFiled', T3)])).toEqual({
      fresh: false,
      highWater: Date.parse(T3),
    });
  });

  it('chimes once for an item newer than anything seen', () => {
    const first = checkFresh(null, [item('reportFiled', T1)]);
    const second = checkFresh(first.highWater, [item('reportFiled', T2), item('reportFiled', T1)]);
    expect(second.fresh).toBe(true);
    const third = checkFresh(second.highWater, [item('reportFiled', T2)]);
    expect(third.fresh).toBe(false);
  });

  it('chimes when the first item arrives after an empty first load', () => {
    const first = checkFresh(null, []);
    expect(first).toEqual({ fresh: false, highWater: 0 });
    expect(checkFresh(first.highWater, [item('projectSubmitted', T1)]).fresh).toBe(true);
  });

  it('does not chime when an older item resurfaces', () => {
    expect(checkFresh(Date.parse(T3), [item('reportFiled', T2)])).toEqual({
      fresh: false,
      highWater: Date.parse(T3),
    });
  });
});
