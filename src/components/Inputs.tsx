import { useId, useState } from "react";
import { SCHNELL_PRESETS, type SchnellPreset } from "../calc/haushalt";
import type { Eingaben, Haushaltstyp, Steuerklasse, UnterhaltModus } from "../calc/types";
import { fmt } from "../format";
import { findeOrtMietstufe, ORTE_MIETSTUFEN } from "../params/mietstufen";
import { getParams, type Mietstufe, type RechtsstandJahr } from "../params/rechtsstand";

interface Props {
  e: Eingaben;
  set: (p: Partial<Eingaben>) => void;
  onSelectTyp: (typ: Haushaltstyp) => void;
  onSelectSchnellPreset: (preset: SchnellPreset) => void;
  onChangeJahr: (jahr: RechtsstandJahr) => void;
  onTeilen: () => void;
  onReset: () => void;
  kopiertHinweis: string;
  geteilterLink: string;
}

const WOCHEN_JE_MONAT = 13 / 3;
const STUNDEN_CHIPS = [15, 20, 30, 40];

function Geld({
  label,
  wert,
  max,
  schritt = 50,
  onChange,
  hinweis,
}: {
  label: string;
  wert: number;
  max: number;
  schritt?: number;
  onChange: (v: number) => void;
  hinweis?: string;
}) {
  const numId = useId();
  const rangeId = useId();
  const hintId = useId();
  return (
    <div className="feld">
      <div className="feld-kopf">
        <label htmlFor={numId}>{label}</label>
        <span className="eingabe-euro">
          <input
            id={numId}
            type="number"
            inputMode="numeric"
            min={0}
            step={schritt}
            value={wert}
            aria-describedby={hinweis ? hintId : undefined}
            onChange={(ev) => onChange(Math.max(0, Number(ev.target.value) || 0))}
          />
          <span aria-hidden="true">€</span>
        </span>
      </div>
      <input
        id={rangeId}
        type="range"
        min={0}
        max={max}
        step={schritt}
        value={Math.min(wert, max)}
        aria-label={`${label} (Schieberegler)`}
        onChange={(ev) => onChange(Number(ev.target.value))}
      />
      {hinweis && (
        <span id={hintId} className="hinweis">
          {hinweis}
        </span>
      )}
    </div>
  );
}

function StundenRechner({
  label,
  brutto,
  mindestlohn,
  onChangeBrutto,
}: {
  label: string;
  brutto: number;
  mindestlohn: number;
  onChangeBrutto: (v: number) => void;
}) {
  const [stunden, setStunden] = useState(() => (brutto === 0 ? 0 : 40));
  const [lohn, setLohn] = useState(() =>
    brutto > 0 ? Math.round((brutto / (40 * WOCHEN_JE_MONAT)) * 100) / 100 : mindestlohn,
  );
  const stdId = useId();
  const lohnId = useId();

  const aktualisiere = (neuerLohn: number, neueStunden: number) => {
    setLohn(neuerLohn);
    setStunden(neueStunden);
    onChangeBrutto(Math.round(neuerLohn * neueStunden * WOCHEN_JE_MONAT));
  };

  return (
    <div className="stunden-block">
      <div className="stunden-titel">
        <span>{label}</span>
        <strong>= {fmt(brutto)} / Monat</strong>
      </div>
      <div className="stunden-zeile">
        <div className="feld">
          <label htmlFor={lohnId}>Stundenlohn</label>
          <span className="eingabe-euro">
            <input
              id={lohnId}
              type="number"
              inputMode="decimal"
              min={0}
              max={200}
              step={0.5}
              value={lohn}
              onChange={(ev) => aktualisiere(Math.max(0, Number(ev.target.value) || 0), stunden)}
            />
            <span aria-hidden="true">€/h</span>
          </span>
        </div>
        <div className="feld">
          <label htmlFor={stdId}>Wochenstunden</label>
          <span className="eingabe-euro">
            <input
              id={stdId}
              type="number"
              inputMode="decimal"
              min={0}
              max={60}
              step={1}
              value={stunden}
              onChange={(ev) => aktualisiere(lohn, Math.min(60, Math.max(0, Number(ev.target.value) || 0)))}
            />
            <span aria-hidden="true">h</span>
          </span>
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={45}
        step={1}
        value={Math.min(stunden, 45)}
        aria-label={`${label} Wochenstunden (Schieberegler)`}
        onChange={(ev) => aktualisiere(lohn, Number(ev.target.value))}
      />
      <div className="chips">
        {STUNDEN_CHIPS.map((h) => (
          <button
            key={h}
            type="button"
            className="chip"
            aria-pressed={stunden === h}
            onClick={() => aktualisiere(lohn > 0 ? lohn : mindestlohn, h)}
          >
            {h} h
          </button>
        ))}
        <button
          type="button"
          className="chip"
          onClick={() => aktualisiere(mindestlohn, stunden > 0 ? stunden : 40)}
        >
          Mindestlohn ({mindestlohn.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €)
        </button>
      </div>
    </div>
  );
}

const TYPEN: { wert: Haushaltstyp; label: string }[] = [
  { wert: "paar", label: "Paar" },
  { wert: "alleinerziehend", label: "Alleinerziehend" },
  { wert: "single", label: "Single" },
];

const KLASSEN_PAAR: { wert: string; label: string; v: Steuerklasse; m: Steuerklasse }[] = [
  { wert: "3/5", label: "III / V", v: 3, m: 5 },
  { wert: "4/4", label: "IV / IV", v: 4, m: 4 },
  { wert: "5/3", label: "V / III", v: 5, m: 3 },
];

const UNTERHALT_MODI: { wert: UnterhaltModus; label: string }[] = [
  { wert: "keiner", label: "Keiner" },
  { wert: "uvg", label: "UVG (auto)" },
  { wert: "betrag", label: "Betrag" },
];

export default function Inputs({
  e,
  set,
  onSelectTyp,
  onSelectSchnellPreset,
  onChangeJahr,
  onTeilen,
  onReset,
  kopiertHinweis,
  geteilterLink,
}: Props) {
  const [lohnModus, setLohnModus] = useState<"monat" | "stunden">("monat");
  const [ortSuche, setOrtSuche] = useState("");
  const [ortHinweis, setOrtHinweis] = useState("");

  const ortInputId = useId();
  const ortListId = useId();
  const mietstufeId = useId();
  const mietstufeHintId = useId();
  const karenzId = useId();
  const hundertId = useId();
  const kistId = useId();
  const kvId = useId();
  const kvHintId = useId();
  const sachsenId = useId();
  const unter23Id = useId();
  const teilenUrlId = useId();

  const jahr = e.jahr ?? 2026;
  const params = getParams(jahr);
  const klasse = `${e.stklVater}/${e.stklMutter}`;
  const setzeKind = (i: number, alter: number) => {
    const k = [...e.kinderAlter];
    k[i] = alter;
    set({ kinderAlter: k });
  };

  const onOrtEingabe = (wert: string) => {
    setOrtSuche(wert);
    const treffer = findeOrtMietstufe(wert);
    if (treffer) {
      set({ mietstufe: treffer.stufe });
      const roem = ["I", "II", "III", "IV", "V", "VI", "VII"][treffer.stufe - 1];
      setOrtHinweis(`${treffer.ort} (${treffer.land}) → Mietstufe ${roem} übernommen.`);
    } else if (wert.trim() === "") {
      setOrtHinweis("");
    } else {
      setOrtHinweis("Ort nicht in der Schnellliste — Mietstufe unten manuell wählen.");
    }
  };

  const unterhaltModus: UnterhaltModus = e.unterhaltModus ?? "keiner";
  const hatKinder = e.haushaltstyp !== "single" && e.kinderAlter.length > 0;

  return (
    <form className="eingaben" onSubmit={(ev) => ev.preventDefault()} aria-label="Haushaltsdaten eingeben">
      <fieldset>
        <legend>Rechtsstand &amp; Haushaltstyp</legend>
        <div className="feld-kopf">
          <span>Rechtsstand</span>
          <div className="segment segment-kompakt" role="group" aria-label="Rechtsstand-Jahr wählen">
            {([2026, 2025] as RechtsstandJahr[]).map((j) => (
              <button
                key={j}
                type="button"
                aria-pressed={jahr === j}
                onClick={() => onChangeJahr(j)}
              >
                {j}
              </button>
            ))}
          </div>
        </div>
        <div className="segment" role="group" aria-label="Haushaltstyp wählen">
          {TYPEN.map((t) => (
            <button
              key={t.wert}
              type="button"
              aria-pressed={e.haushaltstyp === t.wert}
              onClick={() => onSelectTyp(t.wert)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="hinweis">
          {e.haushaltstyp === "paar"
            ? "Verheiratetes Paar mit Ehegattensplitting oder Steuerklassen."
            : e.haushaltstyp === "alleinerziehend"
              ? "Inkl. Entlastungsbetrag (§ 24b EStG), SGB-II-Mehrbedarf und Wohngeld-Freibetrag."
              : "Alleinstehende Person ohne Kinder (Grundtabelle / Steuerklasse I)."}
        </span>
        <details className="presets-details">
          <summary>Beispiel-Szenarien ({SCHNELL_PRESETS.length})</summary>
          <div className="preset-liste">
            {SCHNELL_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="preset-knopf"
                onClick={() => onSelectSchnellPreset(p)}
              >
                <strong>{p.label}</strong>
                <span>{p.kurzbeschreibung}</span>
              </button>
            ))}
          </div>
        </details>
      </fieldset>

      <fieldset>
        <legend>Bruttolohn pro Monat</legend>
        <div className="segment segment-kompakt" role="group" aria-label="Eingabeart für Bruttolohn">
          <button
            type="button"
            aria-pressed={lohnModus === "monat"}
            onClick={() => setLohnModus("monat")}
          >
            Monatsbrutto
          </button>
          <button
            type="button"
            aria-pressed={lohnModus === "stunden"}
            onClick={() => setLohnModus("stunden")}
          >
            Stundenlohn × h
          </button>
        </div>

        {lohnModus === "monat" ? (
          e.haushaltstyp === "paar" ? (
            <>
              <Geld label="Partner 1" wert={e.bruttoVater} max={12_000} onChange={(v) => set({ bruttoVater: v })} />
              <Geld label="Partner 2" wert={e.bruttoMutter} max={12_000} onChange={(v) => set({ bruttoMutter: v })} />
            </>
          ) : (
            <Geld label="Bruttolohn" wert={e.bruttoVater} max={10_000} onChange={(v) => set({ bruttoVater: v })} />
          )
        ) : e.haushaltstyp === "paar" ? (
          <>
            <StundenRechner
              label="Partner 1"
              brutto={e.bruttoVater}
              mindestlohn={params.sv.mindestlohn}
              onChangeBrutto={(v) => set({ bruttoVater: v })}
            />
            <StundenRechner
              label="Partner 2"
              brutto={e.bruttoMutter}
              mindestlohn={params.sv.mindestlohn}
              onChangeBrutto={(v) => set({ bruttoMutter: v })}
            />
          </>
        ) : (
          <StundenRechner
            label="Bruttolohn"
            brutto={e.bruttoVater}
            mindestlohn={params.sv.mindestlohn}
            onChangeBrutto={(v) => set({ bruttoVater: v })}
          />
        )}
      </fieldset>

      {e.haushaltstyp !== "single" && (
        <fieldset>
          <legend>Kinder, Unterhalt &amp; Betreuung</legend>
          <div className="kinder">
            {e.kinderAlter.map((a, i) => {
              const kindId = `kind-alter-${i}`;
              return (
                <div key={i} className="kind">
                  <label htmlFor={kindId}>Kind {i + 1}</label>
                  <select
                    id={kindId}
                    value={a}
                    onChange={(ev) => setzeKind(i, Number(ev.target.value))}
                  >
                    {Array.from({ length: 25 }, (_, j) => (
                      <option key={j} value={j}>
                        {j} J.
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="mini"
                    onClick={() => set({ kinderAlter: e.kinderAlter.filter((_, j) => j !== i) })}
                    aria-label={`Kind ${i + 1} entfernen`}
                  >
                    ×
                  </button>
                </div>
              );
            })}
            {e.kinderAlter.length < 8 && (
              <button
                type="button"
                className="knopf"
                onClick={() => set({ kinderAlter: [...e.kinderAlter, 3] })}
              >
                + Kind
              </button>
            )}
          </div>
          {e.haushaltstyp === "alleinerziehend" && e.kinderAlter.length === 0 && (
            <span className="hinweis">
              Ohne Kind im Haushalt entfallen Alleinerziehenden-Entlastung, Kindergeld und Kinderzuschlag.
            </span>
          )}

          {hatKinder && (
            <>
              <div className="feld">
                <span className="feld-titel">Kindesunterhalt / UVG</span>
                <div className="segment segment-kompakt" role="group" aria-label="Kindesunterhalt oder Unterhaltsvorschuss">
                  {UNTERHALT_MODI.map((m) => (
                    <button
                      key={m.wert}
                      type="button"
                      aria-pressed={unterhaltModus === m.wert}
                      onClick={() => set({ unterhaltModus: m.wert })}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {unterhaltModus === "uvg" && (
                  <span className="hinweis">
                    UVG {jahr}: 227 € (0–5 J.), 299 € (6–11 J.), 394 € (12–17 J. ab 600 € Brutto). Mindert KiZ um 45 % und zählt bei Wohngeld/SGB II.
                  </span>
                )}
                {unterhaltModus === "betrag" && (
                  <Geld
                    label="Kindesunterhalt gesamt"
                    wert={e.unterhaltBetrag ?? 0}
                    max={2_000}
                    schritt={25}
                    onChange={(v) => set({ unterhaltBetrag: v })}
                    hinweis="Wird zu 45 % auf Kinderzuschlag und voll bei SGB II / Wohngeld berücksichtigt."
                  />
                )}
              </div>

              <Geld
                label="Kita- / Betreuungskosten"
                wert={e.kitaKosten ?? 0}
                max={1_200}
                schritt={25}
                onChange={(v) => set({ kitaKosten: v })}
                hinweis="In der Jahressteuer zu 80 % (max. 4.800 €/Jahr je Kind unter 14) absetzbar (§ 10 Abs. 1 Nr. 5 EStG)."
              />
            </>
          )}
        </fieldset>
      )}

      <fieldset>
        <legend>Wohnen &amp; Sozialleistungen</legend>
        <Geld
          label="Warmmiete"
          wert={e.warmmiete}
          max={4_000}
          schritt={10}
          onChange={(v) => set({ warmmiete: v, heizkosten: Math.min(e.heizkosten, v) })}
        />
        <Geld
          label="davon Heizkosten"
          wert={e.heizkosten}
          max={Math.min(600, Math.max(e.warmmiete, 100))}
          schritt={10}
          onChange={(v) => set({ heizkosten: Math.min(v, e.warmmiete) })}
          hinweis="Für das Wohngeld zählt die Bruttokaltmiete."
        />

        <div className="feld">
          <label htmlFor={ortInputId}>Ort suchen (Mietstufe automatisch)</label>
          <input
            id={ortInputId}
            type="search"
            list={ortListId}
            value={ortSuche}
            placeholder="z. B. München, Leipzig, Köln …"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(ev) => onOrtEingabe(ev.target.value)}
          />
          <datalist id={ortListId}>
            {ORTE_MIETSTUFEN.map((o) => (
              <option key={`${o.ort}-${o.land}`} value={o.ort}>
                {o.ort} ({o.land}) – Mietstufe {["I", "II", "III", "IV", "V", "VI", "VII"][o.stufe - 1]}
              </option>
            ))}
          </datalist>
          {ortHinweis && <span className="hinweis">{ortHinweis}</span>}
        </div>

        <div className="feld">
          <div className="feld-kopf">
            <label htmlFor={mietstufeId}>Mietstufe Wohngeld</label>
            <select
              id={mietstufeId}
              value={e.mietstufe}
              aria-describedby={mietstufeHintId}
              onChange={(ev) => {
                set({ mietstufe: Number(ev.target.value) as Mietstufe });
                setOrtHinweis("");
              }}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                <option key={s} value={s}>
                  {["I", "II", "III", "IV", "V", "VI", "VII"][s - 1]}
                </option>
              ))}
            </select>
          </div>
          <span id={mietstufeHintId} className="hinweis">
            Z. B. München VII, Frankfurt/Hamburg VI, Berlin/Köln V, Leipzig/Dresden III.
          </span>
        </div>

        <div className="check">
          <input
            id={karenzId}
            type="checkbox"
            checked={e.karenzzeit}
            onChange={(ev) => set({ karenzzeit: ev.target.checked })}
          />
          <label htmlFor={karenzId}>Grundsicherung: Karenzzeit (1. Jahr)</label>
        </div>

        {hatKinder && (
          <div className="check">
            <input
              id={hundertId}
              type="checkbox"
              checked={Boolean(e.nutzeHundertEuroRegel)}
              onChange={(ev) => set({ nutzeHundertEuroRegel: ev.target.checked })}
            />
            <label htmlFor={hundertId}>100-€-Regel nutzen (KiZ + Wohngeld statt SGB II)</label>
          </div>
        )}

        <Geld
          label="Angemessene Kaltmiete SGB II"
          wert={e.angemesseneMiete}
          max={4_000}
          schritt={10}
          onChange={(v) => set({ angemesseneMiete: v })}
          hinweis={
            e.karenzzeit
              ? "Bruttokaltmiete (0 = keine Deckelung). In der Karenzzeit gilt max. das 1,5-Fache; Heizkosten zählen separat."
              : "Bruttokaltmiete (0 = keine Deckelung). Heizkosten werden separat berücksichtigt."
          }
        />
      </fieldset>

      <fieldset>
        <legend>Steuer und Krankenkasse</legend>
        {e.haushaltstyp === "paar" ? (
          <>
            <div className="segment" role="group" aria-label="Steuerberechnung für Paare">
              <button
                type="button"
                aria-pressed={e.steuerModus === "splitting"}
                onClick={() => set({ steuerModus: "splitting" })}
              >
                Jahressteuer (Splitting)
              </button>
              {KLASSEN_PAAR.map((k) => (
                <button
                  key={k.wert}
                  type="button"
                  aria-pressed={e.steuerModus === "klassen" && klasse === k.wert}
                  onClick={() => set({ steuerModus: "klassen", stklVater: k.v, stklMutter: k.m })}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <span className="hinweis">
              Splitting zeigt die Jahressteuer inkl. Günstigerprüfung (§ 31 EStG). Steuerklassen zeigen den monatlichen Lohnsteuerabzug.
            </span>
          </>
        ) : e.haushaltstyp === "alleinerziehend" ? (
          <>
            <div className="segment" role="group" aria-label="Steuerberechnung für Alleinerziehende">
              <button
                type="button"
                aria-pressed={e.steuerModus === "splitting"}
                onClick={() => set({ steuerModus: "splitting" })}
              >
                Jahressteuer (§ 24b)
              </button>
              <button
                type="button"
                aria-pressed={e.steuerModus === "klassen" && e.stklVater !== 1}
                onClick={() => set({ steuerModus: "klassen", stklVater: 2 })}
              >
                Steuerklasse II
              </button>
              <button
                type="button"
                aria-pressed={e.steuerModus === "klassen" && e.stklVater === 1}
                onClick={() => set({ steuerModus: "klassen", stklVater: 1 })}
              >
                Steuerklasse I
              </button>
            </div>
            <span className="hinweis">
              Jahressteuer berücksichtigt Entlastungsbetrag (4.260 € + 240 € je weiteres Kind) und Günstigerprüfung.
            </span>
          </>
        ) : (
          <>
            <div className="segment" role="group" aria-label="Steuerberechnung für Singles">
              <button
                type="button"
                aria-pressed={e.steuerModus === "splitting"}
                onClick={() => set({ steuerModus: "splitting" })}
              >
                Jahressteuer
              </button>
              <button
                type="button"
                aria-pressed={e.steuerModus === "klassen"}
                onClick={() => set({ steuerModus: "klassen", stklVater: 1 })}
              >
                Steuerklasse I
              </button>
            </div>
            <span className="hinweis">
              Jahressteuer nutzt die tatsächlichen Vorsorgeaufwendungen; Steuerklasse I den monatlichen Lohnsteuerabzug.
            </span>
          </>
        )}

        <div className="feld">
          <div className="feld-kopf">
            <label htmlFor={kistId}>Kirchensteuer</label>
            <select
              id={kistId}
              value={e.kirchensteuer}
              onChange={(ev) => set({ kirchensteuer: Number(ev.target.value) as Eingaben["kirchensteuer"] })}
            >
              <option value={0}>keine</option>
              <option value={0.08}>8 % (BY, BW)</option>
              <option value={0.09}>9 %</option>
            </select>
          </div>
        </div>

        <div className="feld">
          <div className="feld-kopf">
            <label htmlFor={kvId}>KV-Zusatzbeitrag</label>
            <span className="eingabe-euro">
              <input
                id={kvId}
                type="number"
                inputMode="decimal"
                min={0}
                max={6}
                step={0.1}
                value={Math.round(e.kvZusatz * 1000) / 10}
                aria-describedby={kvHintId}
                onChange={(ev) => set({ kvZusatz: Math.max(0, Number(ev.target.value) || 0) / 100 })}
              />
              <span aria-hidden="true">%</span>
            </span>
          </div>
          <span id={kvHintId} className="hinweis">
            Durchschnittlicher Zusatzbeitrag {jahr} (BMG): {(params.sv.kvZusatzDurchschnitt * 100).toFixed(1).replace(".", ",")} %
          </span>
        </div>

        <div className="check">
          <input
            id={sachsenId}
            type="checkbox"
            checked={Boolean(e.sachsen)}
            onChange={(ev) => set({ sachsen: ev.target.checked })}
          />
          <label htmlFor={sachsenId}>Arbeitsort Sachsen (PV: AN +0,5 %, AG −0,5 %)</label>
        </div>

        {!hatKinder && (
          <div className="check">
            <input
              id={unter23Id}
              type="checkbox"
              checked={Boolean(e.unter23)}
              onChange={(ev) => set({ unter23: ev.target.checked })}
            />
            <label htmlFor={unter23Id}>Unter 23 Jahre (kein PV-Kinderlosenzuschlag)</label>
          </div>
        )}
      </fieldset>

      <div className="aktionen no-print">
        <button type="button" className="knopf knopf-primaer" onClick={onTeilen}>
          Szenario teilen (Link)
        </button>
        <button type="button" className="knopf" onClick={onReset}>
          Zurücksetzen
        </button>
        <button type="button" className="knopf" onClick={() => window.print()}>
          Drucken / PDF
        </button>
      </div>
      <p className="hinweis status-zeile" role="status" aria-live="polite">
        {kopiertHinweis}
      </p>
      {geteilterLink && (
        <div className="feld teilen-box no-print">
          <label htmlFor={teilenUrlId}>Teilen-Link (enthält alle aktuellen Szenario-Daten)</label>
          <input
            id={teilenUrlId}
            type="url"
            readOnly
            value={geteilterLink}
            onFocus={(ev) => ev.currentTarget.select()}
          />
        </div>
      )}
    </form>
  );
}
