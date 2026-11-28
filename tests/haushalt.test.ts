import { describe, expect, it } from "vitest";
import { aufteilen, berechneHaushalt, STANDARD } from "../src/calc/haushalt";

const bei = (hb: number) => {
  const a = aufteilen(hb, 5_831);
  return berechneHaushalt({ ...STANDARD, bruttoVater: a.vater, bruttoMutter: a.mutter });
};

// Referenzszenario (Paar, 3 Kinder, Mietstufe VI, 2026). Toleranz 1 %.
const nah = (ist: number, soll: number, tol = 0.01) => expect(Math.abs(ist - soll) / soll).toBeLessThan(tol);

describe("Referenzszenario Paar, 3 Kinder, Mietstufe VI", () => {
  it("0 € Brutto: Grundsicherung 4.090 €", () => expect(bei(0).haushaltskasse).toBe(4_090));
  it("2.000 € Brutto: 4.468 €", () => expect(bei(2_000).haushaltskasse).toBe(4_468));
  it("3.431 € Brutto: ca. 5.079 €", () => nah(bei(3_431).haushaltskasse, 5_079));
  it("5.831 € Brutto: ca. 5.114 €", () => nah(bei(5_831).haushaltskasse, 5_114));
  it("10.848 € Brutto: ca. 7.572 €", () => nah(bei(10_848).haushaltskasse, 7_572));
  it("10.848 € Brutto: Abzüge ca. 6.361 €", () => {
    const r = bei(10_848);
    nah(r.steuern + r.svAN + r.svAG, 6_361);
  });
  it("Lohn +2.400 € bringt nur wenig mehr", () => {
    const d = bei(5_831).haushaltskasse - bei(3_431).haushaltskasse;
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(60);
  });
  it("Pfade: erst Grundsicherung, dann Wohngeld/KiZ, dann keine Leistung", () => {
    expect(bei(1_000).pfad).toBe("grundsicherung");
    expect(bei(4_000).pfad).toBe("wohngeld_kiz");
    expect(bei(9_000).pfad).toBe("keine");
  });
});
