import { getParams, type RechtsstandJahr } from "../params/rechtsstand";
import type { Steuerklasse } from "./types";
import { pvAnSatz, sozialabgaben, type SvOptionen } from "./sozialabgaben";

export interface SteuerOptionen extends SvOptionen {
  /** Abziehbare Kinderbetreuungskosten pro Jahr (§ 10 Abs. 1 Nr. 5 EStG) */
  kitaAbzugJahr?: number;
}

/** Tarifliche Einkommensteuer nach § 32a Abs. 1 EStG (Grundtabelle) */
export function estGrund(zvE: number, jahr: RechtsstandJahr = 2026): number {
  const { est: EST } = getParams(jahr);
  const x = Math.floor(Math.max(zvE, 0));
  let st: number;
  if (x <= EST.grundfreibetrag) st = 0;
  else if (x <= EST.zone2Ende) {
    const y = (x - EST.grundfreibetrag) / 10_000;
    st = (EST.z2.a * y + EST.z2.b) * y;
  } else if (x <= EST.zone3Ende) {
    const z = (x - EST.zone2Ende) / 10_000;
    st = (EST.z3.a * z + EST.z3.b) * z + EST.z3.c;
  } else if (x <= EST.zone4Ende) st = EST.z4.satz * x - EST.z4.abzug;
  else st = EST.z5.satz * x - EST.z5.abzug;
  return Math.floor(st);
}

/** Splitting § 32a Abs. 5 EStG */
export function estSplitting(zvE: number, jahr: RechtsstandJahr = 2026): number {
  return 2 * estGrund(Math.floor(Math.max(zvE, 0) / 2), jahr);
}

/** Steuerklasse V/VI nach § 39b Abs. 2 Satz 7 EStG (Ablauf wie PAP MST5_6) */
export function estKlasse56(zvE: number, jahr: RechtsstandJahr = 2026): number {
  const { stkl56: STKL56 } = getParams(jahr);
  const up56 = (zx: number) => {
    const diff = (estGrund(zx * 1.25, jahr) - estGrund(zx * 0.75, jahr)) * 2;
    const mist = Math.floor(zx * 0.14);
    return Math.max(diff, mist);
  };
  const zzx = Math.floor(Math.max(zvE, 0));
  if (zzx > STKL56.w2) {
    let st = up56(STKL56.w2);
    if (zzx > STKL56.w3) {
      st = Math.floor(st + (STKL56.w3 - STKL56.w2) * 0.42);
      st = Math.floor(st + (zzx - STKL56.w3) * 0.45);
    } else {
      st = Math.floor(st + (zzx - STKL56.w2) * 0.42);
    }
    return st;
  }
  let st = up56(zzx);
  if (zzx > STKL56.w1) {
    const vergl = st;
    const hoch = Math.floor(up56(STKL56.w1) + (zzx - STKL56.w1) * 0.42);
    st = Math.min(hoch, vergl);
  }
  return st;
}

/** Entlastungsbetrag für Alleinerziehende nach § 24b Abs. 2 EStG (Jahr) */
export function entlastungsbetragAlleinerziehend(kinderUnter25: number, jahr: RechtsstandJahr = 2026): number {
  if (kinderUnter25 <= 0) return 0;
  const { entlastungAlleinerziehend } = getParams(jahr);
  return entlastungAlleinerziehend.basis + (kinderUnter25 - 1) * entlastungAlleinerziehend.jeWeiteresKind;
}

/** Vorsorgepauschale (Jahr) nach § 39b Abs. 2 Satz 5 Nr. 3 EStG (Lohnsteuerabzug) */
export function vorsorgepauschale(
  jahreslohn: number,
  kvZusatz: number,
  kinderUnter25: number,
  stkl: Steuerklasse,
  opt: SvOptionen = {},
): number {
  const { sv: SV, vspAvGrenze: VSP_AV_GRENZE } = getParams(opt.jahr);
  const bbgKv = SV.bbgKv * 12;
  const bbgRv = SV.bbgRv * 12;
  const rv = Math.min(jahreslohn, bbgRv) * (SV.rv / 2);
  const kv = Math.min(jahreslohn, bbgKv) * (SV.kvErmaessigt / 2 + kvZusatz / 2);
  const pv = Math.min(jahreslohn, bbgKv) * pvAnSatz(kinderUnter25, opt);
  const avVoll = Math.min(jahreslohn, bbgRv) * (SV.av / 2);
  void stkl;
  const av = Math.max(0, Math.min(avVoll, VSP_AV_GRENZE - (kv + pv)));
  return Math.ceil(rv + kv + pv + av);
}

/** Tatsächliche abziehbare Vorsorgeaufwendungen (Jahr) für die Veranlagung (§ 10 EStG) */
function vorsorgeVeranlagung(
  bruttoMonat: number,
  kvZusatz: number,
  kinderUnter25: number,
  avCap: number,
  opt: SvOptionen = {},
): { rv: number; kvPv: number; av: number } {
  const { sv: SV } = getParams(opt.jahr);
  if (bruttoMonat <= SV.minijobGrenze) return { rv: 0, kvPv: 0, av: 0 };
  const sv = sozialabgaben(bruttoMonat, kvZusatz, kinderUnter25, opt);
  // Basis-KV nach § 10 Abs. 1 Nr. 3 Buchst. a EStG: 4 % Kürzung des allgemeinen KV-Anteils (Krankengeld)
  const kvBasisFaktor = (SV.kvErmaessigt / 2 + kvZusatz / 2) / (SV.kvAllgemein / 2 + kvZusatz / 2);
  const rv = sv.rvAN * 12;
  const kvPv = (sv.kvAN * kvBasisFaktor + sv.pvAN) * 12;
  const av = Math.max(0, Math.min(sv.avAN * 12, avCap - kvPv));
  return { rv, kvPv, av };
}

export function zvEJahr(
  jahreslohn: number,
  kvZusatz: number,
  kinderUnter25: number,
  stkl: Steuerklasse,
  opt: SvOptionen = {},
): number {
  const { pausch: PAUSCH } = getParams(opt.jahr);
  const vsp = vorsorgepauschale(jahreslohn, kvZusatz, kinderUnter25, stkl, opt);
  const entlastung = stkl === 2 ? entlastungsbetragAlleinerziehend(kinderUnter25, opt.jahr) : 0;
  return Math.max(0, jahreslohn - PAUSCH.arbeitnehmer - PAUSCH.sonderausgaben - vsp - entlastung);
}

function jahresSteuer(zvE: number, stkl: Steuerklasse, jahr: RechtsstandJahr = 2026): number {
  if (stkl === 3) return estSplitting(zvE, jahr);
  if (stkl === 5) return estKlasse56(zvE, jahr);
  return estGrund(zvE, jahr);
}

export interface LstErgebnis {
  lohnsteuer: number;
  soli: number;
  kirchensteuer: number;
  /** Monatliche Steuerersparnis über Kindergeld hinaus (Günstigerprüfung § 31 EStG) */
  kinderfreibetragVorteil?: number;
}

/** Monatliche Lohnsteuer, Soli und Kirchensteuer (Lohnsteuerabzug nach § 39b EStG) */
export function lohnsteuerMonat(
  brutto: number,
  stkl: Steuerklasse,
  kinderUnter25: number,
  kvZusatz: number,
  kiStSatz: number,
  opt: SvOptionen = {},
): LstErgebnis {
  const jahr = opt.jahr ?? 2026;
  const { sv: SV, kinderfreibetragJeElternteil: KFB, soli: SOLI } = getParams(jahr);
  if (brutto <= SV.minijobGrenze) return { lohnsteuer: 0, soli: 0, kirchensteuer: 0, kinderfreibetragVorteil: 0 };
  const jl = brutto * 12;
  const zvE = zvEJahr(jl, kvZusatz, kinderUnter25, stkl, opt);
  const lstJahr = jahresSteuer(zvE, stkl, jahr);

  // Bemessungsgrundlage für Soli und KiSt: mit Kinderfreibeträgen (§ 51a Abs. 2a EStG)
  const zaehler = stkl === 3 ? 2 : stkl === 5 ? 0 : 1;
  const kfb = kinderUnter25 * zaehler * KFB;
  const bmg = jahresSteuer(Math.max(0, zvE - kfb), stkl, jahr);

  const freigrenze = stkl === 3 ? SOLI.freigrenzeSplitting : SOLI.freigrenze;
  const soliJahr = bmg > freigrenze ? Math.min(bmg * SOLI.satz, (bmg - freigrenze) * SOLI.milderung) : 0;
  const kistJahr = bmg * kiStSatz;

  const cent = (x: number) => Math.floor((x / 12) * 100) / 100;
  return { lohnsteuer: cent(lstJahr), soli: cent(soliJahr), kirchensteuer: cent(kistJahr), kinderfreibetragVorteil: 0 };
}

/**
 * Jahressteuer bei Zusammenveranlagung (Splitting) für zwei Arbeitnehmer, je Monat.
 * Inkl. Günstigerprüfung Kindergeld vs. Kinderfreibetrag (§ 31 EStG), Kinderbetreuungskosten (§ 10 Abs. 1 Nr. 5 EStG)
 * und tatsächlicher Vorsorgeaufwendungen (§ 10 EStG).
 */
export function splittingMonat(
  bruttoA: number,
  bruttoB: number,
  kinderUnter25: number,
  kvZusatz: number,
  kiStSatz: number,
  opt: SteuerOptionen = {},
): [LstErgebnis, LstErgebnis] {
  const jahr = opt.jahr ?? 2026;
  const {
    sv: SV,
    pausch: PAUSCH,
    vspAvGrenze: VSP_AV_GRENZE,
    kinderfreibetragJeElternteil: KFB,
    kindergeld: KINDERGELD,
    soli: SOLI,
  } = getParams(jahr);

  const eink = (b: number) => (b <= SV.minijobGrenze ? 0 : Math.max(0, b * 12 - PAUSCH.arbeitnehmer));
  const ea = eink(bruttoA);
  const eb = eink(bruttoB);

  const va = vorsorgeVeranlagung(bruttoA, kvZusatz, kinderUnter25, VSP_AV_GRENZE, opt);
  const vb = vorsorgeVeranlagung(bruttoB, kvZusatz, kinderUnter25, VSP_AV_GRENZE, opt);
  // Gemeinsame Höchstbetragsprüfung nach § 10 Abs. 4 EStG (2 × 1.900 € = 3.800 €)
  const svAvRoh =
    (bruttoA > SV.minijobGrenze ? sozialabgaben(bruttoA, kvZusatz, kinderUnter25, opt).avAN * 12 : 0) +
    (bruttoB > SV.minijobGrenze ? sozialabgaben(bruttoB, kvZusatz, kinderUnter25, opt).avAN * 12 : 0);
  const kvPvSumme = va.kvPv + vb.kvPv;
  const avGemeinsam = Math.max(0, Math.min(svAvRoh, 2 * VSP_AV_GRENZE - kvPvSumme));

  const vorsorgeGesamt = va.rv + vb.rv + kvPvSumme + avGemeinsam;
  const sonderPausch = ea > 0 || eb > 0 ? 2 * PAUSCH.sonderausgaben : 0;
  const kitaAbzug = Math.max(0, opt.kitaAbzugJahr ?? 0);
  const summeBasis = Math.max(0, ea + eb - vorsorgeGesamt - sonderPausch);
  const kfb = kinderUnter25 * 2 * KFB;

  // Gezahlte Kirchensteuer (§ 10 Abs. 1 Nr. 4) & Kinderbetreuung (§ 10 Abs. 1 Nr. 5) ersetzen den Pauschbetrag (72 €)
  let summe = Math.max(0, summeBasis - Math.max(0, kitaAbzug - sonderPausch));
  let bmg = estSplitting(Math.max(0, summe - kfb), jahr);
  let kist = bmg * kiStSatz;
  if (kiStSatz > 0) {
    for (let i = 0; i < 4; i++) {
      const extraSonder = Math.max(0, kitaAbzug + kist - sonderPausch);
      summe = Math.max(0, summeBasis - extraSonder);
      bmg = estSplitting(Math.max(0, summe - kfb), jahr);
      kist = bmg * kiStSatz;
    }
  }

  const estOhneKfb = estSplitting(summe, jahr);
  const estMitKfb = bmg;

  // Günstigerprüfung § 31 EStG
  const kindergeldJahr = kinderUnter25 * KINDERGELD * 12;
  const guenstigerVorteilJahr = Math.max(0, estOhneKfb - estMitKfb - kindergeldJahr);
  const estEffektiv = estOhneKfb - guenstigerVorteilJahr;

  const soli =
    bmg > SOLI.freigrenzeSplitting
      ? Math.min(bmg * SOLI.satz, (bmg - SOLI.freigrenzeSplitting) * SOLI.milderung)
      : 0;

  const za = Math.max(0, ea - va.rv - va.kvPv - va.av - (ea > 0 ? PAUSCH.sonderausgaben : 0));
  const zb = Math.max(0, eb - vb.rv - vb.kvPv - vb.av - (eb > 0 ? PAUSCH.sonderausgaben : 0));
  const teiler = za + zb;
  const anteil = (z: number) => (teiler > 0 ? z / teiler : 0);
  const cent = (x: number) => Math.round((x / 12) * 100) / 100;
  const teil = (z: number): LstErgebnis => ({
    lohnsteuer: cent(estEffektiv * anteil(z)),
    soli: cent(soli * anteil(z)),
    kirchensteuer: cent(kist * anteil(z)),
    kinderfreibetragVorteil: cent(guenstigerVorteilJahr * anteil(z)),
  });
  return [teil(za), teil(zb)];
}

/**
 * Jahressteuer bei Einzelveranlagung (Single oder Alleinerziehend), je Monat.
 * Inkl. Entlastungsbetrag (§ 24b EStG), Kinderbetreuungskosten (§ 10 Abs. 1 Nr. 5 EStG)
 * und Günstigerprüfung (§ 31 Satz 4 EStG: halber KFB vs. halbes Kindergeld).
 */
export function einzelsteuerMonat(
  brutto: number,
  kinderUnter25: number,
  alleinerziehend: boolean,
  kvZusatz: number,
  kiStSatz: number,
  opt: SteuerOptionen = {},
): LstErgebnis {
  const jahr = opt.jahr ?? 2026;
  const {
    sv: SV,
    pausch: PAUSCH,
    vspAvGrenze: VSP_AV_GRENZE,
    kinderfreibetragJeElternteil: KFB,
    kindergeld: KINDERGELD,
    soli: SOLI,
  } = getParams(jahr);

  if (brutto <= SV.minijobGrenze) return { lohnsteuer: 0, soli: 0, kirchensteuer: 0, kinderfreibetragVorteil: 0 };
  const eink = Math.max(0, brutto * 12 - PAUSCH.arbeitnehmer);
  const v = vorsorgeVeranlagung(brutto, kvZusatz, kinderUnter25, VSP_AV_GRENZE, opt);
  const entlastung = alleinerziehend ? entlastungsbetragAlleinerziehend(kinderUnter25, jahr) : 0;
  const kitaAbzug = Math.max(0, opt.kitaAbzugJahr ?? 0);
  const zvEBasis = Math.max(0, eink - v.rv - v.kvPv - v.av - PAUSCH.sonderausgaben - entlastung);
  const kfb = kinderUnter25 * KFB;

  let zvE = Math.max(0, zvEBasis - Math.max(0, kitaAbzug - PAUSCH.sonderausgaben));
  let bmg = estGrund(Math.max(0, zvE - kfb), jahr);
  let kist = bmg * kiStSatz;
  if (kiStSatz > 0) {
    for (let i = 0; i < 4; i++) {
      const extraSonder = Math.max(0, kitaAbzug + kist - PAUSCH.sonderausgaben);
      zvE = Math.max(0, zvEBasis - extraSonder);
      bmg = estGrund(Math.max(0, zvE - kfb), jahr);
      kist = bmg * kiStSatz;
    }
  }

  const estOhneKfb = estGrund(zvE, jahr);
  const estMitKfb = bmg;

  // § 31 Satz 4 EStG: Bei Einzelveranlagung mit einem Elternteil-KFB wird das halbe Kindergeld gegengerechnet
  const halbesKindergeldJahr = kinderUnter25 * (KINDERGELD / 2) * 12;
  const guenstigerVorteilJahr = Math.max(0, estOhneKfb - estMitKfb - halbesKindergeldJahr);
  const estEffektiv = estOhneKfb - guenstigerVorteilJahr;

  const soli =
    bmg > SOLI.freigrenze ? Math.min(bmg * SOLI.satz, (bmg - SOLI.freigrenze) * SOLI.milderung) : 0;

  const cent = (x: number) => Math.round((x / 12) * 100) / 100;
  return {
    lohnsteuer: cent(estEffektiv),
    soli: cent(soli),
    kirchensteuer: cent(kist),
    kinderfreibetragVorteil: cent(guenstigerVorteilJahr),
  };
}
