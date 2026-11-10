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
