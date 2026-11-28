import { describe, expect, it } from "vitest";
import { lohnsteuerMonat } from "../src/calc/lohnsteuer";
import ref from "./bmf-referenz.json";

// Referenzwerte: externe Prüfschnittstelle des BMF-Lohnsteuerrechners (PAP 2026),
// monatlich, KV-Zusatzbeitrag 2,9 %, 3 Kinder (PV-Abschlag 2), Steuerklasse V ohne Kinderfreibeträge.
// In Steuerklasse I hat die Abfrage ZKF=3 (volle Freibeträge) genutzt, daher dort nur Lohnsteuer.
describe("Lohnsteuer gegen BMF-Rechner", () => {
  for (const r of ref as { stkl: 1 | 3 | 4 | 5; brutto: number; lst: number; soli: number }[]) {
    it(`StKl ${r.stkl}, ${r.brutto} €`, () => {
      const e = lohnsteuerMonat(r.brutto, r.stkl, 3, 0.029, 0);
      expect(Math.abs(e.lohnsteuer - r.lst / 100)).toBeLessThanOrEqual(1);
      if (r.stkl !== 1) expect(Math.abs(e.soli - r.soli / 100)).toBeLessThanOrEqual(1);
    });
  }
});
