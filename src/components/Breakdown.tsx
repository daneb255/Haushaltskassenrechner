import type { HaushaltErgebnis } from "../calc/types";
import { fmt2 } from "../format";

const PFAD: Record<HaushaltErgebnis["pfad"], string> = {
  keine: "Keine einkommensabhängige Sozialleistung (Wohngeld, Kinderzuschlag oder Grundsicherung).",
  grundsicherung: "Grundsicherung (SGB II) stockt auf. Wohngeld und Kinderzuschlag reichen allein nicht aus.",
  wohngeld_kiz: "Wohngeld und/oder Kinderzuschlag decken den Bedarf und haben Vorrang vor der Grundsicherung.",
};

export default function Breakdown({ r, nachMiete }: { r: HaushaltErgebnis; nachMiete?: boolean }) {
  const istPaar = r.haushaltstyp === "paar";
  const d = r.details;
  const zeilen: [string, number, string?][] = [
    ...(istPaar
      ? ([
          ["Brutto Partner 1", r.vater.brutto],
          ["Brutto Partner 2", r.mutter.brutto],
        ] as [string, number, string?][])
      : ([["Bruttolohn", r.vater.brutto]] as [string, number, string?][])),
    ["Einkommen-/Lohnsteuer", -(r.vater.lohnsteuer + r.mutter.lohnsteuer)],
    ["Solidaritätszuschlag", -(r.vater.soli + r.mutter.soli)],
    ["Kirchensteuer", -(r.vater.kirchensteuer + r.mutter.kirchensteuer)],
    ["Sozialabgaben AN", -r.svAN],
    [istPaar ? "Netto beider Partner" : "Netto", r.vater.netto + r.mutter.netto, "zwischensumme"],
    ["Kindergeld", r.kindergeld],
    ["Kindesunterhalt / UVG", r.unterhalt],
    ["Kinderzuschlag", r.kinderzuschlag],
    ["Wohngeld", r.wohngeld],
    ["Grundsicherung (SGB II)", r.grundsicherung],
    ["Haushaltskasse", r.haushaltskasse, "summe"],
  ];

  const zeigeNachWohnen = nachMiete || r.kitaKosten > 0;

  return (
    <div className="aufschluesselung">
      <table>
        <caption>Ihr Haushalt pro Monat (Rechtsstand {r.jahr})</caption>
        <tbody>
          {zeilen
            .filter(([, v, k]) => k || Math.abs(v) >= 0.005)
            .map(([l, v, k]) => (
              <tr key={l} className={k}>
                <th scope="row">{l}</th>
                <td className="zahl">{fmt2(v)}</td>
              </tr>
            ))}
          {zeigeNachWohnen && (
            <>
              <tr>
                <th scope="row">abzgl. Warmmiete</th>
                <td className="zahl">{fmt2(-r.warmmiete)}</td>
              </tr>
              {r.kitaKosten > 0 && (
                <tr>
                  <th scope="row">abzgl. Kita- / Betreuungskosten</th>
                  <td className="zahl">{fmt2(-r.kitaKosten)}</td>
                </tr>
              )}
              <tr className="zwischensumme">
                <th scope="row">Frei verfügbar (nach Miete{r.kitaKosten > 0 ? " & Kita" : ""})</th>
                <td className="zahl">{fmt2(r.verfuegbarNachWohnen)}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>

      <p className="hinweis">{PFAD[r.pfad]}</p>
      {r.kinderfreibetragVorteil > 0 && (
        <p className="hinweis">
          Günstigerprüfung (§ 31 EStG): Der Kinderfreibetrag spart zusätzlich {fmt2(r.kinderfreibetragVorteil)}/Monat
          Einkommensteuer (bereits bei der Steuer abgezogen).
        </p>
      )}
      {d.kitaSteuerErsparnisMonat > 0 && (
        <p className="hinweis">
          Kinderbetreuungskosten (§ 10 Abs. 1 Nr. 5 EStG): {fmt2(d.kitaSteuerAbzugJahr)}/Jahr abziehbar →{" "}
          <strong>{fmt2(d.kitaSteuerErsparnisMonat)}/Monat</strong> Steuerersparnis (bereits im Netto enthalten).
        </p>
      )}
      {r.kitaKosten > 0 && r.pfad !== "keine" && (
        <p className="hinweis">
          Hinweis: Bei Bezug von Grundsicherung, Wohngeld oder Kinderzuschlag werden Kita-Gebühren in vielen Kommunen
          erlassen (§ 90 SGB VIII).
        </p>
      )}
      {r.kizHundertEuroRegelMoeglich && (
        <p className="hinweis">
          {r.kizHundertEuroRegelGenutzt ? (
            <>
              <strong>100-€-Regel aktiv (§ 6a Abs. 1 Nr. 3 BKGG):</strong> Kinderzuschlag + Wohngeld (
              {fmt2(r.kizWohngeldAlternative)}) werden statt Grundsicherung bezogen.
            </>
          ) : (
            <>
              Hinweis zur 100-€-Regel (§ 6a Abs. 1 Nr. 3 BKGG): Kinderzuschlag + Wohngeld (
              {fmt2(r.kizWohngeldAlternative)}) liegen weniger als 100 € unter dem SGB-II-Bedarf (Grundsicherung{" "}
              {fmt2(r.grundsicherung)}) und können links per Schalter gewählt werden.
            </>
          )}
        </p>
      )}
      <p className="hinweis">
        Arbeitgeberkosten gesamt: <strong>{fmt2(r.agKosten)}</strong> (davon {fmt2(r.svAG)} SV-Arbeitgeberanteil).
        SGB-II-Bedarf: {fmt2(r.sgb2Bedarf)}
        {r.mehrbedarfAlleinerziehend > 0
          ? ` (inkl. ${fmt2(r.mehrbedarfAlleinerziehend)} Mehrbedarf für Alleinerziehende nach § 21 Abs. 3 SGB II).`
          : "."}
      </p>

      <details className="details-rechenweg">
        <summary>Rechenweg &amp; Sozialabgaben im Detail</summary>
        <div className="detail-raster">
          <div>
            <h3>Sozialabgaben nach Zweig</h3>
            <table className="detail-tabelle">
              <thead>
                <tr>
                  <th scope="col">Zweig</th>
                  <th scope="col" className="zahl">AN</th>
                  <th scope="col" className="zahl">AG</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Krankenversicherung (KV)</th>
                  <td className="zahl">{fmt2(r.vater.kvAN + r.mutter.kvAN)}</td>
                  <td className="zahl">{fmt2(r.vater.kvAG + r.mutter.kvAG)}</td>
                </tr>
                <tr>
                  <th scope="row">Pflegeversicherung (PV)</th>
                  <td className="zahl">{fmt2(r.vater.pvAN + r.mutter.pvAN)}</td>
                  <td className="zahl">{fmt2(r.vater.pvAG + r.mutter.pvAG)}</td>
                </tr>
                <tr>
                  <th scope="row">Rentenversicherung (RV)</th>
                  <td className="zahl">{fmt2(r.vater.rvAN + r.mutter.rvAN)}</td>
                  <td className="zahl">{fmt2(r.vater.rvAG + r.mutter.rvAG)}</td>
                </tr>
                <tr>
                  <th scope="row">Arbeitslosenvers. (AV)</th>
                  <td className="zahl">{fmt2(r.vater.avAN + r.mutter.avAN)}</td>
                  <td className="zahl">{fmt2(r.vater.avAG + r.mutter.avAG)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h3>Herleitung der Sozialleistungen</h3>
            <ul className="detail-liste">
              <li>
                <strong>SGB-II-Bedarf ({fmt2(r.sgb2Bedarf)}):</strong> Regelbedarf Erwachsene{" "}
                {fmt2(d.regelbedarfErwachsene)}
                {d.regelbedarfKinder > 0
                  ? ` + Kinder ${fmt2(d.regelbedarfKinder)} + Sofortzuschlag ${fmt2(d.sofortzuschlagKinder)}`
                  : ""}
                {r.mehrbedarfAlleinerziehend > 0 ? ` + Mehrbedarf ${fmt2(r.mehrbedarfAlleinerziehend)}` : ""} + anerkannte
                KdU {fmt2(d.kduAnerkannt)}.
              </li>
              <li>
                <strong>Erwerbseinkommen SGB II:</strong> Absetzbeträge (§ 11b SGB II) {fmt2(d.sgb2Absetzbetrag)} →
                bereinigtes Einkommen {fmt2(r.sgb2Einkommen)}.
              </li>
              {d.kizHoechstbetrag > 0 && (
                <li>
                  <strong>Kinderzuschlag (§ 6a BKGG):</strong> Höchstbetrag {fmt2(d.kizHoechstbetrag)}, Elternbedarf{" "}
                  {fmt2(d.kizElternbedarf)}, Minderung Eltern {fmt2(d.kizMinderungEltern)}
                  {d.kizMinderungKinder > 0 ? `, Minderung Kindereinkommen ${fmt2(d.kizMinderungKinder)}` : ""}.
                </li>
              )}
              <li>
                <strong>Wohngeld (WoGG):</strong> berücksichtigte Miete {fmt2(d.wohngeldMieteBeruecksichtigt)} (Höchstbetrag
                inkl. Klima {fmt2(d.wohngeldHoechstbetragInklKlima)} + Heizkostenentlastung{" "}
                {fmt2(d.wohngeldHeizkostenEntlastung)}), Gesamteinkommen Y {fmt2(d.wohngeldGesamteinkommen)}.
              </li>
            </ul>
          </div>
        </div>
      </details>
    </div>
  );
}
