import fs from "node:fs";
import { build } from "esbuild";
const encode = (p) => fs.readFileSync(p).toString("base64");
const { outputFiles } = await build({
  stdin: {
    contents:
      "import React from 'react';import {createRoot} from 'react-dom/client';import {App} from './src/App.jsx';createRoot(document.querySelector('#root')).render(<App/>)",
    loader: "jsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  target: "es2020",
});
const worker = await build({
  entryPoints: ["src/scan-worker.mjs"],
  bundle: true,
  write: false,
  minify: true,
  target: "es2022",
});
const css = fs
  .readFileSync("src/style.css", "utf8")
  .replace(
    "DMFONT",
    "data:font/woff2;base64," +
      encode(
        "node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
      ),
  )
  .replace(
    "SERIFFONT",
    "data:font/woff2;base64," +
      encode(
        "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
      ),
  );
const images = Array.from(
  { length: 9 },
  (_, i) => "data:image/jpeg;base64," + encode("public/images/" + i + ".jpg"),
);
const page =
  '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Scout · Business leads</title><meta name="theme-color" content="#0a0c0e"><style>' +
  css +
  '</style></head><body><div id="root"></div><script>window.images=' +
  JSON.stringify(images) +
  ";" +
  "window.scoutWorker=" +
  JSON.stringify(worker.outputFiles[0].text).replace(
    /<\/script/gi,
    "<\\/script",
  ) +
  ";" +
  outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
  "</script></body></html>";
fs.mkdirSync("dist", { recursive: true });
for (const p of ["dist/index.html", "Scout.html"]) fs.writeFileSync(p, page);
