import { getParams, type Mietstufe, type RechtsstandJahr } from "../params/rechtsstand";

export interface WohngeldEinkommen {
  /** Monatliches Brutto */
  brutto: number;
  zahltSteuern: boolean;
  zahltKvPv: boolean;
  zahltRv: boolean;
}

/** Höchstbetrag inkl. Klimakomponente (§ 12 Abs. 1 und 7 WoGG) */
export function hoechstbetrag(personen: number, stufe: Mietstufe, jahr: RechtsstandJahr = 2026): number {
  const { wohngeld: WOHNGELD } = getParams(jahr);
  const s = stufe - 1;
  const n = Math.min(personen, 5);
  const extra = Math.max(personen - 5, 0);
  const basis = WOHNGELD.hoechstbetraege[n - 1][s] + extra * WOHNGELD.mehrbetrag[s];
  const klima = WOHNGELD.klima[n - 1] + extra * WOHNGELD.klimaMehr;
  return basis + klima;
}

/** Heizkostenentlastung § 12 Abs. 6 WoGG */
export function heizkostenEntlastung(personen: number, jahr: RechtsstandJahr = 2026): number {
  const { wohngeld: WOHNGELD } = getParams(jahr);
  const n = Math.min(personen, 5);
  return WOHNGELD.heizkosten[n - 1] + Math.max(personen - 5, 0) * WOHNGELD.heizkostenMehr;
}

/**
 * Monatliches Gesamteinkommen Y nach §§ 14-17 WoGG.
 * Bei pauschal besteuertem Minijob kein Abzug des Arbeitnehmer-Pauschbetrags (§ 14 Abs. 1 Satz 3 Nr. 2 WoGG).
 * Kindesunterhalt / UVG zählen ohne Werbungskosten- und 10-%-Pauschalabzug (§ 14 Abs. 2 Nr. 19 WoGG).
 * Bei Alleinerziehenden mit minderjährigem Kind Abzug des Freibetrags von 1.320 €/Jahr (§ 17 Nr. 3 WoGG).
 */
export function gesamteinkommen(
  personen: WohngeldEinkommen[],
  freibetragAlleinerziehend = false,
  unterhaltMonat = 0,
  jahr: RechtsstandJahr = 2026,
): number {
  const { pausch: PAUSCH, sv: SV, wohngeld: WOHNGELD } = getParams(jahr);
  let jahrSumme = 0;
  for (const p of personen) {
    if (p.brutto <= 0) continue;
    const istMinijob = p.brutto <= SV.minijobGrenze;
    const einkuenfte = istMinijob ? p.brutto * 12 : Math.max(0, p.brutto * 12 - PAUSCH.arbeitnehmer);
    const abzug = WOHNGELD.abzugJe * (Number(p.zahltSteuern) + Number(p.zahltKvPv) + Number(p.zahltRv));
    jahrSumme += einkuenfte * (1 - abzug);
  }
  if (unterhaltMonat > 0) {
    jahrSumme += unterhaltMonat * 12;
  }
  if (freibetragAlleinerziehend) {
    jahrSumme = Math.max(0, jahrSumme - WOHNGELD.freibetragAlleinerziehend);
  }
  return jahrSumme / 12;
}

/**
 * Wohngeld (Mietzuschuss) nach § 19 WoGG und Anlage 3.
 * kaltmiete: Bruttokaltmiete (ohne Heizkosten).
 */
export function wohngeld(
  personen: number,
  stufe: Mietstufe,
  kaltmiete: number,
  y: number,
  jahr: RechtsstandJahr = 2026,
): number {
  if (personen < 1 || kaltmiete <= 0) return 0;
  const { wohngeld: WOHNGELD } = getParams(jahr);
  const n = Math.min(personen, 12);
  const i = n - 1;
  let m = Math.min(kaltmiete, hoechstbetrag(personen, stufe, jahr)) + heizkostenEntlastung(personen, jahr);
  let yy = y;
  m = Math.max(m, WOHNGELD.minM[i]);
  yy = Math.max(yy, WOHNGELD.minY[i]);

  const r10 = (x: number) => Math.round(x * 1e10) / 1e10;
  const z1 = r10(WOHNGELD.a[i] + WOHNGELD.b[i] * m + WOHNGELD.c[i] * yy);
  const z2 = r10(z1 * yy);
  const z3 = r10(m - z2);
  const z4 = r10(1.15 * z3);
  let wg = Math.round(z4);
  if (personen > 12) wg = Math.min(wg + (personen - 12) * WOHNGELD.mehrAb13, m);
  if (wg < WOHNGELD.minAuszahlung) return 0;
  return wg;
}
