import type { ButtonHTMLAttributes, ComponentType, ReactNode } from "react";
import styles from "./Button.module.css";

type Variant = "primary" | "secondary" | "danger" | "ghost";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  icon?: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  children: ReactNode;
};

export function Button({
  variant = "secondary",
  icon: Icon,
  children,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={`${styles.btn} ${styles[variant]} ${className ?? ""}`} {...rest}>
      {Icon ? <Icon size={16} aria-hidden /> : null}
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  label: string;
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  tone?: "default" | "danger";
  /** "above-end" lines the tooltip up with the right edge, for a button at the right end of a panel. */
  tooltip?: "above" | "above-end" | "below" | "left";
};

/** An icon-only button. Its label is read out by screen readers and shown as a tooltip. */
export function IconButton({
  label,
  icon: Icon,
  tone = "default",
  tooltip = "above",
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      data-tip={label}
      data-tip-at={tooltip}
      className={`${styles.icon} ${tone === "danger" ? styles.iconDanger : ""} ${className ?? ""}`}
      {...rest}
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}
