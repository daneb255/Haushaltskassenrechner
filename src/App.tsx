import { useDeferredValue, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { aufteilenNachModus, berechneHaushalt, PRESETS, type SchnellPreset } from "./calc/haushalt";
import type { AufteilungModus, Eingaben, Haushaltstyp } from "./calc/types";
import Breakdown from "./components/Breakdown";
import InfoSection from "./components/InfoSection";
import Inputs from "./components/Inputs";
import MarginalChart from "./components/MarginalChart";
import ScenarioCompare, { type GespeichertesSzenario } from "./components/ScenarioCompare";
import StackedChart, { type Punkt } from "./components/StackedChart";
import { exportiereCsv, exportiereDiagrammPng, exportiereDiagrammSvg } from "./exportUtils";
import { fmt, fmtSigned } from "./format";
import { getParams, type RechtsstandJahr } from "./params/rechtsstand";
import { NEGATIV, positivSerien } from "./series";
import { baueTeilenUrl, ladeZustandAusUrl, type ChartTab } from "./urlState";

const SCHRITT = 200;
const REPO_URL = "https://github.com/daneb255/Haushaltskassenrechner";

type KlickZiel = "haushalt" | "von" | "bis";

export default function App() {
  const initial = useMemo(() => ladeZustandAusUrl(), []);
  const [e, setE] = useState<Eingaben>(initial.eingaben);
  const [schwelle, setSchwelle] = useState(initial.schwelle);
  const [maxBrutto, setMaxBrutto] = useState(initial.maxBrutto);
  const [von, setVon] = useState(initial.von);
  const [bis, setBis] = useState(initial.bis);
  const [zeigeAbzuege, setZeigeAbzuege] = useState(initial.zeigeAbzuege);
  const [aufteilungModus, setAufteilungModus] = useState<AufteilungModus>(initial.aufteilungModus ?? "schwelle");
  const [nachMiete, setNachMiete] = useState(Boolean(initial.nachMiete));
  const [agModus, setAgModus] = useState(Boolean(initial.agModus));
  const [chartTab, setChartTab] = useState<ChartTab>(initial.chartTab ?? "kasse");
  const [klickZiel, setKlickZiel] = useState<KlickZiel>("haushalt");
  const [szenarioA, setSzenarioA] = useState<GespeichertesSzenario | null>(null);
  const [kopiertHinweis, setKopiertHinweis] = useState("");
  const [geteilterLink, setGeteilterLink] = useState("");

  const chartWrapRef = useRef<HTMLDivElement>(null);
  const tabKasseRef = useRef<HTMLButtonElement>(null);
  const tabGrenzRef = useRef<HTMLButtonElement>(null);

  const schwelleId = useId();
  const maxBruttoId = useId();
  const abzuegeId = useId();
  const nachMieteId = useId();
  const agModusId = useId();
  const vonId = useId();
  const bisId = useId();
  const tabKasseId = useId();
  const tabGrenzId = useId();

  const jahr: RechtsstandJahr = e.jahr ?? 2026;
  const params = getParams(jahr);
  const effektiverAufteilungModus: AufteilungModus = e.haushaltstyp === "paar" ? aufteilungModus : "schwelle";

  const set = (p: Partial<Eingaben>) => setE((alt) => ({ ...alt, ...p }));

  const onChangeJahr = (neuesJahr: RechtsstandJahr) => {
    const altParams = getParams(e.jahr ?? 2026);
    const neuParams = getParams(neuesJahr);
    const nutztDurchschnitt = Math.abs(e.kvZusatz - altParams.sv.kvZusatzDurchschnitt) < 1e-6;
    set({
      jahr: neuesJahr,
      kvZusatz: nutztDurchschnitt ? neuParams.sv.kvZusatzDurchschnitt : e.kvZusatz,
    });
  };

  const onSelectTyp = (typ: Haushaltstyp) => {
    const preset = PRESETS[typ];
    setE({
      ...preset.eingaben,
      jahr,
      kirchensteuer: e.kirchensteuer,
      kvZusatz: e.kvZusatz,
      sachsen: e.sachsen,
      unter23: e.unter23,
    });
    setSchwelle(preset.schwelle);
    setMaxBrutto(preset.maxBrutto);
    setVon(preset.von);
    setBis(preset.bis);
    setAufteilungModus(preset.aufteilungModus ?? "schwelle");
    setKopiertHinweis("");
  };

  const onSelectSchnellPreset = (preset: SchnellPreset) => {
    setE({
      ...preset.eingaben,
      jahr,
      kvZusatz: jahr === 2025 ? getParams(2025).sv.kvZusatzDurchschnitt : preset.eingaben.kvZusatz,
    });
    setSchwelle(preset.schwelle);
    setMaxBrutto(preset.maxBrutto);
    setVon(preset.von);
    setBis(preset.bis);
    setAufteilungModus(preset.aufteilungModus ?? "schwelle");
    setKopiertHinweis(`Szenario „${preset.label}“ geladen.`);
  };

  const onReset = () => {
    const preset = PRESETS[e.haushaltstyp];
    setE(preset.eingaben);
    setSchwelle(preset.schwelle);
    setMaxBrutto(preset.maxBrutto);
    setVon(preset.von);
    setBis(preset.bis);
    setZeigeAbzuege(true);
    setAufteilungModus(preset.aufteilungModus ?? "schwelle");
    setNachMiete(false);
    setAgModus(false);
    setChartTab("kasse");
    setGeteilterLink("");
    setKopiertHinweis("Auf Standardwerte zurückgesetzt.");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const onTeilen = async () => {
    const url = baueTeilenUrl({
      eingaben: e,
      schwelle,
      maxBrutto,
      von,
      bis,
      zeigeAbzuege,
      aufteilungModus: effektiverAufteilungModus,
      nachMiete,
      agModus,
      chartTab,
    });
    setGeteilterLink(url);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", url);
    }
    try {
      await navigator.clipboard.writeText(url);
      setKopiertHinweis("Link mit allen Szenario-Daten in die Zwischenablage kopiert.");
    } catch {
      setKopiertHinweis("Link mit allen Szenario-Daten erzeugt und in der Adresszeile aktualisiert.");
    }
  };

  const zeigeUnterhalt = e.haushaltstyp !== "single" && (e.unterhaltModus ?? "keiner") !== "keiner";
  const posSerien = useMemo(() => positivSerien(e.haushaltstyp, zeigeUnterhalt), [e.haushaltstyp, zeigeUnterhalt]);
  const alleSerien = useMemo(() => [...posSerien, ...NEGATIV], [posSerien]);

  const berechneBeiX = (xWert: number) => {
    const a =
      e.haushaltstyp === "paar"
        ? aufteilenNachModus(xWert, effektiverAufteilungModus, schwelle, e.bruttoVater)
        : { vater: xWert, mutter: 0 };
    return {
      a,
      r: berechneHaushalt({ ...e, bruttoVater: a.vater, bruttoMutter: a.mutter }),
    };
  };

  const daten: Punkt[] = useMemo(() => {
    const punkte: Punkt[] = [];
    for (let x = 0; x <= maxBrutto; x += SCHRITT) {
      const a =
        e.haushaltstyp === "paar"
          ? aufteilenNachModus(x, effektiverAufteilungModus, schwelle, e.bruttoVater)
          : { vater: x, mutter: 0 };
      const r = berechneHaushalt({ ...e, bruttoVater: a.vater, bruttoMutter: a.mutter });
      const prev = punkte.at(-1);
      let grenzbelastung: number | null = null;
      let centJeEuro: number | null = null;
      let deltaSteuer = 0;
      let deltaSv = 0;
      let deltaTransfer = 0;

      if (prev) {
        const dBasis = agModus ? r.agKosten - prev.r.agKosten : a.vater + a.mutter - prev.brutto;
        const dKasse = r.haushaltskasse - prev.r.haushaltskasse;
        if (dBasis > 0) {
          grenzbelastung = Math.round((1 - dKasse / dBasis) * 1000) / 10;
          centJeEuro = Math.round((dKasse / dBasis) * 1000) / 10;
        }
        deltaSteuer = r.steuern - prev.r.steuern;
        deltaSv = agModus
          ? r.svAN + r.svAG - (prev.r.svAN + prev.r.svAG)
          : r.svAN - prev.r.svAN;
        const transfers = (res: typeof r) =>
          res.kindergeld + res.unterhalt + res.kinderzuschlag + res.wohngeld + res.grundsicherung;
        deltaTransfer = transfers(r) - transfers(prev.r);
      }

      const p: Punkt = {
        xWert: x,
        brutto: a.vater + a.mutter,
        r,
        grenzbelastung,
        centJeEuro,
        deltaSteuer,
        deltaSv,
        deltaTransfer,
      };
      for (const s of alleSerien) p[s.key] = Math.round(s.wert(r));
      punkte.push(p);
    }
    return punkte;
  }, [e, schwelle, maxBrutto, alleSerien, effektiverAufteilungModus, agModus]);
  const deferredDaten = useDeferredValue(daten);

  const uebergangX = useMemo(() => {
    for (let i = 1; i < deferredDaten.length; i++) {
      if (deferredDaten[i - 1].r.pfad === "grundsicherung" && deferredDaten[i].r.pfad === "wohngeld_kiz") {
        return deferredDaten[i].xWert;
      }
    }
    return null;
  }, [deferredDaten]);

  const onSelectX = (xWert: number) => {
    if (klickZiel === "von") {
      setVon(xWert);
      return;
    }
    if (klickZiel === "bis") {
      setBis(xWert);
      return;
    }
    if (e.haushaltstyp === "paar") {
      const a = aufteilenNachModus(xWert, effektiverAufteilungModus, schwelle, e.bruttoVater);
      set({ bruttoVater: a.vater, bruttoMutter: a.mutter });
    } else {
      set({ bruttoVater: xWert });
    }
  };

  const ihr = useMemo(() => berechneHaushalt(e), [e]);
  const rVon = useMemo(() => berechneBeiX(von).r, [e, schwelle, von, effektiverAufteilungModus]);
  const rBis = useMemo(() => berechneBeiX(bis).r, [e, schwelle, bis, effektiverAufteilungModus]);

  const dLohn = agModus ? rBis.agKosten - rVon.agKosten : bis - von;
  const dKasse = rBis.haushaltskasse - rVon.haushaltskasse;
  const quote = dLohn !== 0 ? dKasse / dLohn : 0;

  const gesamtBrutto = e.bruttoVater + (e.haushaltstyp === "paar" ? e.bruttoMutter : 0);
  const markerX =
    e.haushaltstyp === "paar" && effektiverAufteilungModus === "partner2" ? e.bruttoMutter : gesamtBrutto;
  const kurvenAufteilung =
    e.haushaltstyp === "paar"
      ? aufteilenNachModus(markerX, effektiverAufteilungModus, schwelle, e.bruttoVater)
      : { vater: gesamtBrutto, mutter: 0 };
  const aufteilungWeichtAb =
    e.haushaltstyp === "paar" &&
    (kurvenAufteilung.vater !== e.bruttoVater || kurvenAufteilung.mutter !== e.bruttoMutter);

  const haushaltLabel =
    e.haushaltstyp === "paar"
      ? "die Familie"
      : e.haushaltstyp === "alleinerziehend"
        ? "den Haushalt"
        : "Sie";

  const xAchseBeschreibung =
    e.haushaltstyp === "paar"
      ? effektiverAufteilungModus === "partner2"
        ? `Partner 1 bleibt fix bei ${fmt(e.bruttoVater)}, die X-Achse zeigt den Bruttolohn von Partner 2.`
        : effektiverAufteilungModus === "halbe"
          ? "Im Diagramm wird das Haushaltsbrutto 50 / 50 auf beide Partner aufgeteilt."
          : `Im Diagramm verdient Partner 1 bis ${fmt(schwelle)}, darüber Partner 2.`
      : "Verlauf über alle Bruttolöhne im Überblick.";

  const onTabKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft" || ev.key === "Home" || ev.key === "End") {
      ev.preventDefault();
      const next: ChartTab =
        ev.key === "Home" ? "kasse" : ev.key === "End" ? "grenzbelastung" : chartTab === "kasse" ? "grenzbelastung" : "kasse";
      setChartTab(next);
      (next === "kasse" ? tabKasseRef : tabGrenzRef).current?.focus();
    }
  };

  const exportMeta = {
    titel:
      chartTab === "kasse"
        ? `Haushaltskassenrechner ${jahr}: Haushaltskasse nach Bruttolohn`
        : `Haushaltskassenrechner ${jahr}: Transferentzugsrate (Grenzbelastung)`,
    untertitel: `${e.haushaltstyp === "paar" ? "Paar" : e.haushaltstyp === "alleinerziehend" ? "Alleinerziehend" : "Single"}${
      e.haushaltstyp !== "single" ? ` · ${e.kinderAlter.length} Kind(er)` : ""
    } · Warmmiete ${fmt(e.warmmiete)} · Mietstufe ${["I", "II", "III", "IV", "V", "VI", "VII"][e.mietstufe - 1]}${
      agModus ? " · AG-Kosten-Sicht" : ""
    }`,
    fusszeile: `Rechtsstand ${jahr} · 100 % lokal im Browser berechnet · Keine Rechts- oder Steuerberatung`,
  };

  const onExportCsv = () => {
    exportiereCsv(
      deferredDaten,
      alleSerien,
      `haushaltskassenrechner-${jahr}.csv`,
      effektiverAufteilungModus === "partner2" ? "Brutto Partner 2 (€)" : "Brutto gesamt (€)",
    );
    setKopiertHinweis("CSV-Tabelle heruntergeladen.");
  };

  const onExportSvg = () => {
    const ok = exportiereDiagrammSvg(chartWrapRef.current, exportMeta, `haushaltskasse-${jahr}-${chartTab}.svg`);
    setKopiertHinweis(ok ? "Diagramm als SVG heruntergeladen." : "Diagramm konnte nicht exportiert werden.");
  };

  const onExportPng = async () => {
    const ok = await exportiereDiagrammPng(chartWrapRef.current, exportMeta, `haushaltskasse-${jahr}-${chartTab}.png`);
    setKopiertHinweis(ok ? "Diagramm als PNG heruntergeladen." : "PNG-Export fehlgeschlagen.");
  };

  const stepHaushalt = (delta: number) => {
    const neu = Math.max(0, Math.min(maxBrutto, Math.round((markerX + delta) / SCHRITT) * SCHRITT));
    onSelectX(neu);
  };

  return (
    <div className="seite">
      <a href="#hauptinhalt" className="skip-link visually-hidden">
        Zum Rechner springen
      </a>

      <header className="kopf">
        <p className="kicker">Open-Source-Rechner · Rechtsstand {jahr} · Paare, Alleinerziehende &amp; Singles</p>
        <h1 id="hauptinhalt" tabIndex={-1}>
          Haushaltskassenrechner {jahr}: Wie viel bleibt von mehr Bruttolohn?
        </h1>
        <p className="unterzeile">
          Monatliche Haushaltskasse aus Netto, Kindergeld, Kinderzuschlag, Wohngeld, Unterhalt/UVG und Grundsicherung
          (SGB II). {xAchseBeschreibung}
        </p>
        <div className="hero-kpi">
          <span className="hero-zahl">
            <span className="akzent">
              {fmtSigned(dLohn)} {agModus ? "AG-Kosten" : "Lohn"}
            </span>{" "}
            → {fmtSigned(dKasse)} für {haushaltLabel}
          </span>
          <span className="hero-meta">
            Von jedem zusätzlichen Euro {agModus ? "Arbeitgeberkosten" : "Brutto"} bleiben im Bereich ({fmt(von)} bis{" "}
            {fmt(bis)}) <strong>{Math.round(quote * 100)} Cent</strong> (
            {dLohn !== 0 ? `${Math.round((1 - quote) * 100)} %` : "–"} Abzüge &amp; Leistungsverlust).
            {nachMiete && (
              <>
                {" "}
                Aktuell frei verfügbar nach Miete{ihr.kitaKosten > 0 ? " & Kita" : ""}:{" "}
                <strong>{fmt(ihr.verfuegbarNachWohnen)}</strong>.
              </>
            )}
          </span>
        </div>
        <noscript>
          <p className="abweichung-hinweis">
            Hinweis: Sie sehen die vorgerenderte Beispielrechnung ({jahr}). Für interaktive Anpassungen der Regler und
            das Diagramm wird JavaScript benötigt.
          </p>
        </noscript>
      </header>

      <main className="raster">
        <aside className="spalte-links" aria-label="Eingaben">
          <Inputs
            e={e}
            set={set}
            onSelectTyp={onSelectTyp}
            onSelectSchnellPreset={onSelectSchnellPreset}
            onChangeJahr={onChangeJahr}
            onTeilen={onTeilen}
            onReset={onReset}
            kopiertHinweis={kopiertHinweis}
            geteilterLink={geteilterLink}
          />
        </aside>

        <section className="spalte-rechts" aria-label="Ergebnisse und Diagramm">
          <div className="karte">
            <div className="chart-kopf">
              <div
                role="tablist"
                aria-label="Diagrammansicht"
                className="chart-tabs"
                onKeyDown={onTabKeyDown}
              >
                <button
                  ref={tabKasseRef}
                  type="button"
                  role="tab"
                  id={tabKasseId}
                  aria-selected={chartTab === "kasse"}
                  tabIndex={chartTab === "kasse" ? 0 : -1}
                  onClick={() => setChartTab("kasse")}
                >
                  Haushaltskasse (Balken)
                </button>
                <button
                  ref={tabGrenzRef}
                  type="button"
                  role="tab"
                  id={tabGrenzId}
                  aria-selected={chartTab === "grenzbelastung"}
                  tabIndex={chartTab === "grenzbelastung" ? 0 : -1}
                  onClick={() => setChartTab("grenzbelastung")}
                >
                  Transferentzugsrate (%)
                </button>
              </div>
              <div className="export-gruppe no-print" role="group" aria-label="Diagramm und Tabelle exportieren">
                <button type="button" className="mini-knopf" onClick={onExportPng}>
                  PNG
                </button>
                <button type="button" className="mini-knopf" onClick={onExportSvg}>
                  SVG
                </button>
                <button type="button" className="mini-knopf" onClick={onExportCsv}>
                  CSV
                </button>
              </div>
            </div>

            <div ref={chartWrapRef}>
              <div
                role="tabpanel"
                aria-labelledby={tabKasseId}
                hidden={chartTab !== "kasse"}
                tabIndex={chartTab === "kasse" ? 0 : undefined}
              >
                <div className="tabpanel-innen">
                  <div className="legende">
                    {(zeigeAbzuege ? alleSerien : posSerien).map((s) => (
                      <span key={s.key} className="legende-eintrag">
                        <span className={`punkt${s.muster ? " punkt-muster" : ""}`} style={{ background: s.farbe }} />
                        {s.label}
                      </span>
                    ))}
                  </div>
                  <StackedChart
                    daten={deferredDaten}
                    haushaltstyp={e.haushaltstyp}
                    aufteilungModus={effektiverAufteilungModus}
                    schwelle={schwelle}
                    markerX={markerX}
                    vonX={von}
                    bisX={bis}
                    zeigeAbzuege={zeigeAbzuege}
                    zeigeUnterhalt={zeigeUnterhalt}
                    nachMiete={nachMiete}
                    agModus={agModus}
                    minijobGrenze={params.sv.minijobGrenze}
                    uebergangX={uebergangX}
                    onSelectX={onSelectX}
                  />
                </div>
              </div>

              <div
                role="tabpanel"
                aria-labelledby={tabGrenzId}
                hidden={chartTab !== "grenzbelastung"}
                tabIndex={chartTab === "grenzbelastung" ? 0 : undefined}
              >
                <div className="tabpanel-innen">
                  <p className="hinweis chart-erklaerung">
                    Effektive Grenzbelastung je +{SCHRITT} € {agModus ? "Arbeitgeberkosten" : "Bruttolohn"} (Steuern,
                    Sozialabgaben und wegfallende Transfers). Werte über 100 % zeigen echte Einbußen trotz höherem Lohn.
                  </p>
                  <MarginalChart
                    daten={deferredDaten}
                    aufteilungModus={effektiverAufteilungModus}
                    markerX={markerX}
                    vonX={von}
                    bisX={bis}
                    agModus={agModus}
                    uebergangX={uebergangX}
                    onSelectX={onSelectX}
                  />
                </div>
              </div>
            </div>

            <div className="chart-interaktion no-print">
              <div className="option-feld">
                <span>Klick im Diagramm setzt:</span>
                <div className="segment segment-kompakt" role="group" aria-label="Klick-Ziel im Diagramm">
                  <button type="button" aria-pressed={klickZiel === "haushalt"} onClick={() => setKlickZiel("haushalt")}>
                    Ihr Haushalt
                  </button>
                  <button type="button" aria-pressed={klickZiel === "von"} onClick={() => setKlickZiel("von")}>
                    Vergleich: von
                  </button>
                  <button type="button" aria-pressed={klickZiel === "bis"} onClick={() => setKlickZiel("bis")}>
                    Vergleich: bis
                  </button>
                </div>
              </div>
              <div className="schritt-knopf-gruppe" role="group" aria-label="Bruttolohn schrittweise anpassen">
                <button type="button" className="mini-knopf" onClick={() => stepHaushalt(-SCHRITT)}>
                  −{SCHRITT} €
                </button>
                <button type="button" className="mini-knopf" onClick={() => stepHaushalt(SCHRITT)}>
                  +{SCHRITT} €
                </button>
              </div>
            </div>

            <div className="diagramm-optionen no-print">
              {e.haushaltstyp === "paar" && (
                <div className="option-feld">
                  <span>Aufteilung:</span>
                  <div className="segment segment-kompakt" role="group" aria-label="Partner-Aufteilung im Diagramm">
                    <button
                      type="button"
                      aria-pressed={aufteilungModus === "schwelle"}
                      onClick={() => setAufteilungModus("schwelle")}
                    >
                      Schwelle
                    </button>
                    <button
                      type="button"
                      aria-pressed={aufteilungModus === "partner2"}
                      onClick={() => setAufteilungModus("partner2")}
                    >
                      Partner 2 variiert
                    </button>
                    <button
                      type="button"
                      aria-pressed={aufteilungModus === "halbe"}
                      onClick={() => setAufteilungModus("halbe")}
                    >
                      50 / 50
                    </button>
                  </div>
                </div>
              )}
              {e.haushaltstyp === "paar" && aufteilungModus === "schwelle" && (
                <div className="option-feld">
                  <label htmlFor={schwelleId}>Partner 1 bis</label>
                  <span className="eingabe-euro">
                    <input
                      id={schwelleId}
                      type="number"
                      inputMode="numeric"
                      step={50}
                      min={0}
                      value={schwelle}
                      onChange={(ev) => setSchwelle(Math.max(0, Number(ev.target.value) || 0))}
                    />
                    <span aria-hidden="true">€</span>
                  </span>
                </div>
              )}
              <div className="option-feld">
                <label htmlFor={maxBruttoId}>Achse bis</label>
                <span className="eingabe-euro">
                  <input
                    id={maxBruttoId}
                    type="number"
                    inputMode="numeric"
                    step={1000}
                    min={2000}
                    max={30000}
                    value={maxBrutto}
                    onChange={(ev) =>
                      setMaxBrutto(Math.min(30_000, Math.max(2_000, Number(ev.target.value) || 2_000)))
                    }
                  />
                  <span aria-hidden="true">€</span>
                </span>
              </div>
              {chartTab === "kasse" && (
                <div className="check">
                  <input
                    id={abzuegeId}
                    type="checkbox"
                    checked={zeigeAbzuege}
                    onChange={(ev) => setZeigeAbzuege(ev.target.checked)}
                  />
                  <label htmlFor={abzuegeId}>Abzüge zeigen</label>
                </div>
              )}
              <div className="check">
                <input
                  id={nachMieteId}
                  type="checkbox"
                  checked={nachMiete}
                  onChange={(ev) => setNachMiete(ev.target.checked)}
                />
                <label htmlFor={nachMieteId}>Nach Miete (&amp; Kita)</label>
              </div>
              <div className="check">
                <input
                  id={agModusId}
                  type="checkbox"
                  checked={agModus}
                  onChange={(ev) => setAgModus(ev.target.checked)}
                />
                <label htmlFor={agModusId}>Arbeitgeberkosten</label>
              </div>
            </div>

            {markerX > maxBrutto && (
              <div className="abweichung-hinweis">
                <span>
                  Ihr eingegebener Wert ({fmt(markerX)}) liegt rechts außerhalb der aktuellen X-Achse ({fmt(maxBrutto)}).
                </span>
                <button
                  type="button"
                  className="knopf"
                  onClick={() => setMaxBrutto(Math.min(30_000, Math.ceil(markerX / 1_000) * 1_000))}
                >
                  Achse auf {fmt(Math.min(30_000, Math.ceil(markerX / 1_000) * 1_000))} erweitern
                </button>
              </div>
            )}
            {aufteilungWeichtAb && (
              <div className="abweichung-hinweis">
                <span>
                  Hinweis: Der Balken bei {fmt(markerX)} zeigt die Diagramm-Aufteilung ({fmt(kurvenAufteilung.vater)} /{" "}
                  {fmt(kurvenAufteilung.mutter)}), während „Ihr Haushalt pro Monat“ unten exakt Ihre Eingaben (
                  {fmt(e.bruttoVater)} / {fmt(e.bruttoMutter)}) berechnet.
                </span>
                {effektiverAufteilungModus === "schwelle" && e.bruttoMutter > 0 && (
                  <button type="button" className="knopf" onClick={() => setSchwelle(e.bruttoVater)}>
                    Schwelle auf {fmt(e.bruttoVater)} setzen
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="karte vergleich">
            <h2>
              Vergleich zweier {effektiverAufteilungModus === "partner2" ? "Partner-2-Bruttolöhne" : "Bruttolöhne"}
            </h2>
            <div className="vergleich-felder">
              <div className="option-feld">
                <label htmlFor={vonId}>von</label>
                <span className="eingabe-euro">
                  <input
                    id={vonId}
                    type="number"
                    inputMode="numeric"
                    step={50}
                    min={0}
                    value={von}
                    onChange={(ev) => setVon(Math.max(0, Number(ev.target.value) || 0))}
                  />
                  <span aria-hidden="true">€</span>
                </span>
              </div>
              <div className="option-feld">
                <label htmlFor={bisId}>bis</label>
                <span className="eingabe-euro">
                  <input
                    id={bisId}
                    type="number"
                    inputMode="numeric"
                    step={50}
                    min={0}
                    value={bis}
                    onChange={(ev) => setBis(Math.max(0, Number(ev.target.value) || 0))}
                  />
                  <span aria-hidden="true">€</span>
                </span>
              </div>
            </div>
            <div className="vergleich-zahlen">
              <div>
                <span className="label">{agModus ? "Arbeitgeberkosten" : "Lohn"}</span>
                <span className="gross">{fmtSigned(dLohn)}</span>
              </div>
              <div>
                <span className="label">Haushaltskasse</span>
                <span className="gross akzent">{fmtSigned(dKasse)}</span>
              </div>
              <div>
                <span className="label">Abzüge und Leistungsverlust</span>
                <span className="gross">{dLohn !== 0 ? `${Math.round((1 - quote) * 100)} %` : "–"}</span>
              </div>
            </div>
            <p className="hinweis">
              {fmt(von)}: {fmt(rVon.haushaltskasse)}
              {nachMiete ? ` (nach Miete: ${fmt(rVon.verfuegbarNachWohnen)})` : ""} · {fmt(bis)}:{" "}
              {fmt(rBis.haushaltskasse)}
              {nachMiete ? ` (nach Miete: ${fmt(rBis.verfuegbarNachWohnen)})` : ""}
              {agModus ? ` · AG-Kosten: ${fmt(rVon.agKosten)} → ${fmt(rBis.agKosten)}` : ""}
            </p>
          </div>

          <div className="karte">
            <Breakdown r={ihr} nachMiete={nachMiete} />
          </div>

          <ScenarioCompare
            aktuell={e}
            aktuellErgebnis={ihr}
            szenarioA={szenarioA}
            onMerkenAlsA={(s) => setSzenarioA(s)}
            onLadenA={(eing) => {
              setE({ ...eing, kinderAlter: [...eing.kinderAlter] });
              setKopiertHinweis("Szenario A wiederhergestellt.");
            }}
            onTauschen={() => {
              if (!szenarioA) return;
              const altA = szenarioA.eingaben;
              setSzenarioA({ name: "Vorheriges Szenario B", eingaben: { ...e, kinderAlter: [...e.kinderAlter] } });
              setE({ ...altA, kinderAlter: [...altA.kinderAlter] });
            }}
            onLoeschenA={() => setSzenarioA(null)}
          />

          <details className="karte">
            <summary>Tabelle zum Diagramm ({daten.length} Stufen)</summary>
            <div className="tabelle-aktionen no-print">
              <button type="button" className="mini-knopf" onClick={onExportCsv}>
                Als CSV exportieren
              </button>
            </div>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="tabelle-caption"
              className="tabelle-scroll"
            >
              <table className="daten">
                <caption id="tabelle-caption" className="visually-hidden">
                  Monatliche Haushaltskasse, Leistungen, Abzüge und Transferentzugsrate nach Bruttolohn
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{effektiverAufteilungModus === "partner2" ? "Brutto P2" : "Brutto"}</th>
                    {alleSerien.map((s) => (
                      <th key={s.key} scope="col">
                        {s.label}
                      </th>
                    ))}
                    <th scope="col">Haushaltskasse</th>
                    {nachMiete && <th scope="col">Nach Miete</th>}
                    <th scope="col">Entzugsrate</th>
                  </tr>
                </thead>
                <tbody>
                  {deferredDaten.map((p) => (
                    <tr key={p.xWert}>
                      <th scope="row">{fmt(p.xWert)}</th>
                      {alleSerien.map((s) => (
                        <td key={s.key} className="zahl">
                          {fmt(p[s.key] as number)}
                        </td>
                      ))}
                      <td className="zahl">{fmt(p.r.haushaltskasse)}</td>
                      {nachMiete && <td className="zahl">{fmt(p.r.verfuegbarNachWohnen)}</td>}
                      <td className="zahl">
                        {p.grenzbelastung !== null ? `${Math.round(p.grenzbelastung)} %` : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      </main>

      <InfoSection jahr={jahr} />

      <footer className="fuss">
        <h2>Annahmen &amp; Rechtsstand {jahr}</h2>
        <ul>
          <li>
            Gesetzlich krankenversicherte Arbeitnehmer (optional Sachsen-PV-Sonderregelung und Alter unter 23 Jahren),
            Einkommen aus Arbeit sowie optional Kindesunterhalt bzw. Unterhaltsvorschuss (§ 2 UVG).
          </li>
          <li>
            Grundsicherung (SGB II) mit Regelbedarfen {jahr} (563 € Alleinstehende / 2 × 506 € Paare),
            Kinder-Sofortzuschlag 25 €, Freibeträgen nach § 11b SGB II und Alleinerziehenden-Mehrbedarf nach § 21 Abs. 3
            SGB II. Ohne Bildung und Teilhabe.
          </li>
          <li>
            Kinderzuschlag (§ 6a BKGG) bis {params.kiz.hoechstbetrag} € je Kind (Mindesteinkommen 900 € Paare / 600 €
            Alleinerziehende, 45-%-Anrechnung von Kindesunterhalt/UVG, optionale 100-€-Regel), Wohngeld nach WoGG
            (Anlagen 1–3, inkl. § 17 Nr. 3 Freibetrag für Alleinerziehende und § 14 Abs. 1 Satz 3 Nr. 2 bei Minijobs).
          </li>
          <li>
            Lohnsteuerabzug nach § 39b EStG {jahr} (2026 geprüft gegen den BMF-Lohnsteuerrechner); Jahressteuer nach
            § 32a, § 24b, § 10 (inkl. 80 % Kinderbetreuungskosten bis 4.800 €/Jahr je Kind &lt; 14) und § 31 EStG.
            Arbeitgeberanteil ohne Umlagen U1/U2 und Unfallversicherung.
          </li>
          <li>
            Sozialversicherung {jahr}: Minijob bis {params.sv.minijobGrenze} € (Mindestlohn{" "}
            {params.sv.mindestlohn.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €, AN von RV-Pflicht befreit),
            Übergangsbereich bis 2.000 € nach § 20 SGB IV, BBG KV/PV{" "}
            {params.sv.bbgKv.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €, BBG RV/AV{" "}
            {params.sv.bbgRv.toLocaleString("de-DE")} €, Ø KV-Zusatzbeitrag{" "}
            {(params.sv.kvZusatzDurchschnitt * 100).toFixed(1).replace(".", ",")} %.
          </li>
        </ul>
        <p>
          <strong>Datenschutz &amp; Open Source:</strong> Alle Berechnungen laufen lokal im Browser — keine Cookies,
          kein Tracking, keine Datenübertragung. Quellcode unter{" "}
          <a href={`${REPO_URL}/blob/main/LICENSE`} rel="noopener noreferrer" target="_blank">
            MIT-Lizenz
          </a>{" "}
          auf{" "}
          <a href={REPO_URL} rel="noopener noreferrer" target="_blank">
            GitHub
          </a>{" "}
          ·{" "}
          <a href={`${REPO_URL}/issues`} rel="noopener noreferrer" target="_blank">
            Rechenfehler oder Idee melden
          </a>
          .
        </p>
        <p>
          Quellen: EStG, SolZG, SGB II, SGB IV, SGB V, SGB VI, SGB XI, BKGG, WoGG mit Anlagen, UVG, RBSFV {jahr},
          SV-Rechengrößenverordnung {jahr}, DA-KiZ (BA). Keine Rechts- oder Steuerberatung.
        </p>
      </footer>
    </div>
  );
}
