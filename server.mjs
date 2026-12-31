import { searchGoogle, closeBrowser } from "./google.mjs";
import { pathToFileURL } from "node:url";
import http from "node:http";
import { readFileSync } from "node:fs";
const html = readFileSync(
  new URL("./dist/index.html", import.meta.url),
  "utf8",
).replace("<script>", "<script>window.scoutProxy=true;");
let lastGeocode = 0;
const geocoder =
  process.env.SCOUT_GEOCODER || "https://nominatim.openstreetmap.org/search";
const port = Number(process.env.PORT) || 4173;
export async function handle(req, res, send = fetch, google = searchGoogle) {
  const fail = (code) => {
    res.writeHead(code);
    res.end();
  };
  if (!["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host))
    return fail(403);
  if (req.url === "/" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "text/html;charset=utf-8",
      "X-Frame-Options": "DENY",
    });
    return res.end(html);
  }
  if (
    req.method !== "POST" ||
    req.headers.origin !== "http://" + req.headers.host ||
    req.headers["content-type"] !== "application/json"
  )
    return fail(403);
  const path = req.url.slice(5);
  if (
    !["maps", "phone", "email", "search", "geo", "osm"].includes(path) ||
    !req.url.startsWith("/api/")
  )
    return fail(404);
  try {
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 16000) return fail(413);
    }
    const body = JSON.parse(raw);
    const opts = {
      signal: AbortSignal.timeout(62000),
      redirect: "error",
      headers: {
        "User-Agent":
          "Scout-Local-Leads/1.0 (manual local search; localhost:" + port + ")",
      },
    };
    let url;
    if (path === "geo") {
      if (send === fetch) {
        if (Date.now() - lastGeocode < 1100) return fail(429);
        lastGeocode = Date.now();
      }
      url =
        geocoder +
        "?format=jsonv2&limit=1&polygon_geojson=1&polygon_threshold=0.0001&q=" +
        encodeURIComponent(body.q);
    } else if (path === "osm") {
      url = "https://overpass-api.de/api/interpreter";
      opts.method = "POST";
      opts.body = new URLSearchParams({ data: body.query });
    } else {
      let result;
      try {
        result = await google(path, body);
      } catch (e) {
        res.writeHead(502, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        return res.end(JSON.stringify({ error: e.message.slice(0, 250) }));
      }
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(JSON.stringify(result));
    }
    const upstream = await send(url, opts);
    if (!upstream.ok) return fail(upstream.status);
    const data = await upstream.json();
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  } catch {
    fail(502);
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = http.createServer((req, res) => handle(req, res));
  server.on("error", (e) => {
    console.error(
      e.code === "EADDRINUSE"
        ? "Port in use. Check http://127.0.0.1:" +
            port +
            " or choose a different PORT."
        : e.message,
    );
    process.exitCode = 1;
  });
  server.listen(port, "127.0.0.1", () =>
    console.log("Open http://127.0.0.1:" + port),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
      server.close();
      await closeBrowser();
      process.exit(0);
    });
}
