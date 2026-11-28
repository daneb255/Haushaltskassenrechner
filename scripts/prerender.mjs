import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distHtmlPath = path.join(rootDir, "dist", "index.html");
const ssrDir = path.join(rootDir, "dist-ssr");
const ssrEntryPath = path.join(ssrDir, "entry-server.js");

const template = fs.readFileSync(distHtmlPath, "utf-8");
const { render } = await import(pathToFileURL(ssrEntryPath).href);
const appHtml = render();

if (!template.includes("<!--app-html-->")) {
  throw new Error("Placeholder <!--app-html--> nicht in dist/index.html gefunden.");
}

const finalHtml = template.replace("<!--app-html-->", appHtml);
fs.writeFileSync(distHtmlPath, finalHtml, "utf-8");
fs.rmSync(ssrDir, { recursive: true, force: true });

console.log(`Prerendering abgeschlossen: ${distHtmlPath} (${finalHtml.length} Bytes)`);
