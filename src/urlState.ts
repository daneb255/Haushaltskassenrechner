import { PRESETS } from "./calc/haushalt";
import type { AufteilungModus, Eingaben, Haushaltstyp, Steuerklasse, UnterhaltModus } from "./calc/types";
import { getParams, type Mietstufe, type RechtsstandJahr } from "./params/rechtsstand";

export type ChartTab = "kasse" | "grenzbelastung";

export interface AppState {
  eingaben: Eingaben;
  schwelle: number;
  maxBrutto: number;
  von: number;
  bis: number;
  zeigeAbzuege: boolean;
  aufteilungModus?: AufteilungModus;
  nachMiete?: boolean;
  agModus?: boolean;
  chartTab?: ChartTab;
}

const VALID_TYPEN: Haushaltstyp[] = ["paar", "alleinerziehend", "single"];
const VALID_STKL: Steuerklasse[] = [1, 2, 3, 4, 5];
const VALID_UNTERHALT: UnterhaltModus[] = ["keiner", "uvg", "betrag"];
const VALID_AUFTEILUNG: AufteilungModus[] = ["schwelle", "partner2", "halbe"];

function num(p: URLSearchParams, key: string, fallback: number, min = 0, max = 100_000): number {
  const raw = p.get(key);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function ladeZustandAusUrl(search?: string): AppState {
  const s = search ?? (typeof window !== "undefined" ? window.location.search : "");
  const params = new URLSearchParams(s);
  const rawTyp = params.get("typ") as Haushaltstyp | null;
  const typ: Haushaltstyp = rawTyp && VALID_TYPEN.includes(rawTyp) ? rawTyp : "paar";
  const basis = PRESETS[typ];

  const rawJahr = Number(params.get("j"));
  const jahr: RechtsstandJahr = rawJahr === 2025 ? 2025 : 2026;
  const defaultKvProzent = getParams(jahr).sv.kvZusatzDurchschnitt * 100;

  const warmmiete = num(params, "wm", basis.eingaben.warmmiete, 0, 10_000);
  const heizkosten = Math.min(warmmiete, num(params, "hk", basis.eingaben.heizkosten, 0, 3_000));
  const rawMs = Math.round(num(params, "ms", basis.eingaben.mietstufe, 1, 7));
  const mietstufe = Math.min(7, Math.max(1, rawMs)) as Mietstufe;

  const rawKs = params.get("ks");
  const kirchensteuer: Eingaben["kirchensteuer"] =
    rawKs === "8" ? 0.08 : rawKs === "9" ? 0.09 : rawKs === "0" ? 0 : basis.eingaben.kirchensteuer;

  const rawStv = Number(params.get("stv"));
  const stklVater = VALID_STKL.includes(rawStv as Steuerklasse)
    ? (rawStv as Steuerklasse)
    : basis.eingaben.stklVater;
  const rawStm = Number(params.get("stm"));
  const stklMutter = VALID_STKL.includes(rawStm as Steuerklasse)
    ? (rawStm as Steuerklasse)
    : basis.eingaben.stklMutter;

  const rawSm = params.get("sm");
  const steuerModus: Eingaben["steuerModus"] =
    rawSm === "klassen" || rawSm === "splitting" ? rawSm : basis.eingaben.steuerModus;

  let kinderAlter = basis.eingaben.kinderAlter;
  if (typ === "single") {
    kinderAlter = [];
  } else if (params.has("k")) {
    const rawK = params.get("k") ?? "";
    if (rawK === "" || rawK === "none") {
      kinderAlter = [];
    } else {
      kinderAlter = rawK
        .split(",")
        .slice(0, 8)
        .map((x) => Math.round(Number(x)))
        .filter((x) => Number.isFinite(x) && x >= 0 && x <= 24);
    }
  }

  const rawKz = params.get("kz");
  const karenzzeit = rawKz === "0" ? false : rawKz === "1" ? true : basis.eingaben.karenzzeit;

  const rawAbz = params.get("abz");
  const zeigeAbzuege = rawAbz === "0" ? false : true;

  const rawUm = params.get("um") as UnterhaltModus | null;
  const unterhaltModus: UnterhaltModus =
    typ === "single"
      ? "keiner"
      : rawUm && VALID_UNTERHALT.includes(rawUm)
        ? rawUm
        : (basis.eingaben.unterhaltModus ?? "keiner");

  const rawAmode = params.get("amode") as AufteilungModus | null;
  const aufteilungModus: AufteilungModus =
    typ === "paar" && rawAmode && VALID_AUFTEILUNG.includes(rawAmode)
      ? rawAmode
      : (basis.aufteilungModus ?? "schwelle");

  const kvProzent = num(params, "kv", defaultKvProzent, 0, 6);
  const rawTab = params.get("tab");
  const chartTab: ChartTab = rawTab === "grenzbelastung" ? "grenzbelastung" : "kasse";

  return {
    eingaben: {
      jahr,
      haushaltstyp: typ,
      bruttoVater: num(params, "bv", basis.eingaben.bruttoVater, 0, 30_000),
      bruttoMutter: typ === "paar" ? num(params, "bm", basis.eingaben.bruttoMutter, 0, 30_000) : 0,
      steuerModus,
      stklVater,
      stklMutter,
      kinderAlter,
      warmmiete,
      heizkosten,
      mietstufe,
      kirchensteuer,
      kvZusatz: Math.round(kvProzent * 100) / 10_000,
      karenzzeit,
      angemesseneMiete: num(params, "am", basis.eingaben.angemesseneMiete, 0, 10_000),
      unterhaltModus,
      unterhaltBetrag: typ === "single" ? 0 : num(params, "ub", basis.eingaben.unterhaltBetrag ?? 0, 0, 5_000),
      nutzeHundertEuroRegel: params.get("h100") === "1",
      kitaKosten: typ === "single" ? 0 : num(params, "kita", basis.eingaben.kitaKosten ?? 0, 0, 3_000),
      sachsen: params.get("sn") === "1",
      unter23: params.get("u23") === "1",
    },
    schwelle: num(params, "sw", basis.schwelle, 0, 30_000),
    maxBrutto: num(params, "max", basis.maxBrutto, 2_000, 30_000),
    von: num(params, "von", basis.von, 0, 30_000),
    bis: num(params, "bis", basis.bis, 0, 30_000),
    zeigeAbzuege,
    aufteilungModus,
    nachMiete: params.get("nm") === "1",
    agModus: params.get("ag") === "1",
    chartTab,
  };
}

/**
 * Erstellt einen selbsttragenden Teilen-Link mit allen relevanten Szenario-Daten als URL-Parameter,
 * damit Empfänger stets exakt das geteilte Szenario sehen (auch unabhängig von Standardwerten).
 */
export function baueTeilenUrl(state: AppState, originAndPath?: string): string {
  const base =
    originAndPath ??
    (typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "https://daneb255.github.io/Haushaltskassenrechner/");
  const { eingaben: e, schwelle, maxBrutto, von, bis, zeigeAbzuege } = state;
  const p = new URLSearchParams();

  // Alle Kerndaten immer explizit in den Link schreiben (selbsttragend & reproduzierbar)
  p.set("j", String(e.jahr ?? 2026));
  p.set("typ", e.haushaltstyp);
  p.set("bv", String(e.bruttoVater));
  if (e.haushaltstyp === "paar") p.set("bm", String(e.bruttoMutter));
  if (e.haushaltstyp !== "single") {
    p.set("k", e.kinderAlter.length > 0 ? e.kinderAlter.join(",") : "none");
  }
  p.set("wm", String(e.warmmiete));
  p.set("hk", String(e.heizkosten));
  p.set("ms", String(e.mietstufe));
  p.set("sm", e.steuerModus);
  if (e.steuerModus === "klassen") {
    p.set("stv", String(e.stklVater));
    if (e.haushaltstyp === "paar") p.set("stm", String(e.stklMutter));
  }
  if (e.kirchensteuer > 0) p.set("ks", String(Math.round(e.kirchensteuer * 100)));
  p.set("kv", String(Math.round(e.kvZusatz * 1000) / 10));
  p.set("kz", e.karenzzeit ? "1" : "0");
  if (e.angemesseneMiete > 0) p.set("am", String(e.angemesseneMiete));

  // Optionale Sonderfelder nur wenn aktiv
  if (e.haushaltstyp !== "single" && (e.unterhaltModus ?? "keiner") !== "keiner") {
    p.set("um", e.unterhaltModus ?? "keiner");
    if (e.unterhaltModus === "betrag" && (e.unterhaltBetrag ?? 0) > 0) {
      p.set("ub", String(e.unterhaltBetrag));
    }
  }
  if (e.nutzeHundertEuroRegel) p.set("h100", "1");
  if (e.haushaltstyp !== "single" && (e.kitaKosten ?? 0) > 0) p.set("kita", String(e.kitaKosten));
  if (e.sachsen) p.set("sn", "1");
  if (e.unter23) p.set("u23", "1");

  // Diagramm- und Vergleichseinstellungen
  if (e.haushaltstyp === "paar") {
    const amode = state.aufteilungModus ?? "schwelle";
    if (amode !== "schwelle") p.set("amode", amode);
    if (amode === "schwelle") p.set("sw", String(schwelle));
  }
  p.set("max", String(maxBrutto));
  p.set("von", String(von));
  p.set("bis", String(bis));
  if (!zeigeAbzuege) p.set("abz", "0");
  if (state.nachMiete) p.set("nm", "1");
  if (state.agModus) p.set("ag", "1");
  if (state.chartTab && state.chartTab !== "kasse") p.set("tab", state.chartTab);

  return `${base}?${p.toString()}`;
}
