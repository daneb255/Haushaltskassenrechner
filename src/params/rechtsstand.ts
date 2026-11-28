/**
 * Rechtswerte für Deutschland (2025 und 2026, Primärquellen-geprüft).
 * Quellen:
 * - EStG i.d.F. SteFeG (BGBl. 2024 I Nr. 449), SolZG, SGB II, SGB IV, SGB V, SGB VI, SGB XI, BKGG, WoGG (Anlagen 1-3), UVG
 * - SV-Rechengrößenverordnungen 2025 & 2026 (BGBl. 2025 I Nr. 278)
 * - BMG-Bekanntmachungen zum durchschnittl. KV-Zusatzbeitrag 2025 (2,5 %) & 2026 (2,9 %)
 * - RBSFV 2025 & 2026 (Regelbedarfsstufen-Fortschreibungsverordnung)
 * - 15. Existenzminimumbericht der Bundesregierung (BT-Drs. 20/13550)
 * - 7. ÄndV Mindestunterhaltsverordnung (BGBl. 2024 I Nr. 359)
 */

export type RechtsstandJahr = 2025 | 2026;
export type Mietstufe = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface RechtsstandParams {
  jahr: RechtsstandJahr;
  est: {
    grundfreibetrag: number;
    zone2Ende: number;
    zone3Ende: number;
    zone4Ende: number;
    z2: { a: number; b: number };
    z3: { a: number; b: number; c: number };
    z4: { satz: number; abzug: number };
    z5: { satz: number; abzug: number };
  };
  stkl56: { w1: number; w2: number; w3: number };
  pausch: { arbeitnehmer: number; sonderausgaben: number };
  entlastungAlleinerziehend: { basis: number; jeWeiteresKind: number };
  vspAvGrenze: number;
  kinderfreibetragJeElternteil: number;
  /** § 10 Abs. 1 Nr. 5 EStG (ab 2025: 80 %, max. 4.800 €/Jahr je Kind unter 14) */
  kitaAbzug: { anteil: number; maxJeKindJahr: number; maxAlter: number };
  soli: { satz: number; milderung: number; freigrenzeSplitting: number; freigrenze: number };
  sv: {
    kvAllgemein: number;
    kvErmaessigt: number;
    kvZusatzDurchschnitt: number;
    pv: number;
    pvSachsenZuschlagAN: number;
    pvKinderlosenZuschlag: number;
    pvAbschlagJeKind: number;
    rv: number;
    av: number;
    bbgKv: number;
    bbgRv: number;
    minijobGrenze: number;
    midijobOben: number;
    minijobAgPauschal: number;
    mindestlohn: number;
  };
  kindergeld: number;
  /** § 2 UVG: monatlicher Zahlbetrag (Mindestunterhalt abzgl. volles Kindergeld) */
  uvg: { bis5: number; bis11: number; bis17: number; mindestBruttoAb12: number };
  regelbedarf: {
    allein: number;
    paarJe: number;
    rbs3: number;
    rbs4: number;
    rbs5: number;
    rbs6: number;
  };
  sgb2Sofortzuschlag: number;
  sgb2Freibetrag: {
    grund: number;
    stufen: { bis: number; satz: number }[];
    stufe3Satz: number;
    obergrenze: number;
    obergrenzeMitKind: number;
  };
  kiz: {
    hoechstbetrag: number;
    mindesteinkommenPaar: number;
    mindesteinkommenAllein: number;
    minderung: number;
    hundertEuroRegelGrenze: number;
    wohnkostenPaar: number;
    wohnkostenAllein: number;
    wohnkostenKind: number;
  };
  wohngeld: {
    hoechstbetraege: number[][];
    mehrbetrag: number[];
    heizkosten: number[];
    heizkostenMehr: number;
    klima: number[];
    klimaMehr: number;
    a: number[];
    b: number[];
    c: number[];
    minM: number[];
    minY: number[];
    mehrAb13: number;
    minAuszahlung: number;
    abzugJe: number;
    freibetragAlleinerziehend: number;
  };
}

const WOHNGELD_GEMEINSAM: RechtsstandParams["wohngeld"] = {
  hoechstbetraege: [
    [361, 408, 456, 511, 562, 615, 677],
    [437, 493, 551, 619, 680, 745, 820],
    [521, 587, 657, 737, 809, 887, 975],
    [608, 686, 766, 858, 946, 1_035, 1_139],
    [694, 782, 875, 982, 1_080, 1_183, 1_302],
  ],
  mehrbetrag: [82, 94, 106, 119, 129, 149, 163],
  heizkosten: [110.4, 142.6, 170.2, 197.8, 225.4],
  heizkostenMehr: 27.6,
  klima: [19.2, 24.8, 29.6, 34.4, 39.2],
  klimaMehr: 4.8,
  a: [4.0e-2, 3.0e-2, 2.0e-2, 1.0e-2, 0, -1.0e-2, -2.0e-2, -3.0e-2, -4.0e-2, -6.0e-2, -9.0e-2, -1.2e-1],
  b: [4.797e-4, 3.571e-4, 2.917e-4, 2.163e-4, 1.907e-4, 1.722e-4, 1.592e-4, 1.583e-4, 1.376e-4, 1.249e-4, 1.141e-4, 1.107e-4],
  c: [4.08e-5, 3.04e-5, 2.45e-5, 1.76e-5, 1.72e-5, 1.66e-5, 1.65e-5, 1.65e-5, 1.66e-5, 1.66e-5, 1.96e-5, 2.21e-5],
  minM: [54, 67, 79, 92, 103, 103, 115, 128, 140, 152, 187, 298],
  minY: [396, 679, 906, 1_132, 1_358, 1_585, 1_811, 2_037, 2_264, 2_490, 2_717, 2_943],
  mehrAb13: 65,
  minAuszahlung: 10,
  abzugJe: 0.1,
  freibetragAlleinerziehend: 1_320,
};

const REGELBEDARF_GEMEINSAM = {
  allein: 563,
  paarJe: 506,
  rbs3: 451,
  rbs4: 471,
  rbs5: 390,
  rbs6: 357,
};

const SGB2_FREIBETRAG_GEMEINSAM = {
  grund: 100,
  stufen: [
    { bis: 520, satz: 0.2 },
    { bis: 1_000, satz: 0.3 },
  ],
  stufe3Satz: 0.1,
  obergrenze: 1_200,
  obergrenzeMitKind: 1_500,
};

export const PARAMS_2025: RechtsstandParams = {
  jahr: 2025,
  est: {
    grundfreibetrag: 12_096,
    zone2Ende: 17_443,
    zone3Ende: 68_480,
    zone4Ende: 277_825,
    z2: { a: 932.3, b: 1_400 },
    z3: { a: 176.64, b: 2_397, c: 1_015.13 },
    z4: { satz: 0.42, abzug: 10_911.92 },
    z5: { satz: 0.45, abzug: 19_246.67 },
  },
  stkl56: { w1: 13_785, w2: 34_240, w3: 222_260 },
  pausch: { arbeitnehmer: 1_230, sonderausgaben: 36 },
  entlastungAlleinerziehend: { basis: 4_260, jeWeiteresKind: 240 },
  vspAvGrenze: 1_900,
  kinderfreibetragJeElternteil: 3_336 + 1_464,
  kitaAbzug: { anteil: 0.8, maxJeKindJahr: 4_800, maxAlter: 14 },
  soli: { satz: 0.055, milderung: 0.119, freigrenzeSplitting: 39_900, freigrenze: 19_950 },
  sv: {
    kvAllgemein: 0.146,
    kvErmaessigt: 0.14,
    kvZusatzDurchschnitt: 0.025,
    pv: 0.036,
    pvSachsenZuschlagAN: 0.005,
    pvKinderlosenZuschlag: 0.006,
    pvAbschlagJeKind: 0.0025,
    rv: 0.186,
    av: 0.026,
    bbgKv: 5_512.5,
    bbgRv: 8_050,
    minijobGrenze: 556,
    midijobOben: 2_000,
    minijobAgPauschal: 0.13 + 0.15 + 0.02,
    mindestlohn: 12.82,
  },
  kindergeld: 255,
  uvg: { bis5: 227, bis11: 299, bis17: 394, mindestBruttoAb12: 600 },
  regelbedarf: REGELBEDARF_GEMEINSAM,
  sgb2Sofortzuschlag: 25,
  sgb2Freibetrag: SGB2_FREIBETRAG_GEMEINSAM,
  kiz: {
    hoechstbetrag: 297,
    mindesteinkommenPaar: 900,
    mindesteinkommenAllein: 600,
    minderung: 0.45,
    hundertEuroRegelGrenze: 100,
    wohnkostenPaar: 7_560,
    wohnkostenAllein: 5_040,
    wohnkostenKind: 1_524,
  },
  wohngeld: WOHNGELD_GEMEINSAM,
};

export const PARAMS_2026: RechtsstandParams = {
  jahr: 2026,
  est: {
    grundfreibetrag: 12_348,
    zone2Ende: 17_799,
    zone3Ende: 69_878,
    zone4Ende: 277_825,
    z2: { a: 914.51, b: 1_400 },
    z3: { a: 173.1, b: 2_397, c: 1_034.87 },
    z4: { satz: 0.42, abzug: 11_135.63 },
    z5: { satz: 0.45, abzug: 19_470.38 },
  },
  stkl56: { w1: 14_071, w2: 34_939, w3: 222_260 },
  pausch: { arbeitnehmer: 1_230, sonderausgaben: 36 },
  entlastungAlleinerziehend: { basis: 4_260, jeWeiteresKind: 240 },
  vspAvGrenze: 1_900,
  kinderfreibetragJeElternteil: 3_414 + 1_464,
  kitaAbzug: { anteil: 0.8, maxJeKindJahr: 4_800, maxAlter: 14 },
  soli: { satz: 0.055, milderung: 0.119, freigrenzeSplitting: 40_700, freigrenze: 20_350 },
  sv: {
    kvAllgemein: 0.146,
    kvErmaessigt: 0.14,
    kvZusatzDurchschnitt: 0.029,
    pv: 0.036,
    pvSachsenZuschlagAN: 0.005,
    pvKinderlosenZuschlag: 0.006,
    pvAbschlagJeKind: 0.0025,
    rv: 0.186,
    av: 0.026,
    bbgKv: 5_812.5,
    bbgRv: 8_450,
    minijobGrenze: 603,
    midijobOben: 2_000,
    minijobAgPauschal: 0.13 + 0.15 + 0.02,
    mindestlohn: 13.9,
  },
  kindergeld: 259,
  uvg: { bis5: 227, bis11: 299, bis17: 394, mindestBruttoAb12: 600 },
  regelbedarf: REGELBEDARF_GEMEINSAM,
  sgb2Sofortzuschlag: 25,
  sgb2Freibetrag: SGB2_FREIBETRAG_GEMEINSAM,
  kiz: {
    hoechstbetrag: 297,
    mindesteinkommenPaar: 900,
    mindesteinkommenAllein: 600,
    minderung: 0.45,
    hundertEuroRegelGrenze: 100,
    wohnkostenPaar: 7_848,
    wohnkostenAllein: 5_220,
    wohnkostenKind: 1_584,
  },
  wohngeld: WOHNGELD_GEMEINSAM,
};

export const RECHTSSTAND_PARAMS: Record<RechtsstandJahr, RechtsstandParams> = {
  2025: PARAMS_2025,
  2026: PARAMS_2026,
};

export function getParams(jahr: RechtsstandJahr = 2026): RechtsstandParams {
  return RECHTSSTAND_PARAMS[jahr] ?? PARAMS_2026;
}
