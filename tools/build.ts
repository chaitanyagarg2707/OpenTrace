import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {
  countries,
  validate,
  series,
  indicators,
  trade,
  sources,
} from "../src/engine";
validate();
const read = (f: string) => readFileSync(f, "utf8");
const uri = (file: string, mime: string) =>
  "data:" + mime + ";base64," + readFileSync(file).toString("base64");
const flags = Object.fromEntries(
  countries.map((c) => [
    c,
    uri(
      "node_modules/flag-icons/flags/4x3/" + c.toLowerCase() + ".svg",
      "image/svg+xml",
    ),
  ]),
);
const assets = {
  __FLAGS__: JSON.stringify(flags),
  __REPORT__: JSON.stringify(
    readFileSync("data/report.ttf").toString("base64"),
  ),
  "process.env.NODE_ENV": '"production"',
};
mkdirSync("dist", { recursive: true });
const js = await build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  platform: "browser",
  target: "es2022",
  format: "iife",
  minify: true,
  legalComments: "inline",
  write: false,
  define: assets,
  external: ["html2canvas", "dompurify", "canvg"],
});
const css = read("src/style.css")
  .replace(
    "INTER_FONT",
    uri(
      "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
      "font/woff2",
    ),
  )
  .replace("SPRITE", uri("data/products.png", "image/png"));
const html = `<!doctype html><html lang="en" data-backend="offline"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>OpenTrace — The Hidden Journey of Everything</title><link rel="icon" href="data:,"><style>${css}</style></head><body><div id="root"><p style="padding:40px">Opening OpenTrace…</p></div><script>${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
writeFileSync("dist/index.html", html);
await build({
  entryPoints: ["src/server.ts"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  outfile: "dist/server.mjs",
});
console.log({
  series: series.length,
  indicators: indicators.length,
  trade: trade.length,
  sources: sources.length,
  bytes: Buffer.byteLength(html),
});
