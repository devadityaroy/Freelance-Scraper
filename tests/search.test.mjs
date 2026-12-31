import { test } from "node:test";
import assert from "node:assert/strict";
import { directory } from "../src/search.mjs";
import {
  mapPlan,
  mapBatch,
  mergeListings,
  overpassQuery,
  cityArea,
  normalizeOpen,
  matches,
} from "../src/leads.mjs";
import { readGoogle } from "../google.mjs";

test("the full offline directory has thousands of source-linked records and contact filters", () => {
  assert.ok(directory.length > 1000);
  assert.equal(new Set(directory.map((x) => x.id)).size, directory.length);
  assert.ok(
    directory.every(
      (x) =>
        x.name &&
        /^https:\/\//.test(x.source) &&
        matches(x, { loc: "Chennai, India" }),
    ),
  );
  assert.ok(directory.filter((x) => matches(x, { phone: true })).length > 100);
  assert.ok(directory.filter((x) => matches(x, { email: true })).length > 50);
  const sample = directory.find((x) => x.provider === "OpenStreetMap");
  assert.match(
    sample.source,
    /^https:\/\/www.openstreetmap.org\/(node|way|relation)\/\d+$/,
  );
});
test("city boundaries use area queries, small localities fall back to radius without row caps", () => {
  const point = {
    osm_type: "relation",
    osm_id: 1766358,
    boundingbox: ["12.85", "13.23", "80.13", "80.33"],
  };
  const city = overpassQuery(13, 80, -1, cityArea(point));
  assert.match(city, /area\(3601766358\)->.city/);
  assert.doesNotMatch(city, /around:|center \d/);
  assert.match(city, /\[shop\]/);
  for (const p of [
    { ...point, osm_type: "node" },
    { ...point, boundingbox: [8, 15, 69, 85] },
  ]) {
    assert.match(overpassQuery(13, 80, -1, cityArea(p)), /around:4500,13,80/);
  }
  const tags = [
    { shop: "jewelry" },
    { shop: "hairdresser" },
    { amenity: "hospital" },
    { office: "government" },
  ];
  const rows = normalizeOpen(
    tags.map((t, id) => ({ id, type: "node", tags: { ...t, name: "Place" } })),
    "Chennai",
  );
  assert.deepEqual(
    rows.map((x) => x.cat),
    [4, 2, 5],
  );
});
test("all categories visit distinct queries, merge data and keep separate branches", async () => {
  let plan = mapPlan(-1),
    rows = [];
  const queries = new Set();
  while (plan.length) {
    const result = await mapBatch(
      plan,
      "Chennai",
      async (path, { q, page }) => {
        queries.add(q);
        assert.equal(path, "maps");
        assert.doesNotMatch(q, /local businesses/);
        return {
          more: page === 1,
          places: [
            {
              title: "Same",
              placeId: "1",
              phone: page === 1 ? "044 2345 6789" : "",
            },
            { title: "Same", placeId: "2", address: "Branch 2" },
            {
              title: "Distant",
              placeId: "3",
              link: "https://www.google.com/maps/place/X/data=!3d11.0!4d76.9",
            },
          ],
        };
      },
    );
    plan = result.remaining;
    rows = mergeListings(rows, result.rows);
  }
  assert.equal(queries.size, 9);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].phone, "044 2345 6789");
});
test("Maps keeps scrolling one feed past 40 rows and survives a slow batch", async () => {
  let navigations = 0,
    scrolls = 0,
    start = 0;
  const locator = {
    first() {
      return this;
    },
    count: async () => 0,
    waitFor: async () => {},
  };
  const feed = {
    ...locator,
    count: async () => 1,
    evaluate: async () => {
      if (start >= 90) return "end";
      if (++scrolls > 2) start += 10;
      return "waiting";
    },
  };
  const page = {
    url: () => "https://www.google.com/maps/search/test",
    locator: (s) => (s === '[role="feed"]' ? feed : locator),
    goto: async () => {
      navigations++;
    },
    waitForTimeout: async () => {},
    evaluate: async () =>
      Array.from({ length: 10 }, (_, i) => ({
        title: "Studio",
        link: "https://www.google.com/maps/place/Studio/" + (start + i),
        phone: "044 2222 3333",
      })),
  };
  const ids = [];
  for (let n = 1; n <= 6; n++) {
    const batch = await readGoogle(page, "maps", {
      q: "Gyms in Chennai",
      page: n,
    });
    ids.push(...batch.places.map((b) => b.placeId));
    if (!batch.more) break;
  }
  assert.equal(navigations, 1);
  assert.equal(ids.length, 100);
  assert.equal(new Set(ids).size, 100);
});

test("bulk contact updates refuse another branch and keep the correct source", async () => {
  const { checkMapContact } = await import("../src/leads.mjs");
  const source = "https://www.google.com/maps/place/Studio/data=!1s0x12:0x34";
  const b = { name: "Studio", id: "0x12:0x34", source, area: "Chennai" };
  const wrong = await checkMapContact(b, async () => ({
    source: source + "1",
    phone: "044 2222 3333",
  }));
  assert.equal(wrong.phone, undefined);
  const result = await checkMapContact(b, async (path, data) => {
    assert.equal(path, "phone");
    assert.equal(data.link, source);
    return { source, phone: "044 3333 4444", website: "javascript:alert(1)" };
  });
  assert.equal(result.phone, "044 3333 4444");
  assert.equal(result.phoneSource, source);
  assert.equal(result.website, undefined);
});
