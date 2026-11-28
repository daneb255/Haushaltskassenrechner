import type { HaushaltErgebnis, Haushaltstyp } from "./calc/types";

export interface Serie {
  key: string;
  label: string;
  farbe: string;
  wert: (r: HaushaltErgebnis) => number;
  /** schraffiert (AG-Anteil) */
  muster?: boolean;
}

/** Positive Bestandteile der Haushaltskasse, in Stapelreihenfolge von unten */
export function positivSerien(typ: Haushaltstyp, zeigeUnterhalt = false): Serie[] {
  const unterhaltSerie: Serie[] = zeigeUnterhalt
    ? [{ key: "unterhalt", label: "Unterhalt / UVG", farbe: "var(--s-unterhalt)", wert: (r) => r.unterhalt }]
    : [];

  if (typ === "single") {
    return [
      { key: "nettoVater", label: "Netto", farbe: "var(--s-vater)", wert: (r) => r.vater.netto },
      { key: "wohngeld", label: "Wohngeld", farbe: "var(--s-wohngeld)", wert: (r) => r.wohngeld },
      { key: "grundsicherung", label: "Grundsicherung", farbe: "var(--s-grundsicherung)", wert: (r) => r.grundsicherung },
    ];
  }
  if (typ === "alleinerziehend") {
    return [
      { key: "nettoVater", label: "Netto", farbe: "var(--s-vater)", wert: (r) => r.vater.netto },
      { key: "kindergeld", label: "Kindergeld", farbe: "var(--s-kindergeld)", wert: (r) => r.kindergeld },
      ...unterhaltSerie,
      { key: "wohngeld", label: "Wohngeld", farbe: "var(--s-wohngeld)", wert: (r) => r.wohngeld },
      { key: "kinderzuschlag", label: "Kinderzuschlag", farbe: "var(--s-kiz)", wert: (r) => r.kinderzuschlag },
      { key: "grundsicherung", label: "Grundsicherung", farbe: "var(--s-grundsicherung)", wert: (r) => r.grundsicherung },
    ];
  }
  return [
    { key: "nettoVater", label: "Netto Partner 1", farbe: "var(--s-vater)", wert: (r) => r.vater.netto },
    { key: "nettoMutter", label: "Netto Partner 2", farbe: "var(--s-mutter)", wert: (r) => r.mutter.netto },
    { key: "kindergeld", label: "Kindergeld", farbe: "var(--s-kindergeld)", wert: (r) => r.kindergeld },
    ...unterhaltSerie,
    { key: "wohngeld", label: "Wohngeld", farbe: "var(--s-wohngeld)", wert: (r) => r.wohngeld },
    { key: "kinderzuschlag", label: "Kinderzuschlag", farbe: "var(--s-kiz)", wert: (r) => r.kinderzuschlag },
    { key: "grundsicherung", label: "Grundsicherung", farbe: "var(--s-grundsicherung)", wert: (r) => r.grundsicherung },
  ];
}

/** Abzüge, als negative Werte gestapelt */
export const NEGATIV: Serie[] = [
  { key: "lohnsteuer", label: "Steuern (ESt/Soli/KiSt)", farbe: "var(--s-steuer)", wert: (r) => -r.steuern },
  { key: "svAN", label: "Sozialabgaben AN", farbe: "var(--s-svan)", wert: (r) => -r.svAN },
  { key: "svAG", label: "Sozialabgaben AG", farbe: "var(--s-svag)", wert: (r) => -r.svAG, muster: true },
];
