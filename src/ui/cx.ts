/** Assemble des noms de classes en ignorant les valeurs vides. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}
