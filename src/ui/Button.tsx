import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";
import { cx } from "./cx";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` : une seule par écran. `quiet` : sans contour, pour les actions de ligne. */
  variant?: "primary" | "secondary" | "quiet";
  icon?: ReactNode;
  /** Occupe toute la largeur sur mobile. */
  wide?: boolean;
}

export function Button({ variant = "secondary", icon, wide = false, className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={cx(styles.button, styles[variant], wide && styles.wide, className)} {...rest}>
      {icon}
      <span>{children}</span>
    </button>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** Nom lu par les lecteurs d'écran. */
  label: string;
}

export function IconButton({ label, className, children, ...rest }: IconButtonProps) {
  return (
    <button type="button" aria-label={label} title={label} className={cx(styles.icon, className)} {...rest}>
      {children}
    </button>
  );
}
