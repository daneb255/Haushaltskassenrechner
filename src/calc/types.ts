import type { Mietstufe, RechtsstandJahr } from "../params/rechtsstand";

export type Haushaltstyp = "paar" | "alleinerziehend" | "single";
export type Steuerklasse = 1 | 2 | 3 | 4 | 5;
export type UnterhaltModus = "keiner" | "uvg" | "betrag";
export type AufteilungModus = "schwelle" | "partner2" | "halbe";

export interface Eingaben {
  /** Rechtsstand (2025 oder 2026) */
  jahr?: RechtsstandJahr;
  haushaltstyp: Haushaltstyp;
  /** Bruttolohn Partner 1 (bzw. alleiniger Verdienst bei Alleinerziehend / Single) */
  bruttoVater: number;
  /** Bruttolohn Partner 2 (nur bei haushaltstyp === "paar") */
  bruttoMutter: number;
  /** "splitting": Jahressteuer (Splitting bei Paar, Grundtabelle bei Single/Alleinerziehend inkl. Günstigerprüfung). "klassen": monatlicher Lohnsteuerabzug. */
  steuerModus: "splitting" | "klassen";
  stklVater: Steuerklasse;
  stklMutter: Steuerklasse;
  kinderAlter: number[];
  warmmiete: number;
  heizkosten: number;
  mietstufe: Mietstufe;
  kirchensteuer: 0 | 0.08 | 0.09;
  kvZusatz: number;
  /** SGB II: Karenzzeit, Miete bis zum 1,5-Fachen der Angemessenheitsgrenze anerkannt */
  karenzzeit: boolean;
  /** SGB II: abstrakt angemessene Bruttokaltmiete (0 = unbekannt / keine Deckelung) */
  angemesseneMiete: number;
  /** Kindesunterhalt / Unterhaltsvorschuss (v. a. für Alleinerziehende) */
  unterhaltModus?: UnterhaltModus;
  /** Monatlicher Kindesunterhalt gesamt (bei unterhaltModus === "betrag") */
  unterhaltBetrag?: number;
  /** 100-€-Regel (§ 6a Abs. 1 Nr. 3 Satz 2 BKGG) aktiv nutzen statt Grundsicherung */
  nutzeHundertEuroRegel?: boolean;
  /** Monatliche Kinderbetreuungs-/Kita-Kosten (ab 2025: 80 %, max. 4.800 €/Jahr je Kind < 14 steuerlich absetzbar) */
  kitaKosten?: number;
  /** Arbeitsort Sachsen (PV: AN +0,5 %-Punkte, AG -0,5 %-Punkte nach § 58 Abs. 3 SGB XI) */
  sachsen?: boolean;
  /** Unter 23 Jahre (kein PV-Kinderlosenzuschlag bei 0 Kindern nach § 55 Abs. 3 SGB XI) */
  unter23?: boolean;
}

export interface PersonErgebnis {
  brutto: number;
  lohnsteuer: number;
  soli: number;
  kirchensteuer: number;
  svAN: number;
  svAG: number;
  kvAN: number;
  pvAN: number;
  rvAN: number;
  avAN: number;
  kvAG: number;
  pvAG: number;
  rvAG: number;
  avAG: number;
  netto: number;
}

export type Pfad = "keine" | "grundsicherung" | "wohngeld_kiz";

export interface RechenDetails {
  jahr: RechtsstandJahr;
  kduAnerkannt: number;
  regelbedarfErwachsene: number;
  regelbedarfKinder: number;
  sofortzuschlagKinder: number;
  sgb2Absetzbetrag: number;
  kizHoechstbetrag: number;
  kizElternbedarf: number;
  kizMinderungEltern: number;
  kizMinderungKinder: number;
  wohngeldMieteBeruecksichtigt: number;
  wohngeldHoechstbetragInklKlima: number;
  wohngeldHeizkostenEntlastung: number;
  wohngeldGesamteinkommen: number;
  kitaSteuerAbzugJahr: number;
  kitaSteuerErsparnisMonat: number;
}

export interface HaushaltErgebnis {
  jahr: RechtsstandJahr;
  haushaltstyp: Haushaltstyp;
  vater: PersonErgebnis;
  mutter: PersonErgebnis;
  kindergeld: number;
  unterhalt: number;
  kinderzuschlag: number;
  wohngeld: number;
  grundsicherung: number;
  haushaltskasse: number;
  /** Frei verfügbar nach Warmmiete und ggf. Kita-Kosten */
  verfuegbarNachWohnen: number;
  warmmiete: number;
  kitaKosten: number;
  /** Arbeitgeberkosten gesamt (Brutto + SV AG) */
  agKosten: number;
  steuern: number;
  svAN: number;
  svAG: number;
  pfad: Pfad;
  sgb2Bedarf: number;
  sgb2Einkommen: number;
  mehrbedarfAlleinerziehend: number;
  /** Monatliche Steuerersparnis aus Günstigerprüfung (§ 31 EStG), bereits in steuern/netto berücksichtigt */
  kinderfreibetragVorteil: number;
  /** Hinweis auf § 6a Abs. 1 Nr. 3 Satz 2 BKGG (erweiterter Zugang bei bis zu 100 € Lücke) */
  kizHundertEuroRegelMoeglich: boolean;
  /** Ob die 100-€-Regel tatsächlich angewendet wurde */
  kizHundertEuroRegelGenutzt: boolean;
  /** Summe aus potentiellem Kinderzuschlag + Wohngeld für den 100-€-Regel-Hinweis */
  kizWohngeldAlternative: number;
  details: RechenDetails;
}
