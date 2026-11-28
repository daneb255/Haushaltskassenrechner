import { describe, expect, it } from "vitest";
import { berechneHaushalt, PRESETS, STANDARD } from "../src/calc/haushalt";
import { mehrbedarfAlleinerziehend, sgb2Bedarf, kdu } from "../src/calc/grundsicherung";
import { kinderzuschlag, wohnkostenanteilEltern } from "../src/calc/kinderzuschlag";
import { einzelsteuerMonat, entlastungsbetragAlleinerziehend, lohnsteuerMonat, splittingMonat } from "../src/calc/lohnsteuer";
import { sozialabgaben } from "../src/calc/sozialabgaben";
import { gesamteinkommen, wohngeld } from "../src/calc/wohngeld";
import { baueTeilenUrl, ladeZustandAusUrl } from "../src/urlState";

describe("Plausibilität: Günstigerprüfung § 31 EStG", () => {
  it("Paar mit hohem Einkommen profitiert vom Kinderfreibetrag", () => {
    const mitKindern = berechneHaushalt({
      ...STANDARD,
      bruttoVater: 9_000,
      bruttoMutter: 6_000,
      kinderAlter: [8, 5, 2],
    });
    expect(mitKindern.kinderfreibetragVorteil).toBeGreaterThan(100);
    const [stMit] = splittingMonat(15_000, 0, 3, 0.029, 0);
    const [stOhne] = splittingMonat(15_000, 0, 0, 0.029, 0);
    expect(stMit.lohnsteuer).toBeLessThan(stOhne.lohnsteuer);
  });

  it("Paar mit mittlerem Einkommen hat keinen zusätzlichen Kinderfreibetrag-Vorteil", () => {
    const r = berechneHaushalt({ ...STANDARD, bruttoVater: 4_000, bruttoMutter: 0, kinderAlter: [6, 3, 1] });
    expect(r.kinderfreibetragVorteil).toBe(0);
  });

  it("Alleinerziehende mit hohem Einkommen profitiert nach § 31 Satz 4 EStG", () => {
    const st = einzelsteuerMonat(9_000, 2, true, 0.029, 0);
    expect(st.kinderfreibetragVorteil).toBeGreaterThan(50);
  });

  it("Kirchensteuer mindert als Sonderausgabe die Einkommensteuer in der Jahressteuer (§ 10 Abs. 1 Nr. 4 EStG)", () => {
    const [ohneKiSt] = splittingMonat(8_000, 0, 0, 0.029, 0);
    const [mitKiSt] = splittingMonat(8_000, 0, 0, 0.029, 0.09);
    expect(mitKiSt.kirchensteuer).toBeGreaterThan(100);
    expect(mitKiSt.lohnsteuer).toBeLessThan(ohneKiSt.lohnsteuer);

    const singleOhne = einzelsteuerMonat(5_000, 0, false, 0.029, 0);
    const singleMit = einzelsteuerMonat(5_000, 0, false, 0.029, 0.09);
    expect(singleMit.kirchensteuer).toBeGreaterThan(50);
    expect(singleMit.lohnsteuer).toBeLessThan(singleOhne.lohnsteuer);
  });

  it("SGB-II-Karenzzeit deckelt Bruttokaltmiete bei 1,5x und berücksichtigt Heizkosten separat (§ 22 SGB II)", () => {
    // Warmmiete 1.900 €, davon 200 € Heizkosten -> Kaltmiete 1.700 €. Angemessene Kaltmiete 1.000 €.
    // Karenzzeit: min(1.700, 1.500) + 200 = 1.700 €
    expect(kdu(1_900, true, 1_000, 200)).toBe(1_700);
    // Ohne Karenzzeit: min(1.700, 1.000) + 200 = 1.200 €
    expect(kdu(1_900, false, 1_000, 200)).toBe(1_200);
  });
});

describe("Plausibilität: Sozialabgaben & Midijob", () => {
  it("Minijob bis 603 €: 0 € AN, 30 % AG", () => {
    const sv = sozialabgaben(603, 0.029, 0);
    expect(sv.an).toBe(0);
    expect(sv.ag).toBe(180.9);
  });

  it("Midijob: Kinderlosenzuschlag belastet nur AN, nicht AG", () => {
    const ohneKind = sozialabgaben(1_000, 0.029, 0);
    const einKind = sozialabgaben(1_000, 0.029, 1);
    expect(ohneKind.ag).toBe(einKind.ag);
    expect(ohneKind.an).toBeGreaterThan(einKind.an);
  });

  it("BBG KV (5.812,50 €) und BBG RV (8.450 €) deckeln SV", () => {
    const beiBbg = sozialabgaben(8_450, 0.029, 1);
    const drueber = sozialabgaben(12_000, 0.029, 1);
    expect(drueber.an).toBe(beiBbg.an);
    expect(drueber.ag).toBe(beiBbg.ag);
  });
});

describe("Plausibilität: Wohngeld & Minijob", () => {
  it("Minijob zieht keinen Arbeitnehmer-Pauschbetrag ab (§ 14 Abs. 1 Satz 3 Nr. 2 WoGG)", () => {
    const y = gesamteinkommen([{ brutto: 500, zahltSteuern: false, zahltKvPv: false, zahltRv: false }]);
    expect(y).toBe(500);
  });

  it("Reguläre Beschäftigung zieht 1.230 € Werbungskosten und 10 %-Abzüge ab", () => {
    const y = gesamteinkommen([{ brutto: 1_500, zahltSteuern: false, zahltKvPv: true, zahltRv: true }]);
    expect(y).toBeCloseTo(((1_500 * 12 - 1_230) * 0.8) / 12, 5);
  });

  it("Alleinerziehenden-Freibetrag senkt Wohngeld-Einkommen um 110 €/Monat (§ 17 Nr. 3 WoGG)", () => {
    const pers = [{ brutto: 2_200, zahltSteuern: true, zahltKvPv: true, zahltRv: true }];
    const ohne = gesamteinkommen(pers, false);
    const mit = gesamteinkommen(pers, true);
    expect(ohne - mit).toBeCloseTo(110, 5);
    expect(wohngeld(2, 5, 900, mit)).toBeGreaterThanOrEqual(wohngeld(2, 5, 900, ohne));
  });
});

describe("Alleinerziehende 2026", () => {
  it("Entlastungsbetrag § 24b EStG: 4.260 € + 240 € je weiteres Kind", () => {
    expect(entlastungsbetragAlleinerziehend(0)).toBe(0);
    expect(entlastungsbetragAlleinerziehend(1)).toBe(4_260);
    expect(entlastungsbetragAlleinerziehend(2)).toBe(4_500);
    expect(entlastungsbetragAlleinerziehend(3)).toBe(4_740);
  });

  it("Steuerklasse II führt zu geringerer Lohnsteuer als Steuerklasse I", () => {
    const st1 = lohnsteuerMonat(3_500, 1, 2, 0.029, 0);
    const st2 = lohnsteuerMonat(3_500, 2, 2, 0.029, 0);
    expect(st2.lohnsteuer).toBeLessThan(st1.lohnsteuer);
  });

  it("Mehrbedarf § 21 Abs. 3 SGB II exakt nach Alter und Kinderzahl", () => {
    expect(mehrbedarfAlleinerziehend([])).toBe(0);
    expect(mehrbedarfAlleinerziehend([5])).toBe(202.68); // 36 %
    expect(mehrbedarfAlleinerziehend([10])).toBe(67.56); // 12 %
    expect(mehrbedarfAlleinerziehend([6, 14])).toBe(202.68); // 36 % (2 unter 16)
    expect(mehrbedarfAlleinerziehend([6, 16])).toBe(135.12); // 24 %
    expect(mehrbedarfAlleinerziehend([17, 15, 10])).toBe(202.68); // 36 %
    expect(mehrbedarfAlleinerziehend([15, 12, 9, 4])).toBe(270.24); // 48 %
    expect(mehrbedarfAlleinerziehend([16, 14, 10, 7, 3, 1])).toBe(337.8); // max 60 %
    expect(mehrbedarfAlleinerziehend([19])).toBe(0); // volljährig
  });

  it("Kinderzuschlag: Mindesteinkommen 600 € und Wohnkostenanteile nach 15. Existenzminimumbericht (BT-Drs. 20/13550)", () => {
    expect(wohnkostenanteilEltern(1, "alleinerziehend")).toBeCloseTo(5_220 / (5_220 + 1_584), 6);
    expect(wohnkostenanteilEltern(2, "alleinerziehend")).toBeCloseTo(5_220 / (5_220 + 2 * 1_584), 6);
    expect(wohnkostenanteilEltern(3, "paar")).toBeCloseTo(7_848 / (7_848 + 3 * 1_584), 6);
    expect(kinderzuschlag(2, 550, 400, 1_000, "alleinerziehend", 202.68)).toBe(0);
    expect(kinderzuschlag(2, 650, 450, 1_000, "alleinerziehend", 202.68)).toBe(594);
  });

  it("Gesamtrechnung Alleinerziehende durchläuft alle Pfade plausibel", () => {
    const basis = PRESETS.alleinerziehend.eingaben;
    const nullEuro = berechneHaushalt({ ...basis, bruttoVater: 0 });
    expect(nullEuro.pfad).toBe("grundsicherung");
    expect(nullEuro.mehrbedarfAlleinerziehend).toBe(202.68);
    expect(nullEuro.haushaltskasse).toBe(sgb2Bedarf(basis.kinderAlter, basis.warmmiete, "alleinerziehend"));

    const mittel = berechneHaushalt({ ...basis, bruttoVater: 2_600 });
    expect(mittel.pfad).toBe("wohngeld_kiz");
    expect(mittel.kinderzuschlag + mittel.wohngeld).toBeGreaterThan(0);

    const hoch = berechneHaushalt({ ...basis, bruttoVater: 6_500 });
    expect(hoch.pfad).toBe("keine");
    expect(hoch.grundsicherung).toBe(0);
    expect(hoch.wohngeld).toBe(0);
    expect(hoch.kinderzuschlag).toBe(0);
  });
});

describe("Singles 2026", () => {
  it("0 € Brutto ergibt exakt RBS 1 (563 €) + Warmmiete", () => {
    const basis = PRESETS.single.eingaben;
    const r = berechneHaushalt({ ...basis, bruttoVater: 0 });
    expect(r.pfad).toBe("grundsicherung");
    expect(r.kindergeld).toBe(0);
    expect(r.kinderzuschlag).toBe(0);
    expect(r.haushaltskasse).toBe(563 + basis.warmmiete);
  });

  it("Übergang von Grundsicherung zu Wohngeld zu keiner Leistung", () => {
    const basis = PRESETS.single.eingaben;
    expect(berechneHaushalt({ ...basis, bruttoVater: 800 }).pfad).toBe("grundsicherung");
    const wgFall = berechneHaushalt({ ...basis, bruttoVater: 1_900 });
    expect(wgFall.pfad).toBe("wohngeld_kiz");
    expect(wgFall.wohngeld).toBeGreaterThan(0);
    expect(wgFall.kinderzuschlag).toBe(0);
    expect(berechneHaushalt({ ...basis, bruttoVater: 3_500 }).pfad).toBe("keine");
  });

  it("Ignoriert Partner 2 und Kinder im Single-Modus", () => {
    const r = berechneHaushalt({
      ...PRESETS.single.eingaben,
      bruttoMutter: 3_000,
      kinderAlter: [4, 2],
    });
    expect(r.mutter.brutto).toBe(0);
    expect(r.kindergeld).toBe(0);
  });
});

describe("URL-Serialisierung (Teilen-Link)", () => {
  it("Roundtrip für Alleinerziehende mit angepassten Werten", () => {
    const zustand = {
      ...PRESETS.alleinerziehend,
      eingaben: {
        ...PRESETS.alleinerziehend.eingaben,
        bruttoVater: 3_200,
        kinderAlter: [10, 4],
        warmmiete: 1_400,
        heizkosten: 140,
        kirchensteuer: 0.09 as const,
      },
      zeigeAbzuege: false,
    };
    const url = new URL(baueTeilenUrl(zustand, "https://daneb255.github.io/Haushaltskassenrechner/"));
    const geladen = ladeZustandAusUrl(url.search);
    expect(geladen.eingaben.haushaltstyp).toBe("alleinerziehend");
    expect(geladen.eingaben.bruttoVater).toBe(3_200);
    expect(geladen.eingaben.kinderAlter).toEqual([10, 4]);
    expect(geladen.eingaben.warmmiete).toBe(1_400);
    expect(geladen.eingaben.kirchensteuer).toBe(0.09);
    expect(geladen.zeigeAbzuege).toBe(false);
  });

  it("Sanitized ungültige Parameter sicher", () => {
    const geladen = ladeZustandAusUrl("?typ=ungueltig&wm=400&hk=900&ms=99&bv=-50&k=abc,5,99");
    expect(geladen.eingaben.haushaltstyp).toBe("paar");
    expect(geladen.eingaben.warmmiete).toBe(400);
    expect(geladen.eingaben.heizkosten).toBe(400);
    expect(geladen.eingaben.mietstufe).toBe(7);
    expect(geladen.eingaben.bruttoVater).toBe(0);
    expect(geladen.eingaben.kinderAlter).toEqual([5]);
  });
});
