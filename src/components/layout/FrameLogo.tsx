import styles from './AppShell.module.css';

/** The ON-SET Frame mark: viewfinder brackets around an amber bar. */
export function FrameMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="var(--text-primary)"
        strokeWidth="2.25"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        <path d="M3 8V3h5" />
        <path d="M16 3h5v5" />
        <path d="M21 16v5h-5" />
        <path d="M8 21H3v-5" />
      </g>
      <rect x="7.5" y="10.5" width="9" height="3" fill="var(--accent)" />
    </svg>
  );
}

/** Mark + "ON-SET" (amber hyphen) + mono "BACK-OFFICE". */
export function FrameLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className={styles.logo} aria-label="ON-SET Back-office">
      <FrameMark />
      {!compact && (
        <>
          <span className={styles.wordmark} aria-hidden="true">
            ON<span className={styles.wordmarkHyphen}>-</span>SET
          </span>
          <span className={`${styles.logoSub} slate-caps`} aria-hidden="true">
            Back-office
          </span>
        </>
      )}
    </span>
  );
}
