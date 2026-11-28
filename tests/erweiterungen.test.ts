import { describe, expect, it } from "vitest";
import {
  aufteilenNachModus,
  berechneHaushalt,
  berechneUnterhaltJeKind,
  PRESETS,
  SCHNELL_PRESETS,
  STANDARD,
} from "../src/calc/haushalt";
import { kinderzuschlag } from "../src/calc/kinderzuschlag";
import { estGrund } from "../src/calc/lohnsteuer";
import { sozialabgaben } from "../src/calc/sozialabgaben";
import { gesamteinkommen } from "../src/calc/wohngeld";
import { findeOrtMietstufe } from "../src/params/mietstufen";
import { baueTeilenUrl, ladeZustandAusUrl } from "../src/urlState";

describe("Unterhalt & Unterhaltsvorschuss (UVG)", () => {
  it("UVG berechnet altersabhängige Beträge und § 1 Abs. 1a UVG (ab 12 J. ab 600 € Brutto)", () => {
    expect(berechneUnterhaltJeKind([4, 9, 14, 19], "uvg", 0, 2_000, "alleinerziehend", 2026)).toEqual([227, 299, 394, 0]);
    expect(berechneUnterhaltJeKind([4, 9, 14], "uvg", 0, 400, "alleinerziehend", 2026)).toEqual([227, 299, 0]);
  });

  it("Unterhalt mindert Kinderzuschlag um 45 % (§ 6a Abs. 6 Satz 2 BKGG) und zählt beim Wohngeld", () => {
    const kizOhne = kinderzuschlag(1, 1_500, 1_000, 900, "alleinerziehend", 202.68, [0], 2026);
    const kizMit = kinderzuschlag(1, 1_500, 1_000, 900, "alleinerziehend", 202.68, [299], 2026);
    expect(kizOhne - kizMit).toBeCloseTo(299 * 0.45, 1);

    const pers = [{ brutto: 2_000, zahltSteuern: true, zahltKvPv: true, zahltRv: true }];
    const yOhne = gesamteinkommen(pers, true, 0, 2026);
    const yMit = gesamteinkommen(pers, true, 300, 2026);
    expect(yMit - yOhne).toBeCloseTo(300, 5);
  });

  it("Alleinerziehende mit UVG erhält Unterhalt in der Haushaltskasse", () => {
    const r = berechneHaushalt({
      ...PRESETS.alleinerziehend.eingaben,
      bruttoVater: 2_600,
      kinderAlter: [6, 3],
      unterhaltModus: "uvg",
    });
    expect(r.unterhalt).toBe(299 + 227);
    expect(r.haushaltskasse).toBeGreaterThan(r.vater.netto + r.kindergeld);
  });
});

describe("100-€-Regel (§ 6a Abs. 1 Nr. 3 BKGG)", () => {
  it("Schaltet bei Lücke ≤ 100 € auf Wohngeld + Kinderzuschlag um", () => {
    // Suche einen Bruttowert im Paar-Preset, bei dem die 100-€-Regel greift
    let trefferBrutto = -1;
    for (let b = 1_500; b <= 4_500; b += 50) {
      const r = berechneHaushalt({ ...STANDARD, bruttoVater: b, bruttoMutter: 0, nutzeHundertEuroRegel: false });
      if (r.kizHundertEuroRegelMoeglich) {
        trefferBrutto = b;
        break;
      }
    }
    expect(trefferBrutto).toBeGreaterThan(0);

    const ohne = berechneHaushalt({ ...STANDARD, bruttoVater: trefferBrutto, bruttoMutter: 0, nutzeHundertEuroRegel: false });
    const mit = berechneHaushalt({ ...STANDARD, bruttoVater: trefferBrutto, bruttoMutter: 0, nutzeHundertEuroRegel: true });
    expect(ohne.pfad).toBe("grundsicherung");
    expect(mit.pfad).toBe("wohngeld_kiz");
    expect(mit.kizHundertEuroRegelGenutzt).toBe(true);
    expect(mit.kinderzuschlag + mit.wohngeld).toBeGreaterThan(0);
    expect(mit.grundsicherung).toBe(0);
  });
});

describe("Kinderbetreuungskosten (§ 10 Abs. 1 Nr. 5 EStG)", () => {
  it("80 % der Kita-Kosten mindern die Jahressteuer und erhöhen Netto", () => {
    const ohne = berechneHaushalt({ ...STANDARD, bruttoVater: 6_500, bruttoMutter: 0, kinderAlter: [4, 2], kitaKosten: 0 });
    const mit = berechneHaushalt({ ...STANDARD, bruttoVater: 6_500, bruttoMutter: 0, kinderAlter: [4, 2], kitaKosten: 400 });
    expect(mit.details.kitaSteuerAbzugJahr).toBe(3_840);
    expect(mit.details.kitaSteuerErsparnisMonat).toBeGreaterThan(40);
    expect(mit.steuern).toBeLessThan(ohne.steuern);
    expect(mit.verfuegbarNachWohnen).toBeCloseTo(mit.haushaltskasse - mit.warmmiete - 400, 2);
  });

  it("Deckelt Abzug bei 4.800 €/Jahr je Kind unter 14 Jahren", () => {
    const r = berechneHaushalt({ ...STANDARD, bruttoVater: 8_000, kinderAlter: [5, 16], kitaKosten: 1_000 });
    // Nur 1 Kind unter 14 -> max. 4.800 €/Jahr
    expect(r.details.kitaSteuerAbzugJahr).toBe(4_800);
  });
});

describe("Sonderfälle PV: Sachsen & Alter unter 23", () => {
  it("Sachsen verschiebt 0,5 %-Punkte PV vom AG zum AN", () => {
    const normal = sozialabgaben(4_000, 0.029, 1, { jahr: 2026, sachsen: false });
    const sachsen = sozialabgaben(4_000, 0.029, 1, { jahr: 2026, sachsen: true });
    expect(sachsen.pvAN - normal.pvAN).toBeCloseTo(20, 2);
    expect(normal.pvAG - sachsen.pvAG).toBeCloseTo(20, 2);
    expect(sachsen.an + sachsen.ag).toBeCloseTo(normal.an + normal.ag, 2);
  });

  it("Unter 23 zahlt keinen Kinderlosenzuschlag (+0,6 %) in der PV", () => {
    const ueber23 = sozialabgaben(4_000, 0.029, 0, { jahr: 2026, unter23: false });
    const unter23 = sozialabgaben(4_000, 0.029, 0, { jahr: 2026, unter23: true });
    expect(ueber23.pvAN - unter23.pvAN).toBeCloseTo(24, 2);
  });
});

describe("Rechtsstand 2025 vs. 2026", () => {
  it("Grundfreibetrag 2025 (12.096 €) und 2026 (12.348 €) stetig und plausibel", () => {
    expect(estGrund(12_096, 2025)).toBe(0);
    expect(estGrund(12_348, 2026)).toBe(0);
    expect(estGrund(45_000, 2026)).toBeLessThan(estGrund(45_000, 2025));
  });

  it("2026 hat 259 € Kindergeld (2025: 255 €) und 603 € Minijob-Grenze (2025: 556 €)", () => {
    const r25 = berechneHaushalt({ ...STANDARD, jahr: 2025, bruttoVater: 580, bruttoMutter: 0 });
    const r26 = berechneHaushalt({ ...STANDARD, jahr: 2026, bruttoVater: 580, bruttoMutter: 0 });
    expect(r25.kindergeld).toBe(3 * 255);
    expect(r26.kindergeld).toBe(3 * 259);
    // 580 € ist 2025 Midijob (SV AN > 0), 2026 Minijob (SV AN = 0)
    expect(r25.svAN).toBeGreaterThan(0);
    expect(r26.svAN).toBe(0);
  });
});

describe("Aufteilungsmodi, Mietstufen-Suche & Schnell-Presets", () => {
  it("Partner-Aufteilungsmodi funktionieren korrekt", () => {
    expect(aufteilenNachModus(7_000, "schwelle", 5_000, 3_000)).toEqual({ vater: 5_000, mutter: 2_000 });
    expect(aufteilenNachModus(2_400, "partner2", 5_000, 4_200)).toEqual({ vater: 4_200, mutter: 2_400 });
    expect(aufteilenNachModus(7_000, "halbe", 5_000, 3_000)).toEqual({ vater: 3_500, mutter: 3_500 });
  });

  it("Mietstufen-Ortssuche findet Großstädte präzise", () => {
    expect(findeOrtMietstufe("München")?.stufe).toBe(7);
    expect(findeOrtMietstufe("frankfurt am main")?.stufe).toBe(6);
    expect(findeOrtMietstufe("Leipzig")?.stufe).toBe(3);
    expect(findeOrtMietstufe("Chemnitz")?.stufe).toBe(1);
    expect(findeOrtMietstufe("Unbekannte Stadt XYZ")).toBeUndefined();
  });

  it("Alle Schnell-Presets berechnen fehlerfrei", () => {
    for (const p of SCHNELL_PRESETS) {
      const r = berechneHaushalt(p.eingaben);
      expect(r.haushaltskasse).toBeGreaterThan(0);
    }
  });

  it("URL-Serialisierung erhält alle neuen Optionen im Roundtrip", () => {
    const url = new URL(
      baueTeilenUrl(
        {
          eingaben: {
            ...PRESETS.alleinerziehend.eingaben,
            jahr: 2025,
            unterhaltModus: "uvg",
            nutzeHundertEuroRegel: true,
            kitaKosten: 250,
            sachsen: true,
          },
          schwelle: 10_000,
          maxBrutto: 7_000,
          von: 1_800,
          bis: 3_600,
          zeigeAbzuege: true,
          nachMiete: true,
          agModus: true,
          chartTab: "grenzbelastung",
        },
        "https://daneb255.github.io/Haushaltskassenrechner/",
      ),
    );
    const geladen = ladeZustandAusUrl(url.search);
    expect(geladen.eingaben.jahr).toBe(2025);
    expect(geladen.eingaben.unterhaltModus).toBe("uvg");
    expect(geladen.eingaben.nutzeHundertEuroRegel).toBe(true);
    expect(geladen.eingaben.kitaKosten).toBe(250);
    expect(geladen.eingaben.sachsen).toBe(true);
    expect(geladen.nachMiete).toBe(true);
    expect(geladen.agModus).toBe(true);
    expect(geladen.chartTab).toBe("grenzbelastung");
  });

  it("Teilen-Link enthält auch bei Standardwerten alle Kerndaten explizit", () => {
    const url = new URL(
      baueTeilenUrl(
        {
          ...PRESETS.paar,
          zeigeAbzuege: true,
        },
        "https://daneb255.github.io/Haushaltskassenrechner/",
      ),
    );
    expect(url.searchParams.get("j")).toBe("2026");
    expect(url.searchParams.get("typ")).toBe("paar");
    expect(url.searchParams.get("bv")).toBe(String(STANDARD.bruttoVater));
    expect(url.searchParams.get("wm")).toBe(String(STANDARD.warmmiete));
    expect(url.searchParams.get("ms")).toBe(String(STANDARD.mietstufe));
    expect(url.searchParams.get("k")).toBe("6,3,1");
  });
});
