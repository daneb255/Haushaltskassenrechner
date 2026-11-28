# Haushaltskassenrechner 2026

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-2e8b57.svg)](https://daneb255.github.io/Haushaltskassenrechner/)

**Live-App:** [daneb255.github.io/Haushaltskassenrechner](https://daneb255.github.io/Haushaltskassenrechner/)

Interaktive Open-Source-Web-App: **Wie viel bleibt von mehr Bruttolohn?**
Berechnet für **verheiratete Paare**, **Alleinerziehende** und **Singles** monatliches Netto, Kindergeld, Unterhalt/UVG, Kinderzuschlag, Wohngeld, Grundsicherung (SGB II) und die effektive Transferentzugsrate nach deutschem Rechtsstand **2025 und 2026** — vollständig lokal im Browser, ohne Cookies und ohne Tracking.

## Funktionen

- **Rechtsstand 2025 & 2026:** Umschaltbar zwischen Rechtsstand 2025 und 2026 inkl. direktem Szenario-Vergleich
- **Haushaltstypen & Presets:** Verheiratete Paare, Alleinerziehende und Singles sowie 6 praxisnahe Beispiel-Szenarien (inkl. Wiedereinstieg Partner 2, Doppelverdiener 50/50, Alleinerziehend + UVG, Mindestlohn)
- **Monatsbrutto oder Stundenlohn × Wochenstunden:** Umschaltbar mit Schnellwahl (15/20/30/40 h) und gesetzlichem Mindestlohn
- **Einkommen & Steuern:** Jahressteuer (Ehegattensplitting bzw. Grundtabelle, Entlastungsbetrag nach § 24b EStG, Günstigerprüfung Kindergeld vs. Kinderfreibetrag nach § 31 EStG, Kinderbetreuungskosten zu 80 % bis 4.800 €/Jahr je Kind < 14 nach § 10 Abs. 1 Nr. 5 EStG, tatsächliche Vorsorgeaufwendungen nach § 10 EStG) oder monatlicher Lohnsteuerabzug (Steuerklassen I, II, III/V, IV/IV, V/III), Soli, Kirchensteuer, KV-Zusatzbeitrag
- **Sozialversicherung:** KV, PV (Kinderabschläge, Kinderlosenzuschlag, optional Sachsen-Sonderregelung nach § 58 Abs. 3 SGB XI und Alter unter 23), RV, AV, Minijob (603 € in 2026 / 556 € in 2025), Übergangsbereich / Midijob (bis 2.000 €), Einzelaufschlüsselung je Versicherungszweig
- **Sozialleistungen & Unterhalt:** Kindergeld (259 € / 255 €), Kindesunterhalt & automatischer Unterhaltsvorschuss (§ 2 UVG), Kinderzuschlag (§ 6a BKGG inkl. 45-%-Anrechnung von Kindereinkommen und schaltbarer 100-€-Regel), Wohngeld (WoGG Anlagen 1–3 inkl. Ortssuche für Mietstufen I–VII), Grundsicherung (SGB II Regelbedarfe, Kinder-Sofortzuschlag, § 11b Freibeträge, § 21 Abs. 3 Mehrbedarf Alleinerziehende, Karenzzeit)
- **Visualisierung & Analyse:**
  - Gestapeltes Balkendiagramm der Haushaltskasse + eigener Tab für die **Transferentzugsrate (Grenzbelastung in %)**
  - Flexible Partner-Aufteilung (*Schwelle*, *Partner 2 variiert*, *50 / 50*)
  - Umschaltbar auf **Frei verfügbar nach Miete (& Kita)** und **Arbeitgeberkosten (AG-Brutto)**
  - **Szenario-Vergleich (A vs. B)** inkl. 1-Klick-Schnellvergleichen
  - Aufklappbarer **Rechenweg & Sozialabgaben-Details**
- **Teilen & Export:** URL-Teilen-Link, Diagramm-Export als **PNG** und **SVG**, Stufentabelle als **CSV** (Excel-kompatibel) und optimierte **Druck-/PDF-Ansicht**
- **SEO & Performance:** Build-Time-Prerendering zu statischem HTML, Open-Graph-/Twitter-Metadaten, JSON-LD (`WebApplication` & `FAQPage`), `robots.txt` und `sitemap.xml`

## Lokal starten

```bash
npm ci
npm run dev      # Entwicklungsserver
npm test         # Unit- & BMF-Referenztests (Vitest)
npm run build    # Typprüfung, Client-Build & statisches Prerendering in dist/
```

## Architektur & Rechenlogik

Alle Rechtswerte stehen zentral in [`src/params/rechtsstand.ts`](./src/params/rechtsstand.ts) (mit Re-Export in [`src/params/2026.ts`](./src/params/2026.ts)) und Orts-Mietstufen in [`src/params/mietstufen.ts`](./src/params/mietstufen.ts):

- `src/calc/lohnsteuer.ts`: § 32a EStG, § 39b EStG, § 24b EStG, § 10 EStG (inkl. Kinderbetreuungskosten), § 31 EStG (Günstigerprüfung), Soli, Kirchensteuer
- `src/calc/sozialabgaben.ts`: KV, PV (Kinderabschläge, Kinderlosenzuschlag, Sachsen, U23), RV, AV, Minijob, Übergangsbereich § 20 SGB IV
- `src/calc/grundsicherung.ts`: Regelbedarfe, Mehrbedarf Alleinerziehende (§ 21 Abs. 3 SGB II), Sofortzuschlag, Freibeträge (§ 11b SGB II), KdU
- `src/calc/kinderzuschlag.ts`: § 6a BKGG für Paare & Alleinerziehende inkl. Kindereinkommen (45 %) und Detailherleitung
- `src/calc/wohngeld.ts`: §§ 12, 14, 16, 17, 19 WoGG mit Anlagen 1–3 inkl. Unterhalt/UVG
- `src/calc/haushalt.ts`: Gesamtrechnung, UVG (§ 2 UVG), Vorrangprüfung & schaltbare 100-€-Regel, Aufteilungsmodi & Presets

## Verifikation

- **Lohnsteuer & Soli:** 24 Testfälle gegen die externe Prüfschnittstelle des BMF-Lohnsteuerrechners (PAP 2026), Abweichung höchstens 1 €.
- **Referenzszenario Paar (3 Kinder, Mietstufe VI):** Plausibilitäts- und Pfadübergangs-Tests über den gesamten Einkommensverlauf.
- **Umfassende Unit-Tests:** Rechtsstand 2025 vs. 2026, Alleinerziehende, Singles, UVG & Unterhalt, Kita-Steuerabzug (§ 10 Abs. 1 Nr. 5 EStG), 100-€-Regel, Sachsen-PV, U23-PV, Mietstufen-Suche, Aufteilungsmodi und URL-Serialisierung.

## GitHub Pages aktivieren

Das Repository enthält den fertigen Workflow [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml). In den Repository-Einstellungen unter **Settings → Pages → Build and deployment → Source** einfach **GitHub Actions** auswählen — jeder Push auf `main` führt die Tests aus, prerendert die App und veröffentlicht sie automatisch.

## Mitwirken & Lizenz

Beiträge, Fehlerhinweise und Aktualisierungen für künftige Rechtsstände sind willkommen — siehe [`CONTRIBUTING.md`](./CONTRIBUTING.md).

Veröffentlicht unter der [MIT-Lizenz](./LICENSE). Keine Rechts- oder Steuerberatung.
