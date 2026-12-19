import styles from "./Wordmark.module.css";

/** The mark of three rising bars, the name, and the tagline under them. */
export function Wordmark() {
  return (
    <div>
      <div className={styles.brand}>
        <div className={styles.mark} aria-hidden="true">
          <i style={{ height: 12, background: "var(--green)" }} />
          <i style={{ height: 19, background: "var(--marigold)" }} />
          <i style={{ height: 26, background: "var(--coral)" }} />
        </div>
        <div className={styles.word}>Accountable</div>
      </div>
      <div className={styles.tagline}>Sales, accounted for.</div>
    </div>
  );
}
