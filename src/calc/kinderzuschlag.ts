import { getParams, type RechtsstandJahr } from "../params/rechtsstand";
import { regelbedarfEltern } from "./grundsicherung";
import type { Haushaltstyp } from "./types";

/** Anteil der Eltern an den Wohnkosten nach § 6a Abs. 5 BKGG (15. Existenzminimumbericht, BT-Drs. 20/13550) */
export function wohnkostenanteilEltern(
  anzahlKinder: number,
  typ: Haushaltstyp = "paar",
  jahr: RechtsstandJahr = 2026,
): number {
  if (anzahlKinder <= 0) return 1;
  const { kiz: KIZ } = getParams(jahr);
  const eltern = typ === "paar" ? KIZ.wohnkostenPaar : KIZ.wohnkostenAllein;
  return eltern / (eltern + anzahlKinder * KIZ.wohnkostenKind);
}

export interface KizDetailErgebnis {
  betrag: number;
  hoechstbetrag: number;
  elternbedarf: number;
  minderungEltern: number;
  minderungKinder: number;
}

/**
 * Detaillierte Kinderzuschlag-Berechnung nach § 6a Abs. 2-6 BKGG.
 * kindereinkommenJeKind: eigenes Einkommen je Kind (z. B. Unterhalt/UVG, ohne Kindergeld),
 * mindert den KiZ des jeweiligen Kindes um 45 % (§ 6a Abs. 6 Satz 2 BKGG).
 */
export function kinderzuschlagDetail(
  anzahlKinder: number,
  bruttoEltern: number,
  elternEinkommen: number,
  kduBetrag: number,
  typ: Haushaltstyp = "paar",
  mehrbedarf = 0,
  kindereinkommenJeKind: number[] = [],
  jahr: RechtsstandJahr = 2026,
): KizDetailErgebnis {
  const leer: KizDetailErgebnis = {
    betrag: 0,
    hoechstbetrag: 0,
    elternbedarf: 0,
    minderungEltern: 0,
    minderungKinder: 0,
  };
  if (anzahlKinder === 0 || typ === "single") return leer;
  const { kiz: KIZ } = getParams(jahr);
  const mindest = typ === "paar" ? KIZ.mindesteinkommenPaar : KIZ.mindesteinkommenAllein;
  const hoechstbetrag = anzahlKinder * KIZ.hoechstbetrag;
  const elternbedarf =
    Math.round((regelbedarfEltern(typ, jahr) + mehrbedarf + wohnkostenanteilEltern(anzahlKinder, typ, jahr) * kduBetrag) * 100) /
    100;

  if (bruttoEltern < mindest) {
    return { ...leer, hoechstbetrag, elternbedarf };
  }

  let nachKindern = 0;
  for (let i = 0; i < anzahlKinder; i++) {
    const eKind = Math.max(0, kindereinkommenJeKind[i] ?? 0);
    nachKindern += Math.max(0, KIZ.hoechstbetrag - KIZ.minderung * eKind);
  }
  const minderungKinder = Math.round((hoechstbetrag - nachKindern) * 100) / 100;

  const ueber = Math.max(0, elternEinkommen - elternbedarf);
  const minderungEltern = Math.round(KIZ.minderung * ueber * 100) / 100;
  const betrag = Math.max(0, Math.round((nachKindern - KIZ.minderung * ueber) * 100) / 100);

  return {
    betrag,
    hoechstbetrag,
    elternbedarf,
    minderungEltern,
    minderungKinder,
  };
}

/**
 * Gesamtkinderzuschlag nach § 6a Abs. 2-6 BKGG.
 * elternEinkommen: Erwerbseinkommen der Eltern nach §§ 11-11b SGB II (bereinigt).
 * mehrbedarf: ggf. Mehrbedarf für Alleinerziehende (§ 21 Abs. 3 SGB II), zählt zum Elternbedarf.
 */
export function kinderzuschlag(
  anzahlKinder: number,
  bruttoEltern: number,
  elternEinkommen: number,
  kduBetrag: number,
  typ: Haushaltstyp = "paar",
  mehrbedarf = 0,
  kindereinkommenJeKind: number[] = [],
  jahr: RechtsstandJahr = 2026,
): number {
  return kinderzuschlagDetail(
    anzahlKinder,
    bruttoEltern,
    elternEinkommen,
    kduBetrag,
    typ,
    mehrbedarf,
    kindereinkommenJeKind,
    jahr,
  ).betrag;
}
