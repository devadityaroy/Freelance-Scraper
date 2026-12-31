import { request, normalizeOpen, overpassQuery } from "./leads.mjs";
import { fromPlace, consolidate } from "./local-model.mjs";
import { readPlaces } from "./places.mjs";
import { searchRegion } from "./region.mjs";
import { openCache } from "./local-cache.mjs";

const day = 86400000;
const report = (message) => self.postMessage(message);

// Compress snapshots incrementally to keep repeated searches practical in large cities.
async function pack(output) {
  const { rows, ...head } = output;
  const encoder = new TextEncoder();
  let first = 0;
  const source = new ReadableStream({
    pull(controller) {
      if (first >= rows.length) {
        controller.close();
        return;
      }
      const block = rows.slice(first, first + 1000);
      controller.enqueue(encoder.encode(JSON.stringify(block) + "\n"));
      first += block.length;
    },
  });
  const bytes = await new Response(
    source.pipeThrough(new CompressionStream("gzip")),
  ).arrayBuffer();
  return {
    head,
    bytes,
    byteLength: bytes.byteLength + JSON.stringify(head).length * 2,
  };
}
async function unpack({ head, bytes }) {
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .pipeThrough(new TextDecoderStream());
  let text = "";
  const rows = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (text + value).split("\n");
    text = lines.pop();
    for (const line of lines) rows.push(...JSON.parse(line));
  }
  return { ...head, rows };
}
async function scan({ location, proxy, refresh }) {
  self.scoutProxy = proxy;
  const cache = await openCache();
  const slug = location
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s*,\s*/g, ",")
    .replace(/\s+/g, " ");
  const key = "city-v2/" + slug;
  const cached = await cache.get(key);
  async function restore(warning = "") {
    const value = await unpack(cached.value);
    report({ ...value, cached: true, warning, done: true });
  }
  if (
    cached &&
    ((!refresh && Date.now() - cached.time < day) || !navigator.onLine)
  ) {
    try {
      await restore();
      return;
    } catch {}
  }
  const send = async (path, data) => {
    if (!proxy) return request(path, data);
    const r = await fetch(proxy + "/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(path === "geo" ? 18000 : 70000),
    });
    if (!r.ok)
      throw Error(
        r.status === 429
          ? "Please wait before searching again."
          : "Map service unavailable.",
      );
    return r.json();
  };
  let point;
  try {
    [point] = await cache.read("geo/" + slug, 30 * day, async () => {
      if (!proxy) {
        const last = await cache.get("last-geocode");
        if (last && Date.now() - last.time < 1100)
          throw Error("Wait a moment before trying another city.");
        await cache.put("last-geocode", true);
      }
      const result = await send("geo", { q: location });
      if (!result[0])
        throw Error("Location not found. Include the city and country.");
      return result;
    });
  } catch (err) {
    if (cached)
      return restore(
        "Location service unavailable. Showing the saved directory.",
      );
    throw err;
  }
  const region = searchRegion(point);
  const scope = point.display_name + " · " + region.scope;
  const osm = [],
    places = [],
    warnings = [];
  const controller = new AbortController();
  let release;
  report({ scope, step: "Reading business listings" });
  const osmTask = (async () => {
    const area =
      point.osm_type === "relation" && !region.radius
        ? +point.osm_id
        : undefined;
    const query = overpassQuery(point.lat, point.lon, -1, area, region.radius);
    const response = await send("osm", { query });
    if (response.remark)
      warnings.push("OpenStreetMap returned partial results.");
    const entries = normalizeOpen(response.elements || [], location);
    for (const b of entries) if (region.contains(b.lon, b.lat)) osm.push(b);
    if (osm.length)
      report({ append: osm, scope, step: "Reading Overture Maps" });
  })().catch(() => warnings.push("OpenStreetMap listings unavailable."));
  let previewed = 0,
    lastPreview = 0;
  const placesTask = readPlaces(
    region.bounds,
    cache.read,
    controller.signal,
    (done, total, version) => {
      release = version;
      report({
        scope,
        step:
          "Overture Maps · " +
          done +
          " of " +
          total +
          " sections · " +
          places.length.toLocaleString() +
          " listings",
      });
      if (
        places.length > previewed &&
        Date.now() - lastPreview > 1500 &&
        done < total
      ) {
        report({ append: places.slice(previewed) });
        lastPreview = Date.now();
        previewed = places.length;
      }
    },
    (batch) => {
      for (const x of batch) {
        const b = fromPlace(x, region);
        if (b) places.push(b);
      }
    },
  ).catch(() => {
    controller.abort();
    warnings.push("Overture Maps coverage is incomplete.");
  });
  await Promise.all([osmTask, placesTask]);
  if (
    warnings.length &&
    cached &&
    cached.value.head.count > osm.length + places.length
  )
    return restore(warnings.join(" ") + " Showing the saved directory.");
  if (!osm.length && !places.length && warnings.length)
    throw Error(warnings.join(" ") + " Try another area or Google Maps.");
  report({ step: "Matching branches and classifying businesses" });
  const output = {
    ...consolidate(osm.concat(places)),
    scope,
    release,
    osm: osm.length,
    places: places.length,
    time: Date.now(),
  };
  if (!warnings.length && output.rows.length) {
    try {
      await cache.put(
        key,
        await pack({ ...output, count: output.rows.length }),
      );
    } catch {}
  }
  report({ ...output, warning: warnings.join(" "), done: true });
}
self.onmessage = ({ data }) =>
  scan(data).catch((err) =>
    report({
      error: err.message || "Could not read the directory.",
      done: true,
    }),
  );
