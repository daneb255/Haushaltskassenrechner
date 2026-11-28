import { getParams, type RechtsstandJahr } from "../params/rechtsstand";

export interface SvOptionen {
  jahr?: RechtsstandJahr;
  sachsen?: boolean;
  unter23?: boolean;
}

export interface SvErgebnis {
  an: number;
  ag: number;
  /** AN-Anteile je Zweig (monatlich) */
  kvAN: number;
  pvAN: number;
  rvAN: number;
  avAN: number;
  /** AG-Anteile je Zweig (monatlich) */
  kvAG: number;
  pvAG: number;
  rvAG: number;
  avAG: number;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** PV-Arbeitnehmeranteil ohne Kinderlosenzuschlag (§ 55 Abs. 3, § 58 Abs. 3 SGB XI) */
export function pvAnBasisSatz(kinderUnter25: number, opt: SvOptionen = {}): number {
  const { sv } = getParams(opt.jahr);
  const abschlaege = Math.min(Math.max(kinderUnter25 - 1, 0), 4);
  const sachsenZuschlag = opt.sachsen ? sv.pvSachsenZuschlagAN : 0;
  return sv.pv / 2 + sachsenZuschlag - abschlaege * sv.pvAbschlagJeKind;
}

/** PV-Arbeitgeberanteil (§ 58 Abs. 1 und 3 SGB XI) */
export function pvAgSatz(opt: SvOptionen = {}): number {
  const { sv } = getParams(opt.jahr);
  return sv.pv / 2 - (opt.sachsen ? sv.pvSachsenZuschlagAN : 0);
}

/** PV-Arbeitnehmeranteil gesamt inkl. Kinderlosenzuschlag bei 0 Kindern ab 23 Jahren (§ 55 Abs. 3 SGB XI) */
export function pvAnSatz(kinderUnter25: number, opt: SvOptionen = {}): number {
  const { sv } = getParams(opt.jahr);
  const basis = pvAnBasisSatz(kinderUnter25, opt);
  const zuschlag = kinderUnter25 === 0 && !opt.unter23 ? sv.pvKinderlosenZuschlag : 0;
  return basis + zuschlag;
}

/** Monatliche Sozialabgaben für ein Arbeitsentgelt AE */
export function sozialabgaben(
  ae: number,
  kvZusatz: number,
  kinderUnter25: number,
  opt: SvOptionen = {},
): SvErgebnis {
  const leer: SvErgebnis = {
    an: 0,
    ag: 0,
    kvAN: 0,
    pvAN: 0,
    rvAN: 0,
    avAN: 0,
    kvAG: 0,
    pvAG: 0,
    rvAG: 0,
    avAG: 0,
  };
  if (ae <= 0) return leer;

  const { sv: SV } = getParams(opt.jahr);

  // Minijob: AG zahlt Pauschalen (KV 13 %, RV 15 %, Pauschsteuer 2 %). Annahme: AN von der RV-Pflicht befreit.
  if (ae <= SV.minijobGrenze) {
    const kvAG = r2(ae * 0.13);
    const rvAG = r2(ae * 0.15);
    const ag = r2(ae * SV.minijobAgPauschal);
    return { ...leer, ag, kvAG, rvAG };
  }

  const kvAnSatz = SV.kvAllgemein / 2 + kvZusatz / 2;
  const pvAnBasis = pvAnBasisSatz(kinderUnter25, opt);
  const pvAgS = pvAgSatz(opt);
  const pvZuschlag = kinderUnter25 === 0 && !opt.unter23 ? SV.pvKinderlosenZuschlag : 0;
  const pvAn = pvAnBasis + pvZuschlag;
  const rvAnSatz = SV.rv / 2;
  const avAnSatz = SV.av / 2;

  const kvGes = SV.kvAllgemein + kvZusatz;
  // Gesamt-PV-Satz ohne Kinderlosenzuschlag (Zuschlag trägt allein der AN auf beAN, § 58 Abs. 1 Satz 3 SGB XI)
  const pvGesOhneZuschlag = pvAnBasis + pvAgS;

  if (ae <= SV.midijobOben) {
    // Übergangsbereich § 20 Abs. 2a SGB IV
    const G = SV.minijobGrenze;
    const O = SV.midijobOben;
    const gesamtsatz = SV.rv + SV.pv + SV.av + SV.kvAllgemein + SV.kvZusatzDurchschnitt;
    const F = Math.round((0.28 / gesamtsatz) * 10_000) / 10_000;
    const be = F * G + (O / (O - G) - (G / (O - G)) * F) * (ae - G);
    const beAN = (O / (O - G)) * (ae - G);

    const kvAN = r2(beAN * kvAnSatz);
    const pvANBasisBetrag = r2(beAN * pvAnBasis);
    const pvANZuschlagBetrag = r2(beAN * pvZuschlag);
    const pvANb = r2(pvANBasisBetrag + pvANZuschlagBetrag);
    const rvAN = r2(beAN * rvAnSatz);
    const avAN = r2(beAN * avAnSatz);
    const an = kvAN + pvANb + rvAN + avAN;

    const kvAG = r2(be * kvGes - kvAN);
    const pvAG = r2(be * pvGesOhneZuschlag - pvANBasisBetrag);
    const rvAG = r2(be * SV.rv - rvAN);
    const avAG = r2(be * SV.av - avAN);

    const anOhnePvZuschlag = kvAN + pvANBasisBetrag + rvAN + avAN;
    const gesamtOhnePvZuschlag = be * (kvGes + pvGesOhneZuschlag + SV.rv + SV.av);
    return {
      an: r2(an),
      ag: r2(gesamtOhnePvZuschlag - anOhnePvZuschlag),
      kvAN,
      pvAN: pvANb,
      rvAN,
      avAN,
      kvAG,
      pvAG,
      rvAG,
      avAG,
    };
  }

  const kvBasis = Math.min(ae, SV.bbgKv);
  const rvBasis = Math.min(ae, SV.bbgRv);
  const kvAN = r2(kvBasis * kvAnSatz);
  const pvANb = r2(kvBasis * pvAn);
  const rvAN = r2(rvBasis * rvAnSatz);
  const avAN = r2(rvBasis * avAnSatz);
  const kvAG = r2(kvBasis * kvAnSatz);
  const pvAG = r2(kvBasis * pvAgS);
  const rvAG = rvAN;
  const avAG = avAN;
  const an = kvAN + pvANb + rvAN + avAN;
  const ag = kvAG + pvAG + rvAG + avAG;
  return { an: r2(an), ag: r2(ag), kvAN, pvAN: pvANb, rvAN, avAN, kvAG, pvAG, rvAG, avAG };
}
