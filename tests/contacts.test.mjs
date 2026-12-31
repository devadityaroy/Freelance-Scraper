import test from "node:test";
import assert from "node:assert/strict";
import {
  numberFrom,
  osmNumber,
  parseMapCard,
  listingURL,
  websiteURL,
} from "../src/contacts.mjs";
import {
  pastedLeads,
  lookupPhone,
  matches,
  normalizeOpen,
  phoneURL,
} from "../src/leads.mjs";
import { destination, readGoogle, readCards } from "../google.mjs";
test("mobile, landline, international, tel button and nonbreaking spaces", () => {
  for (const [raw, dial] of [
    ["phone:tel:+919876543210", "+919876543210"],
    ["044 2255 1234", "04422551234"],
    ["+91\u00a098643 57380", "+919864357380"],
    ["098643 57380", "09864357380"],
    ["(415) 555-0123", "4155550123"],
    ["10:30 pm · 098643 57380", "09864357380"],
  ])
    assert.equal(phoneURL({ phone: numberFrom(raw, true) }), "tel:" + dial);
  for (const x of [
    "Chennai 600061",
    "4.9(1045)",
    "Open until 12:00 pm",
    "₹1,000–2,000",
    "2026-10-01",
    "23 reviews",
  ])
    assert.equal(numberFrom(x), "");
});
test("alternate business phone fields, including links and multiple numbers", () => {
  for (const key of [
    "phone",
    "mobile",
    "telephone",
    "contact:phone",
    "contact:mobile",
    "contact:whatsapp",
    "phone:mobile",
  ])
    assert.equal(
      osmNumber({ [key]: "044 2222 1234; 044 2222 1235" }),
      "044 2222 1234",
    );
  assert.equal(
    osmNumber({
      phone: "N/A",
      "contact:whatsapp": "https://wa.me/919123450123",
    }),
    "+919123450123",
  );
  const a = {
    type: "node",
    id: 1,
    tags: { name: "X", shop: "beauty", mobile: "9876543210" },
  };
  assert.equal(normalizeOpen([a, a, { ...a, id: 2 }], "Chennai").length, 2);
});
test("copied Google listings keep numbers on their own cards and preserve missing contacts", () => {
  const data = pastedLeads(
    "Results\nOne\n4.8(412)\nGym · Adyar\nOpen · Closes 8 pm · 098412 34567\nDirections\nTwo\n4.5 (123)\nSalon · Chennai\n+91 91234 56789\nThree\n4.5(123)\nBoutique · Chennai 600044",
    "Chennai",
    -1,
  );
  assert.equal(data.length, 3);
  assert.deepEqual(
    data.map((x) => x.phone),
    ["098412 34567", "+91 91234 56789", ""],
  );
  assert.equal(data.filter((x) => matches(x, { phone: true })).length, 2);
  assert.deepEqual(
    data.map((x) => x.cat),
    [1, 2, 4],
  );
  assert.equal(
    pastedLeads("North\n044 1234 5678\n\nSouth\n+91 99887 76655", "India", -1)
      .length,
    2,
  );
});
test("Google URLs and contact candidates stay linked to matching listings", async () => {
  const source = "https://www.google.com/maps/place/One/";
  assert.equal(listingURL("https://example.net/maps/place/x"), "");
  assert.equal(
    websiteURL("https://www.google.com/url?q=https%3A%2F%2Ftest.example%2F"),
    "https://test.example/",
  );
  assert.equal(destination("phone", { q: "test", link: source }), source);
  assert.ok(
    destination("phone", { q: "test", link: "https://example.com" }).startsWith(
      "https://www.google.com/maps/search/",
    ),
  );
  assert.equal(
    (
      await lookupPhone({ name: "One", source }, async () => ({
        source,
        phone: "044 4455 6666",
      }))
    ).phoneSource,
    source,
  );
  assert.equal(
    await lookupPhone({ name: "test" }, async () => ({
      phone: "044 4455 6666",
    })),
    null,
  );
});
test("read the rendered card and individual place phone button from DOM fixtures", () => {
  const make = (innerText, attrs = {}) => ({
    innerText,
    getAttribute: (k) => attrs[k],
  });
  const n = {
    innerText: "Studio\n4.5(100)\nGym · Adyar",
    getClientRects: () => [{}],
    querySelector: (s) =>
      s.includes(".qBF1Pd")
        ? make("Studio")
        : s === ".UsdlK"
          ? make("044 1111 2222")
          : null,
  };
  const a = {
    href: "https://www.google.com/maps/place/Studio/",
    closest: () => n,
  };
  const document = { querySelectorAll: () => [a] };
  const read = new Function(
    "document",
    "location",
    "return (" + readCards.toString() + ")()",
  );
  const rows = read(document, {});
  assert.equal(parseMapCard(rows[0]).phone, "044 1111 2222");
  const detail = {
    querySelectorAll: () => [],
    querySelector: () => ({
      innerText: "Studio",
      closest: () => ({
        querySelector: (s) =>
          s.includes("phone:tel:")
            ? make("Call", { "data-item-id": "phone:tel:+914411112222" })
            : null,
      }),
    }),
  };
  assert.equal(
    parseMapCard(read(detail, { pathname: "/maps/place/Studio/" })[0]).phone,
    "+914411112222",
  );
});
test("Maps search reads a missing phone from the place panel without mixing branches", async () => {
  const locator = {
    count: async () => 0,
    first() {
      return this;
    },
    waitFor: async () => {},
  };
  function page(rows, feed = false) {
    return {
      locator: (s) =>
        s.includes("feed") && s.startsWith('[role="feed"]') && feed
          ? { ...locator, count: async () => 1, evaluate: async () => {} }
          : locator,
      url: () => "https://www.google.com/maps/search/",
      goto: async () => {},
      waitForTimeout: async () => {},
      evaluate: async () => rows,
      close: async () => {},
    };
  }
  const link = "https://www.google.com/maps/place/Studio/";
  const main = page([{ title: "Studio", link }], true);
  const panel = page([{ title: "Studio", link, phone: "044 2222 3333" }]);
  main.context = () => ({ newPage: async () => panel });
  assert.equal(
    (await readGoogle(main, "maps", { q: "Studio" })).places[0].phone,
    "044 2222 3333",
  );
  panel.evaluate = async () => [
    { title: "Unrelated shop", phone: "044 5555 6666" },
  ];
  assert.equal(
    (await readGoogle(main, "maps", { q: "Studio" })).places[0].phone,
    "",
  );
  main.url = () => "https://www.google.com/sorry/";
  await assert.rejects(
    readGoogle(main, "maps", { q: "Studio" }),
    /Search stopped/,
  );
});
