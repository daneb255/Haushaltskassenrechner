import { getParams, type RechtsstandJahr } from "../params/rechtsstand";
import {
  absetzbetrag,
  kdu as kduBerechnen,
  mehrbedarfAlleinerziehend,
  regelbedarfEltern,
  regelbedarfKind,
  sgb2Bedarf,
} from "./grundsicherung";
import { kinderzuschlagDetail } from "./kinderzuschlag";
import { einzelsteuerMonat, lohnsteuerMonat, splittingMonat, type LstErgebnis } from "./lohnsteuer";
import { sozialabgaben, type SvOptionen } from "./sozialabgaben";
import type {
  AufteilungModus,
  Eingaben,
  HaushaltErgebnis,
  Haushaltstyp,
  PersonErgebnis,
  UnterhaltModus,
} from "./types";
import { gesamteinkommen, heizkostenEntlastung, hoechstbetrag, wohngeld } from "./wohngeld";

const r2 = (x: number) => Math.round(x * 100) / 100;

const LEER_ST: LstErgebnis = { lohnsteuer: 0, soli: 0, kirchensteuer: 0, kinderfreibetragVorteil: 0 };

function person(brutto: number, st: LstErgebnis, kinder: number, e: Eingaben, svOpt: SvOptionen): PersonErgebnis {
  const sv = sozialabgaben(brutto, e.kvZusatz, kinder, svOpt);
  const netto = brutto - sv.an - st.lohnsteuer - st.soli - st.kirchensteuer;
  return {
    brutto,
    lohnsteuer: st.lohnsteuer,
    soli: st.soli,
    kirchensteuer: st.kirchensteuer,
    svAN: sv.an,
    svAG: sv.ag,
    kvAN: sv.kvAN,
    pvAN: sv.pvAN,
    rvAN: sv.rvAN,
    avAN: sv.avAN,
    kvAG: sv.kvAG,
    pvAG: sv.pvAG,
    rvAG: sv.rvAG,
    avAG: sv.avAG,
    netto: r2(netto),
  };
}

/** Berechnet Unterhaltsvorschuss (§ 2 UVG) oder manuellen Kindesunterhalt je Kind */
export function berechneUnterhaltJeKind(
  kinderAlter: number[],
  modus: UnterhaltModus,
  manuellerBetrag: number,
  bruttoElternteil: number,
  typ: Haushaltstyp,
  jahr: RechtsstandJahr = 2026,
): number[] {
  if (kinderAlter.length === 0 || modus === "keiner" || typ === "single") {
    return kinderAlter.map(() => 0);
  }
  const { uvg } = getParams(jahr);
  if (modus === "uvg") {
    return kinderAlter.map((alter) => {
      if (alter < 0 || alter >= 18) return 0;
      if (alter < 6) return uvg.bis5;
      if (alter < 12) return uvg.bis11;
      // § 1 Abs. 1a UVG: ab 12 Jahren regulär ab 600 € Brutto des alleinerziehenden Elternteils
      return bruttoElternteil >= uvg.mindestBruttoAb12 ? uvg.bis17 : 0;
    });
  }
  const gesamt = Math.max(0, manuellerBetrag);
  const jeKind = gesamt / kinderAlter.length;
  return kinderAlter.map(() => r2(jeKind));
}

export function berechneHaushalt(e: Eingaben): HaushaltErgebnis {
  const jahr: RechtsstandJahr = e.jahr ?? 2026;
  const params = getParams(jahr);
  const typ: Haushaltstyp = e.haushaltstyp ?? "paar";
  const kinder = typ === "single" ? [] : e.kinderAlter.filter((a) => a >= 0 && a < 25);
  const nKinder = kinder.length;
  const minderjaehrig = kinder.some((a) => a < 18);
  const kinderUnter14 = kinder.filter((a) => a < params.kitaAbzug.maxAlter).length;
  const erwachsene = typ === "paar" ? 2 : 1;

  const bv = Math.max(0, e.bruttoVater);
  const bm = typ === "paar" ? Math.max(0, e.bruttoMutter) : 0;
  const svOpt: SvOptionen = { jahr, sachsen: Boolean(e.sachsen), unter23: Boolean(e.unter23) };

  const kitaKosten = typ === "single" || nKinder === 0 ? 0 : Math.max(0, e.kitaKosten ?? 0);
  const kitaAbzugJahr =
    e.steuerModus === "splitting" && kitaKosten > 0 && kinderUnter14 > 0
      ? Math.min(kitaKosten * 12 * params.kitaAbzug.anteil, kinderUnter14 * params.kitaAbzug.maxJeKindJahr)
      : 0;

  let stV: LstErgebnis;
  let stM: LstErgebnis;
  let kitaSteuerErsparnisMonat = 0;

  if (typ === "paar") {
    if (e.steuerModus === "splitting") {
      [stV, stM] = splittingMonat(bv, bm, nKinder, e.kvZusatz, e.kirchensteuer, { ...svOpt, kitaAbzugJahr });
      if (kitaAbzugJahr > 0) {
        const [stVOhne, stMOhne] = splittingMonat(bv, bm, nKinder, e.kvZusatz, e.kirchensteuer, { ...svOpt, kitaAbzugJahr: 0 });
        const gesMit = stV.lohnsteuer + stV.soli + stV.kirchensteuer + stM.lohnsteuer + stM.soli + stM.kirchensteuer;
        const gesOhne =
          stVOhne.lohnsteuer + stVOhne.soli + stVOhne.kirchensteuer + stMOhne.lohnsteuer + stMOhne.soli + stMOhne.kirchensteuer;
        kitaSteuerErsparnisMonat = Math.max(0, r2(gesOhne - gesMit));
      }
    } else {
      stV = lohnsteuerMonat(bv, e.stklVater, nKinder, e.kvZusatz, e.kirchensteuer, svOpt);
      stM = lohnsteuerMonat(bm, e.stklMutter, nKinder, e.kvZusatz, e.kirchensteuer, svOpt);
    }
  } else {
    const istAlleinerziehend = typ === "alleinerziehend" && nKinder > 0;
    const stkl = istAlleinerziehend ? (e.stklVater === 1 ? 1 : 2) : 1;
    if (e.steuerModus === "splitting") {
      stV = einzelsteuerMonat(bv, nKinder, istAlleinerziehend, e.kvZusatz, e.kirchensteuer, { ...svOpt, kitaAbzugJahr });
      if (kitaAbzugJahr > 0) {
        const stOhne = einzelsteuerMonat(bv, nKinder, istAlleinerziehend, e.kvZusatz, e.kirchensteuer, {
          ...svOpt,
          kitaAbzugJahr: 0,
        });
        const gesMit = stV.lohnsteuer + stV.soli + stV.kirchensteuer;
        const gesOhne = stOhne.lohnsteuer + stOhne.soli + stOhne.kirchensteuer;
        kitaSteuerErsparnisMonat = Math.max(0, r2(gesOhne - gesMit));
      }
    } else {
      stV = lohnsteuerMonat(bv, stkl, nKinder, e.kvZusatz, e.kirchensteuer, svOpt);
    }
    stM = LEER_ST;
  }

  const vater = person(bv, stV, nKinder, e, svOpt);
  const mutter = typ === "paar" ? person(bm, stM, nKinder, e, svOpt) : person(0, LEER_ST, 0, e, svOpt);
  const netto = vater.netto + mutter.netto;
  const kindergeld = nKinder * params.kindergeld;

  // Kindesunterhalt / Unterhaltsvorschuss (UVG)
  const unterhaltModus: UnterhaltModus = e.unterhaltModus ?? "keiner";
  const unterhaltJeKind = berechneUnterhaltJeKind(
    kinder,
    unterhaltModus,
    e.unterhaltBetrag ?? 0,
    bv,
    typ,
    jahr,
  );
  const unterhalt = r2(unterhaltJeKind.reduce((s, x) => s + x, 0));

  // SGB II: Bedarf (inkl. Mehrbedarf Alleinerziehende) und bereinigtes Einkommen
  const kduAnerkannt = kduBerechnen(e.warmmiete, e.karenzzeit, e.angemesseneMiete, e.heizkosten);
  const mehrbedarf = typ === "alleinerziehend" ? mehrbedarfAlleinerziehend(kinder, jahr) : 0;
  const regelbedarfErwachsene = regelbedarfEltern(typ, jahr);
  const regelbedarfKinder = kinder.reduce((s, a) => s + regelbedarfKind(a, jahr), 0);
  const sofortzuschlagKinder = nKinder * params.sgb2Sofortzuschlag;
  const bedarf = sgb2Bedarf(kinder, kduAnerkannt, typ, jahr);
  const verdiener = typ === "paar" ? [vater, mutter] : [vater];
  const sgb2Absetzbetrag = r2(verdiener.reduce((s, p) => s + absetzbetrag(p.brutto, minderjaehrig, jahr), 0));
  const bereinigt = verdiener.reduce(
    (s, p) => s + Math.max(0, p.netto - absetzbetrag(p.brutto, minderjaehrig, jahr)),
    0,
  );

  // Kindereinkommen (Kindergeld + Unterhalt) je Kind: Überschuss über eigenen Kindesbedarf verbleibt beim Kind (§ 7 Abs. 3 Nr. 4 SGB II)
  const kduJePerson = kduAnerkannt / (erwachsene + nKinder);
  let anrechenbaresKindereinkommenSgb2 = 0;
  for (let i = 0; i < nKinder; i++) {
    const kindBedarf = regelbedarfKind(kinder[i], jahr) + params.sgb2Sofortzuschlag + kduJePerson;
    const kindEink = params.kindergeld + unterhaltJeKind[i];
    // Bei Unterhalt/UVG deckt das Kind maximal seinen eigenen SGB-II-Bedarf (Rest Kindergeld ggf. bei Eltern nach § 11 Abs. 1 Satz 5 SGB II)
    const ueberschuss = Math.max(0, kindEink - kindBedarf);
    const kindergeldUebertrag = Math.min(ueberschuss, params.kindergeld);
    anrechenbaresKindereinkommenSgb2 += Math.min(kindEink, kindBedarf) + kindergeldUebertrag;
  }

  // Vorrangige Leistungen: Kinderzuschlag und Wohngeld
  const kizDetail = kinderzuschlagDetail(
    nKinder,
    vater.brutto + mutter.brutto,
    bereinigt,
    kduAnerkannt,
    typ,
    mehrbedarf,
    unterhaltJeKind,
    jahr,
  );
  const kiz = kizDetail.betrag;
  const freibetragAlleinWog = typ === "alleinerziehend" && minderjaehrig;
  const y = gesamteinkommen(
    verdiener.map((p) => ({
      brutto: p.brutto,
      zahltSteuern: p.lohnsteuer + p.soli + p.kirchensteuer > 0,
      zahltKvPv: p.svAN > 0,
      zahltRv: p.svAN > 0,
    })),
    freibetragAlleinWog,
    unterhalt,
    jahr,
  );
  const kaltmiete = Math.max(0, e.warmmiete - e.heizkosten);
  const wgHoechst = hoechstbetrag(erwachsene + nKinder, e.mietstufe, jahr);
  const wgHeiz = heizkostenEntlastung(erwachsene + nKinder, jahr);
  const wg = wohngeld(erwachsene + nKinder, e.mietstufe, kaltmiete, y, jahr);

  const luecke = bedarf - (bereinigt + anrechenbaresKindereinkommenSgb2 + kiz + wg);
  const gedecktMitVorrang = luecke <= 0;
  const buergergeld = Math.max(0, bedarf - bereinigt - anrechenbaresKindereinkommenSgb2);
  const kizHundertEuroRegelMoeglich =
    !gedecktMitVorrang && kiz > 0 && luecke > 0 && luecke <= params.kiz.hundertEuroRegelGrenze;
  const kizHundertEuroRegelGenutzt = Boolean(e.nutzeHundertEuroRegel) && kizHundertEuroRegelMoeglich;

  let kinderzuschlagB = 0;
  let wohngeldB = 0;
  let grundsicherung = 0;
  let pfad: HaushaltErgebnis["pfad"] = "keine";

  if (gedecktMitVorrang || kizHundertEuroRegelGenutzt) {
    kinderzuschlagB = kiz;
    wohngeldB = wg;
    if (kiz > 0 || wg > 0) pfad = "wohngeld_kiz";
  } else if (buergergeld > 0) {
    grundsicherung = r2(buergergeld);
    pfad = "grundsicherung";
  }

  const steuern =
    vater.lohnsteuer +
    vater.soli +
    vater.kirchensteuer +
    mutter.lohnsteuer +
    mutter.soli +
    mutter.kirchensteuer;
  const kinderfreibetragVorteil = r2((stV.kinderfreibetragVorteil ?? 0) + (stM.kinderfreibetragVorteil ?? 0));
  const haushaltskasse = r2(netto + kindergeld + unterhalt + kinderzuschlagB + wohngeldB + grundsicherung);
  const svAN = r2(vater.svAN + mutter.svAN);
  const svAG = r2(vater.svAG + mutter.svAG);

  return {
    jahr,
    haushaltstyp: typ,
    vater,
    mutter,
    kindergeld,
    unterhalt,
    kinderzuschlag: kinderzuschlagB,
    wohngeld: wohngeldB,
    grundsicherung,
    haushaltskasse,
    verfuegbarNachWohnen: r2(haushaltskasse - e.warmmiete - kitaKosten),
    warmmiete: e.warmmiete,
    kitaKosten,
    agKosten: r2(bv + bm + svAG),
    steuern: r2(steuern),
    svAN,
    svAG,
    pfad,
    sgb2Bedarf: bedarf,
    sgb2Einkommen: r2(bereinigt),
    mehrbedarfAlleinerziehend: mehrbedarf,
    kinderfreibetragVorteil,
    kizHundertEuroRegelMoeglich,
    kizHundertEuroRegelGenutzt,
    kizWohngeldAlternative: r2(kiz + wg),
    details: {
      jahr,
      kduAnerkannt,
      regelbedarfErwachsene,
      regelbedarfKinder,
      sofortzuschlagKinder,
      sgb2Absetzbetrag,
      kizHoechstbetrag: kizDetail.hoechstbetrag,
      kizElternbedarf: kizDetail.elternbedarf,
      kizMinderungEltern: kizDetail.minderungEltern,
      kizMinderungKinder: kizDetail.minderungKinder,
      wohngeldMieteBeruecksichtigt: r2(Math.min(kaltmiete, wgHoechst) + wgHeiz),
      wohngeldHoechstbetragInklKlima: r2(wgHoechst),
      wohngeldHeizkostenEntlastung: r2(wgHeiz),
      wohngeldGesamteinkommen: r2(y),
      kitaSteuerAbzugJahr: r2(kitaAbzugJahr),
      kitaSteuerErsparnisMonat,
    },
  };
}

/** Sequenzielle Aufteilung: Partner 1 bis zur Schwelle, darüber Partner 2 */
export function aufteilen(haushaltsbrutto: number, schwelle: number): { vater: number; mutter: number } {
  const vater = Math.min(haushaltsbrutto, schwelle);
  return { vater, mutter: Math.max(0, haushaltsbrutto - schwelle) };
}

/** Aufteilung des Diagramm-Bruttos für Paare je nach gewähltem Aufteilungsmodus */
export function aufteilenNachModus(
  xWert: number,
  modus: AufteilungModus,
  schwelle: number,
  fixPartner1: number,
): { vater: number; mutter: number } {
  if (modus === "partner2") {
    return { vater: fixPartner1, mutter: Math.max(0, xWert) };
  }
  if (modus === "halbe") {
    const h = Math.round(xWert / 2);
    return { vater: h, mutter: Math.max(0, xWert - h) };
  }
  return aufteilen(xWert, schwelle);
}

export const STANDARD: Eingaben = {
  jahr: 2026,
  haushaltstyp: "paar",
  bruttoVater: 5_831,
  bruttoMutter: 0,
  steuerModus: "splitting",
  stklVater: 3,
  stklMutter: 5,
  kinderAlter: [6, 3, 1],
  warmmiete: 1_899,
  heizkosten: 150,
  mietstufe: 6,
  kirchensteuer: 0,
  kvZusatz: 0.029,
  karenzzeit: true,
  angemesseneMiete: 0,
  unterhaltModus: "keiner",
  unterhaltBetrag: 0,
  nutzeHundertEuroRegel: false,
  kitaKosten: 0,
  sachsen: false,
  unter23: false,
};

export interface PresetConfig {
  eingaben: Eingaben;
  schwelle: number;
  maxBrutto: number;
  von: number;
  bis: number;
  aufteilungModus?: AufteilungModus;
}

export const PRESETS: Record<Haushaltstyp, PresetConfig> = {
  paar: {
    eingaben: STANDARD,
    schwelle: 5_831,
    maxBrutto: 11_000,
    von: 3_431,
    bis: 5_831,
    aufteilungModus: "schwelle",
  },
  alleinerziehend: {
    eingaben: {
      ...STANDARD,
      haushaltstyp: "alleinerziehend",
      bruttoVater: 2_800,
      bruttoMutter: 0,
      steuerModus: "splitting",
      stklVater: 2,
      stklMutter: 1,
      kinderAlter: [6, 3],
      warmmiete: 1_250,
      heizkosten: 120,
      mietstufe: 5,
    },
    schwelle: 10_000,
    maxBrutto: 7_000,
    von: 1_800,
    bis: 3_600,
    aufteilungModus: "schwelle",
  },
  single: {
    eingaben: {
      ...STANDARD,
      haushaltstyp: "single",
      bruttoVater: 2_200,
      bruttoMutter: 0,
      steuerModus: "splitting",
      stklVater: 1,
      stklMutter: 1,
      kinderAlter: [],
      warmmiete: 680,
      heizkosten: 80,
      mietstufe: 5,
    },
    schwelle: 10_000,
    maxBrutto: 5_000,
    von: 1_200,
    bis: 2_400,
    aufteilungModus: "schwelle",
  },
};

export interface SchnellPreset extends PresetConfig {
  id: string;
  label: string;
  kurzbeschreibung: string;
}

export const SCHNELL_PRESETS: SchnellPreset[] = [
  {
    id: "familie-3k",
    label: "Familie (3 Kinder, Großstadt)",
    kurzbeschreibung: "Paar, 3 Kinder, Mietstufe VI, 1.899 € Warmmiete",
    ...PRESETS.paar,
  },
  {
    id: "wiedereinstieg",
    label: "Wiedereinstieg Partner 2",
    kurzbeschreibung: "Partner 1 fix 4.200 €, Diagramm zeigt Zusatzverdienst Partner 2 (2 Kinder)",
    eingaben: {
      ...STANDARD,
      bruttoVater: 4_200,
      bruttoMutter: 1_800,
      kinderAlter: [5, 2],
      warmmiete: 1_450,
      heizkosten: 140,
      mietstufe: 5,
      kitaKosten: 300,
    },
    schwelle: 4_200,
    maxBrutto: 5_000,
    von: 600,
    bis: 2_400,
    aufteilungModus: "partner2",
  },
  {
    id: "doppelverdiener-2k",
    label: "Doppelverdiener (50/50, 2 Kinder)",
    kurzbeschreibung: "Gleichmäßige Aufteilung auf beide Partner, Mietstufe V",
    eingaben: {
      ...STANDARD,
      bruttoVater: 3_200,
      bruttoMutter: 3_200,
      kinderAlter: [8, 4],
      warmmiete: 1_400,
      heizkosten: 130,
      mietstufe: 5,
    },
    schwelle: 5_000,
    maxBrutto: 11_000,
    von: 4_000,
    bis: 7_000,
    aufteilungModus: "halbe",
  },
  {
    id: "allein-uvg",
    label: "Alleinerziehend + UVG",
    kurzbeschreibung: "2 Kinder (6 & 3 J.) mit Unterhaltsvorschuss, Teilzeit → Vollzeit",
    eingaben: {
      ...PRESETS.alleinerziehend.eingaben,
      bruttoVater: 2_400,
      unterhaltModus: "uvg",
      kitaKosten: 150,
    },
    schwelle: 10_000,
    maxBrutto: 6_000,
    von: 1_600,
    bis: 3_200,
    aufteilungModus: "schwelle",
  },
  {
    id: "allein-mindestlohn",
    label: "Alleinerziehend (Mindestlohn)",
    kurzbeschreibung: "1 Kind (4 J.), 13,90 €/h bei 30 h ≈ 1.807 €, Mietstufe IV",
    eingaben: {
      ...PRESETS.alleinerziehend.eingaben,
      bruttoVater: 1_807,
      kinderAlter: [4],
      warmmiete: 920,
      heizkosten: 90,
      mietstufe: 4,
    },
    schwelle: 10_000,
    maxBrutto: 5_000,
    von: 1_205,
    bis: 2_409,
    aufteilungModus: "schwelle",
  },
  {
    id: "single-mindestlohn",
    label: "Single (Mindestlohn)",
    kurzbeschreibung: "13,90 €/h bei 40 h ≈ 2.409 € brutto, Mietstufe V",
    eingaben: {
      ...PRESETS.single.eingaben,
      bruttoVater: 2_409,
      warmmiete: 750,
      heizkosten: 80,
      mietstufe: 5,
    },
    schwelle: 10_000,
    maxBrutto: 5_000,
    von: 1_205,
    bis: 2_409,
    aufteilungModus: "schwelle",
  },
];
