// One pill per waiting item, most urgent first: overdue (tally), at risk
// (amber), the rest neutral. Capped so a flooded queue stays one row.

export const SegmentTones = {
  OVERDUE: 'overdue',
  AT_RISK: 'atRisk',
  REST: 'rest',
} as const satisfies Record<string, string>;
export type SegmentTone = (typeof SegmentTones)[keyof typeof SegmentTones];

export const SEGMENT_PILL_CAP = 12;

export interface SegmentCounts {
  open: number;
  overdue: number;
  atRisk: number;
}

export interface SegmentLayout {
  tones: SegmentTone[];
  /** Items beyond the cap, shown as "+N". */
  extra: number;
}

const clampCount = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function buildSegments(counts: SegmentCounts, cap = SEGMENT_PILL_CAP): SegmentLayout {
  const open = clampCount(counts.open);
  const overdue = Math.min(clampCount(counts.overdue), open);
  const atRisk = Math.min(clampCount(counts.atRisk), open - overdue);
  const rest = open - overdue - atRisk;
  const all: SegmentTone[] = [
    ...Array<SegmentTone>(overdue).fill(SegmentTones.OVERDUE),
    ...Array<SegmentTone>(atRisk).fill(SegmentTones.AT_RISK),
    ...Array<SegmentTone>(rest).fill(SegmentTones.REST),
  ];
  const limit = Math.max(0, cap);
  return { tones: all.slice(0, limit), extra: Math.max(0, all.length - limit) };
}
