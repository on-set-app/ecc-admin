import type { ReactNode } from 'react';

import styles from './Panel.module.css';

interface PanelProps {
  id: string;
  title: string;
  /** Mono slate caption on the right of the title (e.g. "vs previous 30 days"). */
  slate?: ReactNode;
  /** Controls in the head (metric switch…), shown after the slate. */
  actions?: ReactNode;
  /** Dim while a new range loads over the previous one. */
  busy?: boolean;
  className?: string;
  children: ReactNode;
}

/** A surface section: title row, then content grouped by hairlines. */
export function Panel({
  id,
  title,
  slate,
  actions,
  busy = false,
  className,
  children,
}: PanelProps) {
  return (
    <section
      className={`${styles.panel} ${className ?? ''}`}
      aria-labelledby={id}
      aria-busy={busy}
      data-busy={busy}
    >
      <header className={styles.head}>
        <h2 id={id} className={styles.title}>
          {title}
        </h2>
        {(slate || actions) && (
          <div className={styles.headAside}>
            {slate && <span className={`${styles.slate} slate-caps`}>{slate}</span>}
            {actions}
          </div>
        )}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

interface PageHeaderProps {
  slate: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
}

export function PageHeader({ slate, title, lede, actions }: PageHeaderProps) {
  return (
    <header className={styles.pageHead}>
      <div className={styles.pageHeadText}>
        <p className={`${styles.pageSlate} slate-caps`}>{slate}</p>
        <h1 className={styles.pageTitle}>{title}</h1>
        {lede && <p className={styles.pageLede}>{lede}</p>}
      </div>
      {actions && <div className={styles.pageActions}>{actions}</div>}
    </header>
  );
}
