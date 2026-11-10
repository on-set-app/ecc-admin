import type { EgyptGovernorate } from '@/shared/taxonomy/egypt';

// =============================================================================
// Egypt as a hex tile map: one equal-size pointy-top hex per governorate,
// placed by approximate geography (north up). Coordinates are axial (q, r);
// r is the row from the Mediterranean coast down to Aswan. Designed on an
// odd-row offset grid:
//
//   r0   MTR ALX KFS DMT PTS NSI           (coast)
//   r1     BEH GHR DAK ISM                  (delta)
//   r2   MNF QLY SHR SUZ SSI
//   r3     GIZ CAI
//   r4   FYM BNS RSE
//   r5     MNY
//   r6 NVL AST                             (New Valley west of the Nile)
//   r7     SHG
//   r8       QNA
//   r9     LXR
//   r10      ASW
// =============================================================================

export interface HexCell {
  q: number;
  r: number;
  /** Three-letter mono label drawn inside the cell. */
  code: string;
}

export const EGYPT_HEX_LAYOUT: Record<EgyptGovernorate, HexCell> = {
  Matrouh: { q: 1, r: 0, code: 'MTR' },
  Alexandria: { q: 2, r: 0, code: 'ALX' },
  'Kafr El Sheikh': { q: 3, r: 0, code: 'KFS' },
  Damietta: { q: 4, r: 0, code: 'DMT' },
  'Port Said': { q: 5, r: 0, code: 'PTS' },
  'North Sinai': { q: 6, r: 0, code: 'NSI' },
  Beheira: { q: 2, r: 1, code: 'BEH' },
  Gharbia: { q: 3, r: 1, code: 'GHR' },
  Dakahlia: { q: 4, r: 1, code: 'DAK' },
  Ismailia: { q: 5, r: 1, code: 'ISM' },
  Monufia: { q: 1, r: 2, code: 'MNF' },
  Qalyubia: { q: 2, r: 2, code: 'QLY' },
  Sharqia: { q: 3, r: 2, code: 'SHR' },
  Suez: { q: 4, r: 2, code: 'SUZ' },
  'South Sinai': { q: 5, r: 2, code: 'SSI' },
  Giza: { q: 1, r: 3, code: 'GIZ' },
  Cairo: { q: 2, r: 3, code: 'CAI' },
  Fayoum: { q: 0, r: 4, code: 'FYM' },
  'Beni Suef': { q: 1, r: 4, code: 'BNS' },
  'Red Sea': { q: 2, r: 4, code: 'RSE' },
  Minya: { q: 0, r: 5, code: 'MNY' },
  'New Valley': { q: -2, r: 6, code: 'NVL' },
  Asyut: { q: -1, r: 6, code: 'AST' },
  Sohag: { q: -1, r: 7, code: 'SHG' },
  Qena: { q: -1, r: 8, code: 'QNA' },
  Luxor: { q: -2, r: 9, code: 'LXR' },
  Aswan: { q: -2, r: 10, code: 'ASW' },
};

/** Centre of a pointy-top hex of circumradius 1 (multiply by the cell size). */
export function hexCenter({ q, r }: Pick<HexCell, 'q' | 'r'>): { x: number; y: number } {
  return { x: Math.sqrt(3) * (q + r / 2), y: 1.5 * r };
}

/** Corner points of a pointy-top hex at (cx, cy) with circumradius `size`. */
export function hexPoints(cx: number, cy: number, size: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return `${(cx + size * Math.cos(angle)).toFixed(2)},${(cy + size * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

/** Hex distance in axial coordinates (for the fill ripple). */
export function hexDistance(a: Pick<HexCell, 'q' | 'r'>, b: Pick<HexCell, 'q' | 'r'>): number {
  return (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;
}

// --- Keyboard navigation (one roving tab stop over the map) -----------------

const ALL = Object.keys(EGYPT_HEX_LAYOUT) as EgyptGovernorate[];
const centerOf = (g: EgyptGovernorate) => hexCenter(EGYPT_HEX_LAYOUT[g]);

/** Governorates in reading order: coast first, west to east within a row. */
export const HEX_READING_ORDER: readonly EgyptGovernorate[] = [...ALL].sort(
  (a, b) => EGYPT_HEX_LAYOUT[a].r - EGYPT_HEX_LAYOUT[b].r || centerOf(a).x - centerOf(b).x,
);

/** The nearest cell (by x) in the closest row above (-1) or below (+1) that has one. */
function verticalNeighbor(from: EgyptGovernorate, direction: -1 | 1): EgyptGovernorate | null {
  const { r } = EGYPT_HEX_LAYOUT[from];
  const rows = ALL.map((g) => EGYPT_HEX_LAYOUT[g].r);
  const target =
    direction < 0
      ? Math.max(-Infinity, ...rows.filter((x) => x < r))
      : Math.min(Infinity, ...rows.filter((x) => x > r));
  if (!Number.isFinite(target)) return null;
  const x = centerOf(from).x;
  return ALL.filter((g) => EGYPT_HEX_LAYOUT[g].r === target).reduce((best, g) =>
    Math.abs(centerOf(g).x - x) < Math.abs(centerOf(best).x - x) ? g : best,
  );
}

/**
 * Where a key press moves focus: ←/→ through reading order, ↑/↓ to the
 * nearest cell in the neighbouring row, Home/End to the first/last cell.
 * Null when the key is not a navigation key (or there is nowhere to go).
 */
export function hexStep(from: EgyptGovernorate, key: string): EgyptGovernorate | null {
  const i = HEX_READING_ORDER.indexOf(from);
  switch (key) {
    case 'ArrowRight':
      return HEX_READING_ORDER[Math.min(HEX_READING_ORDER.length - 1, i + 1)];
    case 'ArrowLeft':
      return HEX_READING_ORDER[Math.max(0, i - 1)];
    case 'ArrowUp':
      return verticalNeighbor(from, -1) ?? from;
    case 'ArrowDown':
      return verticalNeighbor(from, 1) ?? from;
    case 'Home':
      return HEX_READING_ORDER[0];
    case 'End':
      return HEX_READING_ORDER[HEX_READING_ORDER.length - 1];
    default:
      return null;
  }
}
