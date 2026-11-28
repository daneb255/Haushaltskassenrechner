import { berechneHaushalt } from "../calc/haushalt";
import type { Eingaben, HaushaltErgebnis } from "../calc/types";
import { fmt, fmt2, fmtSigned } from "../format";

export interface GespeichertesSzenario {
  name: string;
  eingaben: Eingaben;
}

interface Props {
  aktuell: Eingaben;
  aktuellErgebnis: HaushaltErgebnis;
  szenarioA: GespeichertesSzenario | null;
  onMerkenAlsA: (s: GespeichertesSzenario) => void;
  onLadenA: (e: Eingaben) => void;
  onTauschen: () => void;
  onLoeschenA: () => void;
}

function beschreibeKurz(e: Eingaben): string {
  const teile: string[] = [];
  teile.push(e.haushaltstyp === "paar" ? "Paar" : e.haushaltstyp === "alleinerziehend" ? "Alleinerz." : "Single");
  teile.push(
    e.haushaltstyp === "paar" ? `${fmt(e.bruttoVater)} + ${fmt(e.bruttoMutter)}` : fmt(e.bruttoVater),
  );
  if (e.haushaltstyp !== "single" && e.kinderAlter.length > 0) {
    teile.push(`${e.kinderAlter.length} ${e.kinderAlter.length === 1 ? "Kind" : "Kinder"}`);
  }
  teile.push(`Stufe ${["I", "II", "III", "IV", "V", "VI", "VII"][e.mietstufe - 1]}`);
  teile.push(String(e.jahr ?? 2026));
  return teile.join(" · ");
}

export default function ScenarioCompare({
  aktuell,
  aktuellErgebnis,
  szenarioA,
  onMerkenAlsA,
  onLadenA,
  onTauschen,
  onLoeschenA,
}: Props) {
  const ergA = szenarioA ? berechneHaushalt(szenarioA.eingaben) : null;
  const ergB = aktuellErgebnis;

  const vergleicheVariante = (name: string, varianteA: Eingaben) => {
    onMerkenAlsA({ name, eingaben: varianteA });
  };

  const zeilen: { label: string; a: number; b: number; fett?: boolean }[] = ergA
    ? [
        { label: "Bruttolohn gesamt", a: ergA.vater.brutto + ergA.mutter.brutto, b: ergB.vater.brutto + ergB.mutter.brutto },
        { label: "Arbeitgeberkosten", a: ergA.agKosten, b: ergB.agKosten },
        { label: "Steuern (ESt/Soli/KiSt)", a: -ergA.steuern, b: -ergB.steuern },
        { label: "Sozialabgaben AN", a: -ergA.svAN, b: -ergB.svAN },
        { label: "Netto", a: ergA.vater.netto + ergA.mutter.netto, b: ergB.vater.netto + ergB.mutter.netto },
        {
          label: "Transfers (KiG, UVG, KiZ, WoG, SGB II)",
          a: ergA.kindergeld + ergA.unterhalt + ergA.kinderzuschlag + ergA.wohngeld + ergA.grundsicherung,
          b: ergB.kindergeld + ergB.unterhalt + ergB.kinderzuschlag + ergB.wohngeld + ergB.grundsicherung,
        },
        { label: "Haushaltskasse", a: ergA.haushaltskasse, b: ergB.haushaltskasse, fett: true },
        { label: "Frei verfügbar (nach Miete & Kita)", a: ergA.verfuegbarNachWohnen, b: ergB.verfuegbarNachWohnen, fett: true },
      ]
    : [];

  return (
    <div className="karte szenario-vergleich">
      <div className="vergleich-kopf">
        <h2>Szenario-Vergleich (A vs. B)</h2>
        <div className="aktionen no-print">
          <button
            type="button"
            className="knopf"
            onClick={() => onMerkenAlsA({ name: "Gespeichertes Szenario A", eingaben: { ...aktuell, kinderAlter: [...aktuell.kinderAlter] } })}
          >
            Aktuelles als A merken
          </button>
          {szenarioA && (
            <>
              <button type="button" className="knopf" onClick={onTauschen}>
                A ↔ B tauschen
              </button>
              <button type="button" className="knopf" onClick={() => onLadenA(szenarioA.eingaben)}>
                A wiederherstellen
              </button>
              <button type="button" className="knopf" onClick={onLoeschenA}>
                Schließen
              </button>
            </>
          )}
        </div>
      </div>

      <div className="chips no-print" role="group" aria-label="Schnellvergleiche">
        <span className="hinweis">Schnellvergleich mit aktuellem Szenario:</span>
        <button
          type="button"
          className="chip"
          onClick={() =>
            vergleicheVariante(
              (aktuell.jahr ?? 2026) === 2026 ? "Rechtsstand 2025" : "Rechtsstand 2026",
              {
                ...aktuell,
                jahr: (aktuell.jahr ?? 2026) === 2026 ? 2025 : 2026,
                kvZusatz: (aktuell.jahr ?? 2026) === 2026 ? 0.025 : 0.029,
              },
            )
          }
        >
          vs. Rechtsstand {(aktuell.jahr ?? 2026) === 2026 ? "2025" : "2026"}
        </button>
        <button
          type="button"
          className="chip"
          onClick={() =>
            vergleicheVariante("Teilzeit (50 % Brutto)", {
              ...aktuell,
              bruttoVater: Math.round(aktuell.bruttoVater / 2),
              bruttoMutter: Math.round(aktuell.bruttoMutter / 2),
            })
          }
        >
          vs. 50 % Teilzeit
        </button>
        {aktuell.haushaltstyp === "paar" && (
          <button
            type="button"
            className="chip"
            onClick={() =>
              vergleicheVariante("Steuerklasse IV/IV", {
                ...aktuell,
                steuerModus: "klassen",
                stklVater: 4,
                stklMutter: 4,
              })
            }
          >
            vs. Steuerklasse IV/IV
          </button>
        )}
        <button
          type="button"
          className="chip"
          onClick={() =>
            vergleicheVariante(
              aktuell.mietstufe >= 5 ? "Mietstufe III (Umland)" : "Mietstufe VI (Großstadt)",
              {
                ...aktuell,
                mietstufe: aktuell.mietstufe >= 5 ? 3 : 6,
                warmmiete: aktuell.mietstufe >= 5 ? Math.round(aktuell.warmmiete * 0.75) : Math.round(aktuell.warmmiete * 1.3),
              },
            )
          }
        >
          vs. {aktuell.mietstufe >= 5 ? "Umland (Stufe III)" : "Großstadt (Stufe VI)"}
        </button>
      </div>

      {szenarioA && ergA ? (
        <div className="tabelle-scroll">
          <table className="daten ab-tabelle">
            <caption>
              Vergleich zwischen {szenarioA.name} ({beschreibeKurz(szenarioA.eingaben)}) und aktuellem Szenario B (
              {beschreibeKurz(aktuell)})
            </caption>
            <thead>
              <tr>
                <th scope="col">Position</th>
                <th scope="col">A: {szenarioA.name}</th>
                <th scope="col">B: Aktuell</th>
                <th scope="col">Differenz (B − A)</th>
              </tr>
            </thead>
            <tbody>
              {zeilen.map((z) => {
                const diff = z.b - z.a;
                return (
                  <tr key={z.label} className={z.fett ? "summe" : undefined}>
                    <th scope="row">{z.label}</th>
                    <td className="zahl">{fmt2(z.a)}</td>
                    <td className="zahl">{fmt2(z.b)}</td>
                    <td className={`zahl${z.fett && Math.abs(diff) >= 0.5 ? " akzent" : ""}`}>{fmtSigned(diff)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="hinweis">
          Klicken Sie auf „Aktuelles als A merken“ oder wählen Sie einen Schnellvergleich, um zwei Lebenslagen direkt
          nebeneinander auszuwerten.
        </p>
      )}
    </div>
  );
}
