// Manual update only. Keep the previous offline snapshot on errors or timeouts.
import { readFile, writeFile, rename } from "node:fs/promises";
import { normalizeOpen, overpassQuery } from "./src/leads.mjs";

async function download() {
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "User-Agent": "Scout-Local-Leads/1.0 (manual Chennai directory refresh)",
    },
    body: new URLSearchParams({
      data: overpassQuery(13.08, 80.28, -1, 1766358),
    }),
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw Error("Overpass returned " + response.status);
  return response.json();
}

const raw = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], "utf8"))
  : await download();
if (raw.remark || !raw.osm3s?.timestamp_osm_base)
  throw Error(raw.remark || "Missing snapshot date");
const rows = normalizeOpen(raw.elements, "Chennai");
if (rows.length < 1000)
  throw Error(
    "Unexpectedly small Chennai response. Keeping previous directory.",
  );
// Keep only business listing fields, excluding map contributor and edit metadata.
const items = rows.map(
  ({
    id,
    name,
    cat,
    kind,
    address,
    phone,
    email,
    website,
    hours,
    lat,
    lon,
  }) => [id, name, cat, kind, address, phone, email, website, hours, lat, lon],
);
const snapshot = {
  credit:
    "© OpenStreetMap contributors · https://www.openstreetmap.org/copyright",
  license: "ODbL 1.0 · https://opendatacommons.org/licenses/odbl/1-0/",
  date: raw.osm3s.timestamp_osm_base.slice(0, 10),
  items,
};
const file = "src/chennai.json";
await writeFile(file + ".tmp", JSON.stringify(snapshot) + "\n");
await rename(file + ".tmp", file);
console.log(
  rows.length,
  "listings,",
  rows.filter((x) => x.phone).length,
  "phones,",
  rows.filter((x) => x.email).length,
  "emails",
);
