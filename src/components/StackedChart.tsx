import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import type { AufteilungModus, HaushaltErgebnis, Haushaltstyp } from "../calc/types";
import { fmt } from "../format";
import { NEGATIV, positivSerien, type Serie } from "../series";

export interface Punkt {
  /** X-Achsen-Wert (Haushaltsbrutto bzw. Brutto Partner 2 im Modus "partner2") */
  xWert: number;
  /** Gesamtes Haushaltsbrutto (Partner 1 + Partner 2) */
  brutto: number;
  r: HaushaltErgebnis;
  /** Effektive Transferentzugsrate (%) für den Schritt zum aktuellen Punkt */
  grenzbelastung: number | null;
  /** Cent, die von +1 € Brutto (bzw. AG-Kosten) übrig bleiben */
  centJeEuro: number | null;
  deltaSteuer: number;
  deltaSv: number;
  deltaTransfer: number;
  [key: string]: unknown;
}

interface Props {
  daten: Punkt[];
  haushaltstyp: Haushaltstyp;
  aufteilungModus: AufteilungModus;
  schwelle: number;
  markerX: number;
  vonX: number;
  bisX: number;
  zeigeAbzuege: boolean;
  zeigeUnterhalt: boolean;
  nachMiete: boolean;
  agModus: boolean;
  minijobGrenze: number;
  uebergangX?: number | null;
  onSelectX?: (xWert: number) => void;
}

const achse = (x: number) => (x === 0 ? "0" : `${(x / 1000).toLocaleString("de-DE")}k`);

function Tip({
  active,
  payload,
  alleSerien,
  nachMiete,
  agModus,
  aufteilungModus,
}: TooltipProps<number, string> & {
  alleSerien: Serie[];
  nachMiete: boolean;
  agModus: boolean;
  aufteilungModus: AufteilungModus;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Punkt;
  const r = p.r;
  const zeilen = alleSerien
    .map((s) => ({ s, v: s.wert(r) }))
    .filter((z) => Math.abs(z.v) >= 0.5);
  return (
    <div className="tip">
      <div className="tip-kopf">
        {aufteilungModus === "partner2"
          ? `Partner 2: ${fmt(p.xWert)} (Gesamt: ${fmt(p.brutto)})`
          : `Brutto ${fmt(p.brutto)}`}
        {agModus ? ` · AG-Kosten ${fmt(r.agKosten)}` : ""}
      </div>
      <div className="tip-summe">Haushaltskasse {fmt(r.haushaltskasse)}</div>
      {nachMiete && (
        <div className="tip-sub">
          Nach Miete{r.kitaKosten > 0 ? " & Kita" : ""}: <strong>{fmt(r.verfuegbarNachWohnen)}</strong>
        </div>
      )}
      {p.grenzbelastung !== null && (
        <div className="tip-sub">
          Grenzbelastung: <strong>{Math.round(p.grenzbelastung)} %</strong> ({Math.round(p.centJeEuro ?? 0)} ct je +1 €)
        </div>
      )}
      <table>
        <tbody>
          {zeilen.map(({ s, v }) => (
            <tr key={s.key}>
              <td>
                <span className={`punkt${s.muster ? " punkt-muster" : ""}`} style={{ background: s.farbe }} />
                {s.label}
              </td>
              <td className="zahl">{fmt(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StackedChart({
  daten,
  haushaltstyp,
  aufteilungModus,
  schwelle,
  markerX,
  vonX,
  bisX,
  zeigeAbzuege,
  zeigeUnterhalt,
  nachMiete,
  agModus,
  minijobGrenze,
  uebergangX,
  onSelectX,
}: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const pos = positivSerien(haushaltstyp, zeigeUnterhalt);
  const alleSerien = [...pos, ...NEGATIV];
  const serien = zeigeAbzuege ? alleSerien : pos;

  const schritt = daten.length > 1 ? daten[1].xWert - daten[0].xWert : 200;
  const maxX = daten.at(-1)?.xWert ?? 0;
  const naechster = (x: number) => Math.round(x / schritt) * schritt;
  const bereichStart = Math.min(vonX, bisX);
  const bereichEnde = Math.max(vonX, bisX);

  const erster = daten[0];
  const letzter = daten.at(-1);
  const wohnKosten = (erster?.r.warmmiete ?? 0) + (erster?.r.kitaKosten ?? 0);

  return (
    <figure className="chart-figure">
      <div
        className="chart"
        role="img"
        aria-label="Gestapeltes Balkendiagramm der monatlichen Haushaltskasse nach Bruttolohn"
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={daten}
              stackOffset="sign"
              barCategoryGap="12%"
              margin={{ top: 18, right: 10, bottom: 4, left: 0 }}
              style={onSelectX ? { cursor: "pointer" } : undefined}
              onClick={(state) => {
                const payload = state?.activePayload?.[0]?.payload as Punkt | undefined;
                if (payload && onSelectX) onSelectX(payload.xWert);
              }}
            >
              <defs>
                <pattern id="schraffur" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill="var(--s-svag)" />
                  <line x1="0" y1="0" x2="0" y2="6" stroke="var(--s-svag-ink)" strokeWidth="2.5" />
                </pattern>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis
                dataKey="xWert"
                type="number"
                domain={[daten[0]?.xWert ?? 0, maxX + schritt / 2]}
                tickFormatter={achse}
                stroke="var(--axis)"
                tick={{ fill: "var(--text-2)", fontSize: 12 }}
                ticks={Array.from({ length: Math.floor(maxX / 2000) + 1 }, (_, i) => i * 2000)}
              />
              <YAxis
                tickFormatter={achse}
                stroke="var(--axis)"
                tick={{ fill: "var(--text-2)", fontSize: 12 }}
                width={42}
              />
              {bereichEnde > bereichStart && (
                <ReferenceArea
                  x1={naechster(bereichStart) - schritt / 2}
                  x2={naechster(bereichEnde) + schritt / 2}
                  fill="var(--band)"
                  fillOpacity={1}
                  ifOverflow="hidden"
                />
              )}
              <ReferenceLine y={0} stroke="var(--axis-strong)" />
              {nachMiete && wohnKosten > 0 && (
                <ReferenceLine
                  y={wohnKosten}
                  stroke="var(--akzent)"
                  strokeDasharray="5 3"
                  strokeWidth={1.5}
                  label={{
                    value: erster?.r.kitaKosten ? `Miete + Kita (${fmt(wohnKosten)})` : `Warmmiete (${fmt(wohnKosten)})`,
                    position: "insideTopRight",
                    fill: "var(--akzent)",
                    fontSize: 11,
                  }}
                />
              )}
              {minijobGrenze > 0 && minijobGrenze < maxX && aufteilungModus !== "halbe" && (
                <ReferenceLine
                  x={minijobGrenze}
                  stroke="var(--axis)"
                  strokeDasharray="2 3"
                />
              )}
              {uebergangX !== null && uebergangX !== undefined && uebergangX > 0 && uebergangX < maxX && (
                <ReferenceLine
                  x={uebergangX}
                  stroke="var(--s-kiz)"
                  strokeDasharray="3 3"
                  label={{
                    value: "Wohngeld/KiZ",
                    position: "insideTopRight",
                    fill: "var(--s-kiz)",
                    fontSize: 10.5,
                  }}
                />
              )}
              {haushaltstyp === "paar" && aufteilungModus === "schwelle" && schwelle > 0 && schwelle < maxX && (
                <ReferenceLine
                  x={schwelle}
                  stroke="var(--text-2)"
                  strokeDasharray="4 3"
                  label={{
                    value: "Partner 2 verdient dazu",
                    position: "insideTopLeft",
                    fill: "var(--text-2)",
                    fontSize: 11,
                  }}
                />
              )}
              {markerX <= maxX && (
                <ReferenceLine
                  x={markerX}
                  stroke="var(--marker)"
                  strokeWidth={2}
                  label={{ value: "Ihr Haushalt", position: "insideBottomLeft", fill: "var(--marker)", fontSize: 11 }}
                />
              )}
              <Tooltip
                content={
                  <Tip
                    alleSerien={alleSerien}
                    nachMiete={nachMiete}
                    agModus={agModus}
                    aufteilungModus={aufteilungModus}
                  />
                }
                cursor={{ fill: "var(--hover)" }}
                isAnimationActive={false}
              />
              {serien.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  stackId="a"
                  fill={s.muster ? "url(#schraffur)" : s.farbe}
                  isAnimationActive={false}
                  name={s.label}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-ssr">
            <p>
              Interaktives Balkendiagramm: Haushaltskasse von {fmt(erster?.r.haushaltskasse ?? 0)} bei 0 € Brutto bis{" "}
              {fmt(letzter?.r.haushaltskasse ?? 0)} bei {fmt(maxX)} Brutto.
            </p>
          </div>
        )}
      </div>
      <figcaption className="visually-hidden">
        Monatliche Haushaltskasse nach Bruttolohn von 0 € bis {fmt(maxX)}. Die vollständigen Zahlenwerte finden Sie in
        der ausklappbaren Datentabelle unter dem Diagramm.
      </figcaption>
    </figure>
  );
}
