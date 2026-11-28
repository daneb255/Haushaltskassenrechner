import type { Punkt } from "./components/StackedChart";
import type { Serie } from "./series";

export interface ExportMeta {
  titel: string;
  untertitel: string;
  fusszeile: string;
}

function downloadBlob(blob: Blob, dateiname: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Exportiert die Stufentabelle als deutsche CSV-Datei (Semikolon-getrennt, UTF-8 BOM für Excel) */
export function exportiereCsv(
  daten: Punkt[],
  serien: Serie[],
  dateiname: string,
  xLabel = "Brutto (€)",
): void {
  const numDe = (n: number) => n.toFixed(2).replace(".", ",");
  const kopf = [
    xLabel,
    "Arbeitgeberkosten (€)",
    ...serien.map((s) => `${s.label} (€)`),
    "Haushaltskasse (€)",
    "Frei verfügbar nach Miete & Kita (€)",
    "Transferentzugsrate (%)",
    "Pfad",
  ];
  const zeilen = [kopf.join(";")];
  for (const p of daten) {
    const werte = [
      numDe(p.xWert),
      numDe(p.r.agKosten),
      ...serien.map((s) => numDe(s.wert(p.r))),
      numDe(p.r.haushaltskasse),
      numDe(p.r.verfuegbarNachWohnen),
      p.grenzbelastung !== null && p.grenzbelastung !== undefined ? numDe(p.grenzbelastung) : "",
      p.r.pfad,
    ];
    zeilen.push(werte.join(";"));
  }
  const bom = "\uFEFF";
  const blob = new Blob([bom + zeilen.join("\r\n")], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, dateiname);
}

function ersetzeCssVars(svgText: string): string {
  const styles = getComputedStyle(document.documentElement);
  return svgText.replace(/var\((--[a-zA-Z0-9-]+)\)/g, (_, name: string) => {
    const val = styles.getPropertyValue(name).trim();
    return val || "#666666";
  });
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function baueStandaloneSvg(containerEl: HTMLElement, meta: ExportMeta): { svg: string; width: number; height: number } | null {
  const chartSvg = containerEl.querySelector("svg.recharts-surface") ?? containerEl.querySelector("svg");
  if (!chartSvg) return null;

  const rect = chartSvg.getBoundingClientRect();
  const chartW = Math.max(640, Math.round(rect.width || 900));
  const chartH = Math.max(320, Math.round(rect.height || 440));
  const padX = 28;
  const headerH = 68;
  const footerH = 34;
  const totalW = chartW + padX * 2;
  const totalH = chartH + headerH + footerH;

  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue("--surface").trim() || "#ffffff";
  const text1 = styles.getPropertyValue("--text-1").trim() || "#1d1d1b";
  const text2 = styles.getPropertyValue("--text-2").trim() || "#55534e";

  const clone = chartSvg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("x", String(padX));
  clone.setAttribute("y", String(headerH));
  clone.setAttribute("width", String(chartW));
  clone.setAttribute("height", String(chartH));

  const serializer = new XMLSerializer();
  const innerSvg = ersetzeCssVars(serializer.serializeToString(clone));

  const standalone = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
  <rect width="${totalW}" height="${totalH}" fill="${bg}" />
  <text x="${padX}" y="30" font-family="Georgia, 'Times New Roman', serif" font-size="20" font-weight="700" fill="${text1}">${escapeXml(meta.titel)}</text>
  <text x="${padX}" y="52" font-family="system-ui, -apple-system, sans-serif" font-size="13" fill="${text2}">${escapeXml(meta.untertitel)}</text>
  ${innerSvg}
  <text x="${padX}" y="${totalH - 12}" font-family="system-ui, -apple-system, sans-serif" font-size="11" fill="${text2}">${escapeXml(meta.fusszeile)}</text>
</svg>`;

  return { svg: standalone, width: totalW, height: totalH };
}

/** Exportiert das aktuelle Diagramm als eigenständige SVG-Datei mit Titel und Eckdaten */
export function exportiereDiagrammSvg(containerEl: HTMLElement | null, meta: ExportMeta, dateiname: string): boolean {
  if (!containerEl) return false;
  const built = baueStandaloneSvg(containerEl, meta);
  if (!built) return false;
  const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, dateiname);
  return true;
}

/** Exportiert das aktuelle Diagramm als hochauflösende PNG-Grafik (2x Retina) */
export function exportiereDiagrammPng(
  containerEl: HTMLElement | null,
  meta: ExportMeta,
  dateiname: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!containerEl) {
      resolve(false);
      return;
    }
    const built = baueStandaloneSvg(containerEl, meta);
    if (!built) {
      resolve(false);
      return;
    }
    const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = built.width * scale;
      canvas.height = built.height * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(false);
        return;
      }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, built.width, built.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          resolve(false);
          return;
        }
        downloadBlob(pngBlob, dateiname);
        resolve(true);
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}
