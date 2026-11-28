import { getParams, type RechtsstandJahr } from "../params/rechtsstand";
import type { Haushaltstyp } from "./types";

export function regelbedarfKind(alter: number, jahr: RechtsstandJahr = 2026): number {
  const { regelbedarf: REGELBEDARF } = getParams(jahr);
  if (alter < 6) return REGELBEDARF.rbs6;
  if (alter < 14) return REGELBEDARF.rbs5;
  if (alter < 18) return REGELBEDARF.rbs4;
  return REGELBEDARF.rbs3;
}

/** Regelbedarfe der Erwachsenen ohne Unterkunft */
export function regelbedarfEltern(typ: Haushaltstyp = "paar", jahr: RechtsstandJahr = 2026): number {
  const { regelbedarf: REGELBEDARF } = getParams(jahr);
  return typ === "paar" ? 2 * REGELBEDARF.paarJe : REGELBEDARF.allein;
}

/** Mehrbedarf für Alleinerziehende nach § 21 Abs. 3 SGB II */
export function mehrbedarfAlleinerziehend(kinderAlter: number[], jahr: RechtsstandJahr = 2026): number {
  const { regelbedarf: REGELBEDARF } = getParams(jahr);
  const u18 = kinderAlter.filter((a) => a >= 0 && a < 18);
  if (u18.length === 0) return 0;
  let prozent = Math.min(u18.length * 0.12, 0.6);
  if ((u18.length === 1 && u18[0] < 7) || (u18.length === 2 && u18.every((a) => a < 16))) {
    prozent = Math.max(prozent, 0.36);
  }
  return Math.round(REGELBEDARF.allein * prozent * 100) / 100;
}

/** Gesamtbedarf der Bedarfsgemeinschaft (ohne Bildung und Teilhabe) */
export function sgb2Bedarf(
  kinderAlter: number[],
  kduBetrag: number,
  typ: Haushaltstyp = "paar",
  jahr: RechtsstandJahr = 2026,
): number {
  const { sgb2Sofortzuschlag } = getParams(jahr);
  const kinder = kinderAlter.reduce((s, a) => s + regelbedarfKind(a, jahr) + sgb2Sofortzuschlag, 0);
  const mehrbedarf = typ === "alleinerziehend" ? mehrbedarfAlleinerziehend(kinderAlter, jahr) : 0;
  return Math.round((regelbedarfEltern(typ, jahr) + mehrbedarf + kinder + kduBetrag) * 100) / 100;
}

/** Absetzbeträge nach § 11b Abs. 2 und 3 SGB II für ein Erwerbseinkommen (brutto) */
export function absetzbetrag(brutto: number, hatMinderjaehrigesKind: boolean, jahr: RechtsstandJahr = 2026): number {
  if (brutto <= 0) return 0;
  const { sgb2Freibetrag: f } = getParams(jahr);
  let betrag = Math.min(brutto, f.grund);
  let unten = f.grund;
  for (const s of f.stufen) {
    if (brutto > unten) betrag += (Math.min(brutto, s.bis) - unten) * s.satz;
    unten = s.bis;
  }
  const oben = hatMinderjaehrigesKind ? f.obergrenzeMitKind : f.obergrenze;
  if (brutto > unten) betrag += (Math.min(brutto, oben) - unten) * f.stufe3Satz;
  return Math.round(betrag * 100) / 100;
}

/**
 * KdU nach § 22 Abs. 1 SGB II:
 * In der Karenzzeit wird die Bruttokaltmiete bis zum 1,5-Fachen der Angemessenheitsgrenze anerkannt,
 * außerhalb der Karenzzeit bis zur Angemessenheitsgrenze. Heizkosten werden separat berücksichtigt.
 */
export function kdu(warmmiete: number, karenzzeit: boolean, angemessenKalt: number, heizkosten = 0): number {
  const heiz = Math.min(Math.max(0, heizkosten), Math.max(0, warmmiete));
  const kalt = Math.max(0, warmmiete - heiz);
  if (angemessenKalt <= 0) return Math.max(0, warmmiete);
  const anerkanntKalt = karenzzeit ? Math.min(kalt, 1.5 * angemessenKalt) : Math.min(kalt, angemessenKalt);
  return Math.round((anerkanntKalt + heiz) * 100) / 100;
}
