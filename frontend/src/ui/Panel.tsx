import type { ReactNode } from "react";
import styles from "./Panel.module.css";

type Props = {
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
  labelledBy?: string;
};

export function Panel({ title, meta, actions, children, className, flush }: Props) {
  return (
    <section className={`${styles.panel} ${flush ? styles.flush : ""} ${className ?? ""}`}>
      {title || meta || actions ? (
        <div className={styles.head}>
          {title ? <h2 className={styles.title}>{title}</h2> : <span />}
          {meta || actions ? (
            <div className={styles.side}>
              {meta ? <span className={styles.meta}>{meta}</span> : null}
              {actions}
            </div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
