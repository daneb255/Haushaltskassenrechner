import { describe, expect, it } from "vitest";
import { estGrund, estKlasse56, estSplitting } from "../src/calc/lohnsteuer";
import { absetzbetrag } from "../src/calc/grundsicherung";
import { wohngeld } from "../src/calc/wohngeld";

describe("§ 32a EStG 2026", () => {
  it("Grundfreibetrag", () => {
    expect(estGrund(12_348)).toBe(0);
    expect(estGrund(12_349)).toBe(0);
  });
  it("Zonengrenzen stetig", () => {
    expect(Math.abs(estGrund(17_800) - estGrund(17_799))).toBeLessThan(2);
    expect(Math.abs(estGrund(69_879) - estGrund(69_878))).toBeLessThan(2);
  });
  it("Formel Zone 3", () => {
    // z = (40.000 - 17.799) / 10.000 = 2,2201
    const z = 2.2201;
    expect(estGrund(40_000)).toBe(Math.floor((173.1 * z + 2_397) * z + 1_034.87));
  });
  it("Spitzensatz", () => expect(estGrund(300_000)).toBe(Math.floor(0.45 * 300_000 - 19_470.38)));
  it("Splitting", () => expect(estSplitting(80_000)).toBe(2 * estGrund(40_000)));
  it("Klasse V mindestens 14 %", () => expect(estKlasse56(10_000)).toBe(1_400));
});

describe("§ 11b SGB II", () => {
  it("2.000 € mit Kind: 100 + 84 + 144 + 50 = 378 €", () => expect(absetzbetrag(2_000, true)).toBe(378));
  it("2.000 € ohne Kind: Obergrenze 1.200 €", () => expect(absetzbetrag(2_000, false)).toBe(348));
});

describe("Wohngeld", () => {
  it("kein Wohngeld bei hohem Einkommen", () => expect(wohngeld(5, 6, 1_700, 10_000)).toBe(0));
  it("mehr Einkommen, weniger Wohngeld", () => expect(wohngeld(5, 6, 1_700, 2_000)).toBeGreaterThan(wohngeld(5, 6, 1_700, 3_000)));
});
