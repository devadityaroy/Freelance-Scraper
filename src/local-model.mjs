import { numberFrom } from "./contacts.mjs";
import { safeURL, validEmail } from "./leads.mjs";

const words = (name) =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\d]+/gu) || [];
const tokens = (name) =>
  new Set(words(name).filter((w) => w.length >= 3 && /\p{L}/u.test(w)));
const canonical = (name) => words(name).join("");

// Learn the association between words in business names and known local categories.
// Rare words and uncertain predictions abstain. Never infer a credential or contact.
export class CategoryModel {
  counts = new Map();
  totals = new Uint32Array(9);
  train({ name, cat }) {
    for (const token of tokens(name)) {
      let counts = this.counts.get(token);
      if (!counts) this.counts.set(token, (counts = new Uint32Array(9)));
      counts[cat]++;
      this.totals[cat]++;
    }
  }
  predict(name) {
    // Multinomial naive Bayes with additive smoothing and a uniform class prior.
    const scores = new Float64Array(9);
    let used = 0;
    for (const token of tokens(name)) {
      const counts = this.counts.get(token);
      if (!counts || counts.reduce((a, b) => a + b, 0) < 4) continue;
      used++;
      for (let i = 0; i < 9; i++)
        scores[i] += Math.log(
          (counts[i] + 0.25) / (this.totals[i] + 0.25 * this.counts.size),
        );
    }
    if (!used) return 8;
    const max = Math.max(...scores);
    const mass = scores.reduce((total, x) => total + Math.exp(x - max), 0);
    return mass < 1.25 ? scores.indexOf(max) : 8;
  }
}
const classes = [
  /\b(restaurant|fast food|food truck|pizzeria|diner|bar|pub|food court)\b/,
  /\b(gym|fitness|yoga|pilates|sports center|health club)\b/,
  /\b(beauty|barber|hair|spa|nail salon|skin care)\b/,
  /\b(bakery|bakeries|pastry|cake shop)\b/,
  /\b(clinic|dentist|dental|doctor|hospital|medical|pharmacy|veterinarian|physician)\b/,
  /\b(cafe|coffee|tea house|ice cream)\b/,
  /\b(hotel|motel|hostel|resort|lodging|guest house|bed and breakfast)\b/,
  /\b(retail|shopping|store|shop|market|supermarket|boutique)\b/,
];
export function fromPlace(x, region) {
  if (!x.bbox) return;
  const lat = (x.bbox.ymin + x.bbox.ymax) / 2,
    lon = (x.bbox.xmin + x.bbox.xmax) / 2;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    !region.contains(lon, lat)
  )
    return;
  const name = x.names?.primary?.trim();
  if (
    !name ||
    !x.id ||
    /permanently_closed|closed_permanently/.test(x.operating_status)
  )
    return;
  const { hierarchy = [], primary } = x.taxonomy || {};
  if (
    [
      "geographic_entities",
      "community_and_government",
      "cultural_and_historic",
    ].includes(hierarchy?.[0])
  )
    return;
  const kind = (primary || x.basic_category || "").replaceAll("_", " ");
  const path = [...(hierarchy || []), x.basic_category, primary]
    .join(" ")
    .replaceAll("_", " ");
  if (
    /\b(government|religious organization|place of worship|natural feature|political organization|landform|residential building|public restroom|bus stop|cemetery|police station|post box|monument|neighborhood|geographic feature)\b/.test(
      path,
    )
  )
    return;
  const i = classes.findIndex((r) => r.test(path));
  const cat = [0, 1, 2, 3, 5, 6, 7, 4][i] ?? 8;
  const a = x.addresses?.[0] || {};
  const address = [
    a.freeform,
    a.locality || region.name,
    a.region,
    a.postcode,
    a.country,
  ]
    .filter(Boolean)
    .join(", ");
  const source =
    "https://explore.overturemaps.org/?feature=places.place." +
    encodeURIComponent(x.id) +
    "#18/" +
    lat.toFixed(6) +
    "/" +
    lon.toFixed(6);
  return {
    id: "ov-" + x.id,
    name,
    kind,
    cat,
    address,
    area: address,
    lat,
    lon,
    source,
    provider: "Overture Maps",
    phone: (x.phones || []).map((p) => numberFrom(p, true)).find(Boolean) || "",
    email: (x.emails || []).map((s) => s?.trim()).find(validEmail),
    social: (x.socials || []).map(safeURL).find(Boolean),
    website: (x.websites || []).map(safeURL).find(Boolean),
  };
}

export function consolidate(listings) {
  const model = new CategoryModel();
  const byName = new Map(),
    ids = new Set(),
    rows = [];
  for (const b of listings) {
    if (ids.has(b.id)) continue;
    ids.add(b.id);
    const key = canonical(b.name);
    let branches = byName.get(key);
    if (!branches) byName.set(key, (branches = []));
    const match =
      key &&
      branches.find((other) => {
        const p = b.phone?.replace(/\D/g, ""),
          q = other.phone?.replace(/\D/g, "");
        if (p && q && p !== q) return false;
        if (
          b.cat !== 8 &&
          other.cat !== 8 &&
          b.cat !== other.cat &&
          !(p && p === q)
        )
          return false;
        const dx = (b.lon - other.lon) * Math.cos((b.lat * Math.PI) / 180);
        const distance = 111320 * Math.hypot(dx, b.lat - other.lat);
        return distance <= (p && p === q ? 100 : 12);
      });
    if (match) {
      if (!match.phone && b.phone) {
        match.phone = b.phone;
        match.phoneSource = b.source;
      }
      if (!match.email && b.email) {
        match.email = b.email;
        match.emailSource = b.source;
      }
      match.website ||= b.website;
      match.social ||= b.social;
      match.hours ||= b.hours;
      match.otherSource ||= b.source;
      if (match.cat === 8) match.cat = b.cat;
      continue;
    }
    branches.push(b);
    rows.push(b);
  }
  for (const b of rows) model.train(b);
  let inferred = 0;
  for (const b of rows) {
    if (
      b.cat !== 8 ||
      (b.kind &&
        !/^(?:business|other|company|local business|service|yes|professional service|shopping and retail|services|establishment)$/i.test(
          b.kind,
        ))
    )
      continue;
    const cat = model.predict(b.name);
    if (cat !== 8) {
      b.cat = cat;
      b.inferred = true;
      inferred++;
    }
  }
  const quality = (b) => 4 * !!b.phone + 2 * !!b.email + Number(!!b.website);
  rows.sort((a, b) => quality(b) - quality(a));
  return { rows, inferred, merged: listings.length - rows.length };
}
