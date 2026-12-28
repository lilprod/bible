import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APPEARANCE_KEY, MARKS, parseAppearance } from "./appearance";

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("apparence", () => {
  it("garde les choix valides et remplace les autres", () => {
    expect(parseAppearance('{"theme":"dark","mark":"bleu"}')).toEqual({ theme: "dark", mark: "bleu" });
    expect(parseAppearance('{"theme":"dark","mark":"red;}"}')).toEqual({ theme: "dark", mark: "jaune" });
    for (const text of [null, "", "{", "null", "3", "[]"]) {
      expect(parseAppearance(text)).toEqual({ theme: "auto", mark: "jaune" });
    }
  });

  it("garde le texte noir lisible sur chaque couleur", () => {
    for (const { color } of MARKS) expect((luminance(color) + 0.05) / 0.05).toBeGreaterThanOrEqual(7);
  });

  it("partage sa clé avec le script de index.html", () => {
    expect(readFileSync("index.html", "utf8")).toContain(`localStorage.getItem("${APPEARANCE_KEY}")`);
  });
});
