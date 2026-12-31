import { test } from "node:test";
import assert from "node:assert/strict";
import { groupsFor } from "../src/places.mjs";
import { searchRegion } from "../src/region.mjs";
import { consolidate, fromPlace, CategoryModel } from "../src/local-model.mjs";
import { openCache } from "../src/local-cache.mjs";

const square = (a, b) => [
  [a, a],
  [a, b],
  [b, b],
  [b, a],
  [a, a],
];
const region = searchRegion({
  lat: 1,
  lon: 1,
  name: "Metro",
  boundingbox: [0, 1, 0, 1],
  geojson: {
    type: "MultiPolygon",
    coordinates: [[square(0, 0.7), square(0.2, 0.3)], [square(0.8, 1)]],
  },
});
test("country requests, radius fallback, boundary holes and separated islands", () => {
  assert.ok(region.contains(0.1, 0.1));
  assert.ok(!region.contains(0.25, 0.25));
  assert.ok(region.contains(0.95, 0.95));
  assert.ok(!region.contains(0.75, 0.75));
  const city = searchRegion({
    lat: "13",
    lon: "80",
    name: "X",
    addresstype: "city",
  });
  assert.ok(city.contains(80, 13.1));
  assert.ok(!city.contains(80, 14));
  assert.throws(
    () =>
      searchRegion({
        lat: 10,
        lon: 6,
        name: "X",
        addresstype: "country",
        boundingbox: [0, 30, 0, 30],
      }),
    /city or neighbourhood/,
  );
});
test("only overlapping geographic groups are requested with correct byte offsets", () => {
  const group = (x) => ({
    num_rows: 50n,
    columns: ["xmin", "ymin", "xmax", "ymax"].map((key, i) => ({
      meta_data: {
        path_in_schema: ["bbox", key],
        statistics: { min_value: x, max_value: x + 1 },
        data_page_offset: BigInt(10 * i + 5),
        total_compressed_size: 10n,
      },
    })),
  });
  const result = groupsFor(
    { row_groups: [group(-5), group(0), group(4)] },
    region.bounds,
  );
  assert.deepEqual(result, [
    { start: 50, end: 100, lo: 5, hi: 45, box: [0, 0, 1, 1] },
  ]);
});
test("local category model learns city vocabulary, abstains on a new word and preserves contacts", () => {
  const examples = Array.from({ length: 15 }, (_, i) => ({
    id: String(i),
    cat: 3,
    name: "Panadería " + i,
  }));
  // Give the classifier several categories, as in a real city directory.
  for (let cat = 0; cat < 9; cat++) {
    if (cat === 3) continue;
    for (let i = 0; i < 15; i++)
      examples.push({
        id: cat + "-" + i,
        cat,
        name: "Trade" + cat + " District" + i,
      });
  }
  const model = new CategoryModel();
  examples.forEach((b) => model.train(b));
  assert.equal(model.predict("Panadería Azul"), 3);
  assert.equal(model.predict("Unknown"), 8);
  const result = consolidate([
    ...examples,
    { id: "x", name: "Panadería Invierno", cat: 8 },
  ]);
  assert.equal(result.inferred, 1);
  assert.equal(result.rows.find((b) => b.id === "x").phone, undefined);
});
test("nearby names merge with provenance but separate branches and conflicting phones survive", () => {
  const a = {
    name: "North Café",
    id: "a",
    cat: 6,
    lat: 1,
    lon: 1,
    source: "osm",
    phone: "044 1234 5678",
  };
  const b = {
    ...a,
    id: "b",
    name: "NORTH CAFÉ",
    lat: 1.00001,
    source: "overture",
    email: "abc@north.cafe",
  };
  const result = consolidate([
    a,
    b,
    { ...a, id: "c", lat: 1.005 },
    { ...a, id: "d", phone: "044 2234 5678" },
  ]);
  assert.equal(result.merged, 1);
  assert.equal(result.rows.length, 3);
  assert.equal(result.rows[0].emailSource, "overture");
  assert.equal(result.rows[0].phone, a.phone);
});
test("global records ignore unrelated places, closed stores and unsafe contact links", () => {
  const r = {
    id: "a",
    bbox: { xmin: 0.09, xmax: 0.11, ymin: 0.09, ymax: 0.11 },
    names: { primary: "Café Azul" },
    taxonomy: { primary: "coffee_shop", hierarchy: ["food_and_drink"] },
    phones: ["+351 221 123 456"],
    websites: ["javascript:alert(1)"],
    emails: ["invalid", "info@azul.test"],
  };
  const b = fromPlace(r, region);
  assert.equal(b.cat, 6);
  assert.equal(b.lat, 0.1);
  assert.equal(b.phone, "+351 221 123 456");
  assert.equal(b.email, "info@azul.test");
  assert.ok(!b.website);
  assert.equal(
    fromPlace({ ...r, operating_status: "permanently_closed" }, region),
    undefined,
  );
  assert.equal(
    fromPlace(
      { ...r, taxonomy: { hierarchy: ["community_and_government"] } },
      region,
    ),
    undefined,
  );
  assert.equal(fromPlace({ ...r, bbox: null }, region), undefined);
});
test("when browser storage is unavailable, the directory still loads", async () => {
  const cache = await openCache();
  assert.equal(await cache.read("region", 123, async () => 42), 42);
});
