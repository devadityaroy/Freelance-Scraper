import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generate, themes } from "../src/generator.mjs";
import {
  matches,
  liveSearch,
  findEmail,
  normalizePosts,
  opportunities,
  pitches,
  safeURL,
  overpassQuery,
} from "../src/leads.mjs";
const { biz, posts } = JSON.parse(readFileSync("src/directory.json"));
test("directory, phone, email, area and rating filters", () => {
  assert.equal(biz.length, 14);
  assert.equal(new Set(biz.map((x) => x.id)).size, biz.length);
  assert.equal(
    biz.filter((x) => matches(x, { loc: "Chennai, India" })).length,
    14,
  );
  assert.deepEqual(
    biz
      .filter((x) =>
        matches(x, {
          loc: "Velachery, Chennai",
          cat: 1,
          stars: 4.5,
          email: true,
          phone: true,
        }),
      )
      .map((x) => x.name),
    ["Vigor Fitness Studio"],
  );
  assert.ok(biz.every((x) => matches(x, { missing: true }) === !x.website));
  assert.ok(biz.every((x) => matches(x, { service: 0 }) === !x.website));
  assert.ok(posts.every((x) => x.source.startsWith("https:") && x.summary));
  for (let service = 0; service < 8; service++) {
    const filtered = biz.filter((b) => matches(b, { service }));
    assert.ok(filtered.length > 0 && filtered.length < biz.length);
  }
});
test("draft personalisation and category-specific offers", () => {
  for (const b of [...biz, ...posts])
    for (const s of opportunities(b)) {
      const msg = pitches(b, s, { name: "Test", agency: "Studio" });
      assert.match(msg.call, /Test from Studio/);
      assert.ok(msg.subject.includes(b.name));
      assert.doesNotMatch(msg.email, /undefined|null/);
    }
});
test("all nine exported HTML templates work without remote assets and escape input", () => {
  assert.equal(themes.length, 9);
  for (let cat = 0; cat < 9; cat++)
    for (const style of ["Signature", "Modern", "Night"]) {
      const img =
        "data:image/jpeg;base64," +
        readFileSync("public/images/" + cat + ".jpg").toString("base64");
      const page = generate(
        { ...biz[1], cat, name: "<script>evil</script>" },
        img,
        "<svg onload=alert()>",
        style,
      );
      assert.match(page, /&lt;script&gt;/);
      assert.ok(page.includes(img));
      assert.match(page, /href="tel:\+917305754179"/);
      assert.match(page, /href="mailto:joinvigorfit@gmail.com"/);
      assert.doesNotMatch(page, /<svg|<script|undefined|src="http/i);
    }
});
test("Google adapter requests locality and category and drops duplicates", async () => {
  const x = {
    title: "Cafe",
    category: "Cafe",
    address: "Test St",
    placeId: "a",
    phoneNumber: "044 4567 8901",
    website: "https://example.org",
    rating: 4.5,
  };
  const rows = await liveSearch(
    { mode: "Google", loc: "Chennai", cat: 6 },
    async (path, data) => {
      assert.equal(path, "maps");
      assert.match(data.q, /Café in Chennai/);
      assert.deepEqual(Object.keys(data),["q","page"]);
      return {
        places: [x, x, { ...x, placeId: "b", permanentlyClosed: true }],
      };
    },
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].phone, "044 4567 8901");
  assert.equal(rows[0].cat, 6);
  assert.equal(safeURL("javascript:alert()"), "");
});
test("keyless geocoding and map normalization with public contacts", async () => {
  const rows = await liveSearch(
    { mode: "OpenStreetMap", loc: "Adyar", cat: 1 },
    async (path, data) => {
      if (path === "geo") return [{ lat: "13.06", lon: "80.2" }];
      assert.match(data.query, /fitness_centre/);
      assert.match(data.query, /13.06,80.2/);
      return {
        elements: [
          {
            id: 3,
            type: "node",
            tags: {
              name: "Gym",
              leisure: "fitness_centre",
              "contact:email": "info@fixture.org",
            },
          },
        ],
      };
    },
  );
  assert.equal(rows[0].cat, 1);
  assert.equal(rows[0].email, "info@fixture.org");
  assert.throws(() => overpassQuery("bad", 0, -1));
});
test("public requests retain evidence, reject unsafe URLs and provider promotions", async () => {
  const x = {
    title: "Looking for a website developer",
    snippet: "We need a website",
    link: "https://example.org/post",
  };
  assert.equal(
    normalizePosts(
      [
        x,
        x,
        { ...x, link: "javascript:test()" },
        { ...x, link: "https://example.org/2", title: "Looking for clients" },
      ],
      "Chennai",
      0,
    ).length,
    1,
  );
  const rows = await liveSearch(
    { post: true, loc: "Chennai", service: 0 },
    async (path, data) => {
      assert.equal(path, "search");
      assert.equal(data.tbs, "qdr:m");
      assert.match(data.q, /Chennai/);
      return { organic: [x] };
    },
  );
  assert.equal(rows[0].source, x.link);
  assert.equal(rows[0].post, true);
});
test("email search preserves the source and rejects unrelated domains", async () => {
  const found = await findEmail(
    { website: "https://www.fixture.org" },
    async () => ({
      organic: [
        { link: "https://other.org", snippet: "hi@wrong.org" },
        {
          link: "https://fixture.org/contact",
          snippet: "Email hello@fixture.org",
        },
      ],
    }),
  );
  assert.deepEqual(found, {
    email: "hello@fixture.org",
    emailSource: "https://fixture.org/contact",
  });
});
test("production build includes all images and a parseable application script", () => {
  const html = readFileSync("Scout.html", "utf8");
  assert.ok(html.length > 1000000);
  const script = html.slice(
    html.indexOf("<script>") + 8,
    html.lastIndexOf("</script>"),
  );
  assert.doesNotThrow(() => new Function(script));
});

test("mixed social profiles and website links are distinguished", async () => {
  const result = await liveSearch(
    { mode: "Google", loc: "Chennai", cat: 1 },
    async () => ({
      places: [
        {
          title: "Test Fitness",
          website: "https://instagram.com/example",
          openingHours: { Sunday: "Closed" },
        },
      ],
    }),
  );
  assert.equal(result[0].website, "");
  assert.equal(result[0].social, "https://instagram.com/example");
  assert.equal(result[0].hours, "Sunday Closed");
});
