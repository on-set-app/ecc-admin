import Link from 'next/link';

import styles from './ComingNext.module.css';

interface ComingNextProps {
  title: string;
  summary: string;
}

/** Placeholder for a Control Room page that is built in the next phase. */
export function ComingNext({ title, summary }: ComingNextProps) {
  return (
    <section className={styles.wrap} aria-labelledby="coming-next-title">
      <p className={`${styles.slate} slate-caps`}>Coming next</p>
      <h1 id="coming-next-title" className={styles.title}>
        {title}
      </h1>
      <p className={styles.summary}>{summary}</p>
      <Link href="/" className={styles.back}>
        ← Back to the Command Center
      </Link>
    </section>
  );
}
