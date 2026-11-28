import { getParams, type RechtsstandJahr } from "../params/rechtsstand";

export default function InfoSection({ jahr = 2026 }: { jahr?: RechtsstandJahr }) {
  const p = getParams(jahr);
  return (
    <section className="erklaerung" aria-labelledby="erklaerung-titel">
      <div className="karte">
        <h2 id="erklaerung-titel">Wie funktioniert der Haushaltskassenrechner {jahr}?</h2>
        <p>
          Der Haushaltskassenrechner zeigt für <strong>verheiratete Paare</strong>,{" "}
          <strong>Alleinerziehende</strong> und <strong>Singles</strong> nach deutschem Rechtsstand 2025 und 2026, wie
          viel von zusätzlichem Bruttolohn oder mehr Arbeitsstunden tatsächlich im Portemonnaie ankommt. Neben
          Einkommensteuer, Solidaritätszuschlag, Kirchensteuer und Sozialabgaben (inkl. Minijob, Midijob, Sachsen-PV und
          Kinderbetreuungskosten) berücksichtigt der Rechner das Zusammenspiel von <strong>Kindergeld</strong>,{" "}
          <strong>Unterhaltsvorschuss (UVG)</strong>, <strong>Kinderzuschlag</strong>, <strong>Wohngeld</strong> und{" "}
          <strong>Grundsicherung (SGB II)</strong>.
        </p>
        <p>
          Gerade im unteren und mittleren Einkommensbereich führt das gleichzeitige Abschmelzen von Sozialleistungen
          und steigenden Steuern und Beiträgen zu hohen <strong>Transferentzugsraten</strong>: Von jedem zusätzlichen
          Euro Brutto bleiben teilweise nur wenige Cent in der Haushaltskasse. Im Tab{" "}
          <strong>Transferentzugsrate (%)</strong> sowie im Szenario-Vergleich (A vs. B) lassen sich Grenzbelastung,
          Teilzeit-Aufstockungen und Jahresvergleiche direkt ablesen.
        </p>

        <h3>Wichtige Rechengrößen {jahr} im Überblick</h3>
        <div className="tabelle-scroll werte-wrap" tabIndex={0} role="region" aria-labelledby="werte-caption">
          <table className="daten werte-tabelle">
            <caption id="werte-caption" className="visually-hidden">
              Übersicht der gesetzlichen Rechengrößen {jahr} in Deutschland
            </caption>
            <thead>
              <tr>
                <th scope="col">Kenngröße</th>
                <th scope="col">Wert {jahr}</th>
                <th scope="col">Rechtsgrundlage</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Einkommensteuer-Grundfreibetrag</th>
                <td className="zahl">
                  {p.est.grundfreibetrag.toLocaleString("de-DE")} € /{" "}
                  {(p.est.grundfreibetrag * 2).toLocaleString("de-DE")} €
                </td>
                <td>§ 32a Abs. 1 EStG (SteFeG)</td>
              </tr>
              <tr>
                <th scope="row">Kindergeld / Kinderfreibetrag</th>
                <td className="zahl">
                  {p.kindergeld} € mtl. / {(p.kinderfreibetragJeElternteil * 2).toLocaleString("de-DE")} € jährl.
                </td>
                <td>§§ 66, 32 Abs. 6, 31 EStG</td>
              </tr>
              <tr>
                <th scope="row">Entlastungsbetrag Alleinerziehende</th>
                <td className="zahl">4.260 € (+ 240 € je weit. Kind)</td>
                <td>§ 24b Abs. 2 EStG</td>
              </tr>
              <tr>
                <th scope="row">Kinderbetreuungskosten (Steuerabzug)</th>
                <td className="zahl">80 %, max. 4.800 € / Kind (&lt; 14 J.)</td>
                <td>§ 10 Abs. 1 Nr. 5 EStG (JStG 2024)</td>
              </tr>
              <tr>
                <th scope="row">Unterhaltsvorschuss (UVG)</th>
                <td className="zahl">
                  {p.uvg.bis5} € / {p.uvg.bis11} € / {p.uvg.bis17} € mtl.
                </td>
                <td>§§ 1, 2 UVG (0–5 / 6–11 / 12–17 J.)</td>
              </tr>
              <tr>
                <th scope="row">Kinderzuschlag (Höchstbetrag)</th>
                <td className="zahl">{p.kiz.hoechstbetrag} € mtl. (inkl. 25 € Sofortzuschlag)</td>
                <td>§ 6a BKGG</td>
              </tr>
              <tr>
                <th scope="row">Regelbedarfe Grundsicherung (SGB II)</th>
                <td className="zahl">563 € Allein / 506 € je Partner</td>
                <td>RBSFV {jahr}, §§ 20, 21, 72 SGB II</td>
              </tr>
              <tr>
                <th scope="row">Minijob / Übergangsbereich (Midijob)</th>
                <td className="zahl">
                  {p.sv.minijobGrenze} € (Mindestlohn{" "}
                  {p.sv.mindestlohn.toLocaleString("de-DE", { minimumFractionDigits: 2 })} €) / bis 2.000 €
                </td>
                <td>§§ 8, 20 SGB IV</td>
              </tr>
              <tr>
                <th scope="row">Beitragsbemessungsgrenzen (mtl.)</th>
                <td className="zahl">
                  KV/PV {p.sv.bbgKv.toLocaleString("de-DE", { minimumFractionDigits: 2 })} € · RV/AV{" "}
                  {p.sv.bbgRv.toLocaleString("de-DE")} €
                </td>
                <td>SV-Rechengrößenverordnung {jahr}</td>
              </tr>
              <tr>
                <th scope="row">KV-Zusatzbeitrag Ø / PV-Satz</th>
                <td className="zahl">
                  {(p.sv.kvZusatzDurchschnitt * 100).toFixed(1).replace(".", ",")} % / 3,6 % (± Kinderstaffel)
                </td>
                <td>BMG-Bekanntmachung / § 55 SGB XI</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>Häufige Fragen (FAQ)</h3>
        <div className="faq-liste">
          <details className="faq-item">
            <summary>Warum bleibt bei mehr Bruttolohn manchmal kaum mehr Geld in der Haushaltskasse?</summary>
            <p>
              Steigt der Bruttolohn, fallen nicht nur Lohnsteuer und Sozialversicherungsbeiträge an — gleichzeitig
              sinken einkommensabhängige Leistungen wie Grundsicherung (SGB II), Wohngeld und Kinderzuschlag. Die
              Summe aus zusätzlichen Abgaben und entfallenden Transfers nennt man Transferentzugsrate. In
              Übergangsbereichen kann sie 80 % bis über 100 % erreichen.
            </p>
          </details>

          <details className="faq-item">
            <summary>Wann haben Wohngeld und Kinderzuschlag Vorrang vor der Grundsicherung (SGB II)?</summary>
            <p>
              Wohngeld und Kinderzuschlag sind vorrangige Leistungen (§ 12a SGB II, § 6a BKGG). Sobald das bereinigte
              Erwerbseinkommen zusammen mit Kindergeld, Unterhalt, Kinderzuschlag und Wohngeld den SGB-II-Bedarf der
              Familie deckt, besteht statt Grundsicherung Anspruch auf Wohngeld und Kinderzuschlag. Über die
              100-€-Regel (§ 6a Abs. 1 Nr. 3 BKGG) können Familien diese Kombination sogar per Schalter wählen, wenn
              maximal 100 € zum SGB-II-Bedarf fehlen.
            </p>
          </details>

          <details className="faq-item">
            <summary>Wie wirken sich Unterhalt, Unterhaltsvorschuss (UVG) und Kita-Kosten aus?</summary>
            <p>
              Kindesunterhalt und UVG sind steuer- und sozialabgabenfrei, mindern aber den Kinderzuschlag des jeweiligen
              Kindes um 45 % (§ 6a Abs. 6 Satz 2 BKGG) und werden beim Wohngeld (§ 14 Abs. 2 Nr. 19 WoGG) sowie in der
              Grundsicherung auf den Kindesbedarf angerechnet. Selbst gezahlte Kita- und Betreuungskosten für Kinder
              unter 14 Jahren werden in der Jahressteuer zu 80 % (bis 4.800 €/Jahr je Kind) als Sonderausgaben
              abgezogen (§ 10 Abs. 1 Nr. 5 EStG).
            </p>
          </details>

          <details className="faq-item">
            <summary>Was ist der Unterschied zwischen Jahressteuer und Steuerklassen?</summary>
            <p>
              Die Option <strong>Jahressteuer</strong> zeigt die tatsächliche Steuerlast nach Einkommensteuererklärung
              (bei Paaren mit Ehegattensplitting, bei allen Haushalten mit Kindern inklusive Günstigerprüfung Kindergeld
              gegen Kinderfreibetrag nach § 31 EStG, Kinderbetreuungskosten, Kirchensteuer-Sonderausgabenabzug sowie
              tatsächlichen Vorsorgeaufwendungen). Die Steuerklassen (I, II, III/V, IV/IV, V/III) zeigen hingegen den
              laufenden monatlichen Lohnsteuerabzug nach § 39b EStG.
            </p>
          </details>

          <details className="faq-item">
            <summary>Werden meine eingegebenen Gehaltsdaten gespeichert oder übertragen?</summary>
            <p>
              Nein. Alle Berechnungen laufen zu 100 % lokal in Ihrem Browser. Es werden keine Cookies gesetzt, kein
              Tracking eingebunden und keine Eingaben an einen Server übertragen. Nur wenn Sie aktiv auf „Szenario
              teilen“ klicken, werden die aktuellen Zahlen als URL-Parameter in Ihren Browser-Link übernommen.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
