import styles from "./Pills.module.css";

interface PillsProps<T extends string> {
  /** Lu par les lecteurs d'écran. */
  label: string;
  options: readonly { readonly value: T; readonly label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Filtres d'un écran, sur une ligne qui défile. */
export function Pills<T extends string>({ label, options, value, onChange }: PillsProps<T>) {
  return (
    <div className={styles.pills} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.pill}
          aria-pressed={option.value === value}
          onClick={(event) => {
            onChange(option.value);
            const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
            event.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior });
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
