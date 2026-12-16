import { useState } from "react";
import { ApiError, type FieldErrors } from "../api";
import { toast } from "./Toasts";

/**
 * Form state for the slide-over forms: the values, the errors under each field, and a
 * message at the top when the save failed. `save` reports the outcome in plain words.
 */
export function useForm<V extends Record<string, unknown>>(initial: V) {
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();

  function set<K extends keyof V>(key: K, value: V[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key as string]) {
      setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => field !== key)));
    }
  }

  /** Shows the errors and returns false when `found` has any. */
  function check(found: FieldErrors): boolean {
    setErrors(found);
    setFormError(Object.keys(found).length ? "Check the highlighted fields." : undefined);
    return Object.keys(found).length === 0;
  }

  /** Takes the errors off these fields, and the message at the top once no field has one left. */
  function clearErrors(...keys: (keyof V & string)[]) {
    const rest = Object.fromEntries(Object.entries(errors).filter(([key]) => !keys.includes(key as keyof V & string)));
    setErrors(rest);
    if (Object.keys(rest).length === 0) setFormError(undefined);
  }

  async function save<T>(run: () => Promise<T>, what: string): Promise<T | undefined> {
    try {
      const result = await run();
      toast(`${capitalize(what)} saved.`);
      return result;
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(error.fields);
        setFormError(error.message);
      } else {
        setFormError(`Couldn't save the ${what}. Try again.`);
        toast.error(`Couldn't save the ${what}. Try again.`);
      }
      return undefined;
    }
  }

  return { values, set, setValues, errors, formError, check, clearErrors, save };
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Required, and at most 120 characters, as the server checks it. */
export function checkName(value: string): string | undefined {
  if (!value.trim()) return "Required.";
  if (value.trim().length > 120) return "Use 120 characters or fewer.";
  return undefined;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
