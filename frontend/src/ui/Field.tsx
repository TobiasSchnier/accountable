import { useId, type ReactNode } from "react";
import styles from "./Field.module.css";

type Props = {
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
};

/** A label, the control, and its error underneath. */
export function Field({ label, error, hint, optional, children }: Props) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {optional ? <span className={styles.optional}> (optional)</span> : null}
      </label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": error || hint ? messageId : undefined })}
      {error ? (
        <div className={styles.error} id={messageId}>
          {error}
        </div>
      ) : hint ? (
        <div className={styles.hint} id={messageId}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

export const inputClass = styles.input;
