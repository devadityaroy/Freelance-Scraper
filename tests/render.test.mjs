import { test } from "node:test";
import assert from "node:assert/strict";
import { directory } from "../src/search.mjs";
import { build } from "esbuild";
import { createRequire } from "node:module";

test("React renders directory, business, request and settings views", async () => {
  const { outputFiles } = await build({
    stdin: {
      contents: `
 import React from 'react'
 import {renderToStaticMarkup as render} from 'react-dom/server'
 import {App} from './src/App.jsx'
 import {Details,Settings} from './src/Details.jsx'
 import data from './src/directory.json'
 const profile={name:'Scout Test',agency:'Test'}
 const window={images:Array(9).fill('illustration')}
 globalThis.window=window
 globalThis.document={body:{}}
 const lead=b=>render(<Details b={b} profile={profile}/>)
 module.exports=[render(<App/>),lead(data.biz[0]),lead(data.posts[0]),render(<Settings profile={profile}/>)]
 `,
      loader: "jsx",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const box = {};
  new Function("require", "module", "localStorage", outputFiles[0].text)(
    createRequire(import.meta.url),
    box,
    { getItem: () => null },
  );
  const [app, detail, post, settings] = box.exports;
  assert.equal(app.match(/<article/g).length, 36);
  assert.ok(app.includes(directory.length.toLocaleString("en-US")));
  assert.match(app, /Chennai directory/);
  assert.match(app, /OpenStreetMap contributors/);
  assert.match(app, /Next/);
  assert.match(detail, /Generate website/);
  assert.match(detail, /tel:\+919087722523/);
  assert.match(post, /Read original post/);
  assert.doesNotMatch(post, /Generate website/);
  assert.doesNotMatch(settings, /password|api key/i);
  assert.match(app, /Paste listings/);
  assert.equal(app.match(/href="tel:/g).length, 36);
  assert.equal(app.match(/aria-label="Copy phone for/g).length, 36);
  assert.match(app, /tel:\+919087722523/);
});
