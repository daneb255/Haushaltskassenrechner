import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import type { AufteilungModus } from "../calc/types";
import { fmt, fmtSigned } from "../format";
import type { Punkt } from "./StackedChart";

interface Props {
  daten: Punkt[];
  aufteilungModus: AufteilungModus;
  markerX: number;
  vonX: number;
  bisX: number;
  agModus: boolean;
  uebergangX?: number | null;
  onSelectX?: (xWert: number) => void;
}

const achseX = (x: number) => (x === 0 ? "0" : `${(x / 1000).toLocaleString("de-DE")}k`);
const achseProzent = (y: number) => `${Math.round(y)} %`;

function TipGrenz({
  active,
  payload,
  agModus,
  aufteilungModus,
}: TooltipProps<number, string> & { agModus: boolean; aufteilungModus: AufteilungModus }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Punkt;
  if (p.grenzbelastung === null) return null;
  const bleibt = Math.round(p.centJeEuro ?? 0);
  return (
    <div className="tip">
      <div className="tip-kopf">
        {aufteilungModus === "partner2"
          ? `Partner 2: ${fmt(p.xWert)} (Gesamt ${fmt(p.brutto)})`
          : `Brutto ${fmt(p.brutto)}`}
      </div>
      <div className="tip-summe">
        Grenzbelastung {Math.round(p.grenzbelastung)} % ({agModus ? "AG-Kosten" : "Brutto"})
      </div>
      <div className="tip-sub">
        Von +1 € bleiben <strong>{bleibt} Cent</strong> in der Haushaltskasse.
      </div>
      <table>
        <tbody>
          {Math.abs(p.deltaSteuer) >= 0.5 && (
            <tr>
              <td>Δ Steuern</td>
              <td className="zahl">{fmtSigned(-p.deltaSteuer)}</td>
            </tr>
          )}
          {Math.abs(p.deltaSv) >= 0.5 && (
            <tr>
              <td>Δ Sozialabgaben{agModus ? " (AN+AG)" : " (AN)"}</td>
              <td className="zahl">{fmtSigned(-p.deltaSv)}</td>
            </tr>
          )}
          {Math.abs(p.deltaTransfer) >= 0.5 && (
            <tr>
              <td>Δ Sozialleistungen</td>
              <td className="zahl">{fmtSigned(p.deltaTransfer)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function MarginalChart({
  daten,
  aufteilungModus,
  markerX,
  vonX,
  bisX,
  agModus,
  uebergangX,
  onSelectX,
}: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const punkte = daten
    .filter((p) => p.grenzbelastung !== null)
    .map((p) => ({
      ...p,
      grenzClamped: Math.max(-20, Math.min(130, p.grenzbelastung ?? 0)),
    }));

  const maxX = daten.at(-1)?.xWert ?? 0;
  const schritt = daten.length > 1 ? daten[1].xWert - daten[0].xWert : 200;
  const bereichStart = Math.min(vonX, bisX);
  const bereichEnde = Math.max(vonX, bisX);

  return (
    <figure className="chart-figure">
      <div
        className="chart"
        role="img"
        aria-label="Verlauf der effektiven Transferentzugsrate in Prozent nach Bruttolohn"
      >
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={punkte}
              margin={{ top: 18, right: 12, bottom: 4, left: 4 }}
              style={onSelectX ? { cursor: "pointer" } : undefined}
              onClick={(state) => {
                const payload = state?.activePayload?.[0]?.payload as Punkt | undefined;
                if (payload && onSelectX) onSelectX(payload.xWert);
              }}
            >
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis
                dataKey="xWert"
                type="number"
                domain={[schritt, maxX]}
                tickFormatter={achseX}
                stroke="var(--axis)"
                tick={{ fill: "var(--text-2)", fontSize: 12 }}
                ticks={Array.from({ length: Math.floor(maxX / 2000) + 1 }, (_, i) => i * 2000)}
              />
              <YAxis
                domain={[0, 120]}
                ticks={[0, 25, 50, 75, 100, 120]}
                tickFormatter={achseProzent}
                stroke="var(--axis)"
                tick={{ fill: "var(--text-2)", fontSize: 12 }}
                width={46}
              />
              {bereichEnde > bereichStart && (
                <ReferenceArea
                  x1={bereichStart}
                  x2={bereichEnde}
                  fill="var(--band)"
                  fillOpacity={1}
                  ifOverflow="hidden"
                />
              )}
              <ReferenceLine
                y={100}
                stroke="var(--akzent)"
                strokeDasharray="4 3"
                strokeWidth={1.5}
                label={{ value: "100 % (Nullsummen-Grenze)", position: "insideTopRight", fill: "var(--akzent)", fontSize: 11 }}
              />
              <ReferenceLine y={50} stroke="var(--axis)" strokeDasharray="3 3" />
              {uebergangX !== null && uebergangX !== undefined && uebergangX > 0 && uebergangX < maxX && (
                <ReferenceLine
                  x={uebergangX}
                  stroke="var(--s-kiz)"
                  strokeDasharray="3 3"
                  label={{ value: "Wohngeld/KiZ", position: "insideTopLeft", fill: "var(--s-kiz)", fontSize: 10.5 }}
                />
              )}
              {markerX >= schritt && markerX <= maxX && (
                <ReferenceLine
                  x={markerX}
                  stroke="var(--marker)"
                  strokeWidth={2}
                  label={{ value: "Ihr Haushalt", position: "insideBottomLeft", fill: "var(--marker)", fontSize: 11 }}
                />
              )}
              <Tooltip
                content={<TipGrenz agModus={agModus} aufteilungModus={aufteilungModus} />}
                isAnimationActive={false}
              />
              <Area
                type="stepAfter"
                dataKey="grenzClamped"
                stroke="var(--akzent)"
                strokeWidth={2}
                fill="var(--akzent)"
                fillOpacity={0.18}
                isAnimationActive={false}
                name="Transferentzugsrate"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="chart-ssr">
            <p>Interaktive Kurve der effektiven Grenzbelastung (Transferentzugsrate in %) über den Bruttoverlauf.</p>
          </div>
        )}
      </div>
      <figcaption className="visually-hidden">
        Effektive Grenzbelastung (Abzüge plus wegfallende Sozialleistungen je zusätzlichem Euro{" "}
        {agModus ? "Arbeitgeberkosten" : "Bruttolohn"}) in Prozent. Werte über 100 % bedeuten, dass die Haushaltskasse
        trotz höherem Brutto kurzfristig sinkt.
      </figcaption>
    </figure>
  );
}
