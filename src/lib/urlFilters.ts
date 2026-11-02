// =============================================================================
// Filters live in the URL (QA 2026-11-02) so a filtered queue survives a
// reload and can be shared. Pages read with `readEnumParam` and write with
// `withParams`, which drops empty values so the URL stays clean.
// =============================================================================

export function readEnumParam<T extends string>(
  params: URLSearchParams | { get(name: string): string | null },
  name: string,
  values: readonly T[],
): T | undefined {
  const raw = params.get(name);
  return raw && (values as readonly string[]).includes(raw) ? (raw as T) : undefined;
}

/** Sentinel meaning "the user explicitly chose All" (vs. the page default). */
export const ALL_FILTER = 'ALL';

export function withParams(
  path: string,
  current: URLSearchParams | { toString(): string },
  changes: Record<string, string | number | undefined | null>,
): string {
  const next = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === null || value === '') next.delete(key);
    else next.set(key, String(value));
  }
  const qs = next.toString();
  return qs ? `${path}?${qs}` : path;
}
