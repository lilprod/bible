import { useRef } from "react";
import { IconButton } from "./Button";
import { CloseIcon, SearchIcon } from "./icons";
import styles from "./SearchField.module.css";

interface SearchFieldProps {
  /** Nom du champ, affiché tant qu'il est vide. */
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Filtre à mesure que l'on écrit. La touche Rechercher ferme seulement le clavier. */
export function SearchField({ label, value, onChange }: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(event) => {
        event.preventDefault();
        input.current?.blur();
      }}
    >
      <SearchIcon />
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
      {value !== "" && (
        <IconButton
          label="Effacer la recherche"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          <CloseIcon />
        </IconButton>
      )}
    </form>
  );
}
