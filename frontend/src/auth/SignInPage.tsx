import { useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { Field, inputClass } from "../ui/Field";
import { Wordmark } from "../ui/Wordmark";
import { SignInError } from "./client";
import { useSession } from "./session";
import styles from "./SignInPage.module.css";

type Errors = { email?: string; password?: string; form?: string };

const FAILURES = {
  "no-match": "That email and password don't match.",
  unreachable: "Couldn't reach the sign-in service. Try again.",
} as const;

function check(email: string, password: string): Errors {
  const errors: Errors = {};
  if (!email.trim()) errors.email = "Enter your email.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

/** Shown at every address while signed out. Once signed in, the page at that address appears. */
export function SignInPage() {
  const { signIn, isLocal } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = check(email, password);
    setErrors(found);
    if (found.email || found.password) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setErrors({ form: FAILURES[error instanceof SignInError ? error.kind : "unreachable"] });
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <Wordmark />
        <h1 className={styles.title}>Sign in</h1>
        <form className={styles.form} onSubmit={submit} noValidate>
          <Field label="Email" error={errors.email}>
            {(props) => (
              <input
                {...props}
                className={inputClass}
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Field label="Password" error={errors.password}>
            {(props) => (
              <input
                {...props}
                className={inputClass}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
          {errors.form ? (
            <p className={styles.error} role="alert">
              {errors.form}
            </p>
          ) : null}
          <Button type="submit" variant="primary" className={styles.submit} disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className={styles.note}>
          {isLocal
            ? "Local sign-in. Use dana@accountable.example or sam@accountable.example with the password accountable."
            : "No account yet? Ask whoever looks after Accountable to add you."}
        </p>
      </div>
    </main>
  );
}
