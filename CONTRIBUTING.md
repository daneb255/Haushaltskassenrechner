# Mitwirken am Haushaltskassenrechner

Vielen Dank für dein Interesse! Dieses Projekt ist vollständig Open Source unter der [MIT-Lizenz](./LICENSE) und lebt von korrekten Rechtswerten, nachvollziehbaren Formeln und sauberen Tests.

## Einrichtung

```bash
npm ci
npm test
npm run dev
```

## Rechenfehler melden oder korrigieren

Wenn dir eine Abweichung zu einem amtlichen Bescheid oder dem BMF-Lohnsteuerrechner auffällt:

1. Erstelle ein Issue mit der Vorlage **Rechenfehler melden** (Eingabewerte, erwarteter Betrag, Paragraf/Quelle).
2. Oder reiche direkt einen Pull Request ein:
   - Rechtswerte stehen zentral in `src/params/2026.ts` (immer mit Gesetz/Verordnung im Kommentar).
   - Rechenmodule liegen in `src/calc/`.
   - Bitte ergänze für jede Korrektur einen reproduzierbaren Testfall in `tests/`.

## Jährliche Aktualisierung (z. B. Rechtsstand 2027)

Für einen neuen Rechtsstand werden typischerweise folgende Werte aktualisiert:

- `EST`, `STKL56`, `KINDERFREIBETRAG_JE_ELTERNTEIL`, `SOLI` (§ 32a, § 39b, § 32 EStG, SolZG)
- `SV` (BBG KV/PV & RV/AV, durchschnittlicher KV-Zusatzbeitrag, PV-Satz, Minijob-Grenze aus Mindestlohn)
- `KINDERGELD`, `KIZ` (Höchstbetrag & BA-Wohnkostenanteile), `REGELBEDARF` (RBSFV), `WOHNGELD` (Fortschreibungsverordnung)
- BMF-Referenzwerte in `tests/bmf-referenz.json` gegen den neuen PAP abgleichen.

## Vor dem Pull Request

```bash
npm test
npm run build
```

Beide Befehle müssen ohne Fehler durchlaufen.
