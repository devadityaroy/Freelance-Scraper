import {
  placeKey,
  numberFrom,
  osmNumber,
  listingURL,
  pastedCards,
} from "./contacts.mjs";
export const categories = [
  "Restaurant",
  "Gym",
  "Salon",
  "Bakery",
  "Shop",
  "Clinic",
  "Café",
  "Hotel",
  "Other",
];
export const services = [
  "Web design",
  "Website redesign",
  "Social media",
  "Branding",
  "Online booking",
  "Local SEO",
  "Automation",
  "E-commerce",
  "Other project",
];
export const aspects = [
  "menu and takeaway enquiries",
  "trial sessions and class timings",
  "services and appointments",
  "cake orders and pickup times",
  "collections and product enquiries",
  "appointments and clinic hours",
  "specials and opening hours",
  "rooms and availability",
  "services and enquiries",
];
const primary = [2, 4, 4, 3, 7, 4, 2, 4, 6];
export function opportunities(b) {
  if (b.post) return [b.service];
  return [
    ...new Set([
      ...(b.website ? [] : [0]),
      primary[b.cat],
      b.website ? 1 : 5,
      ...([0, 1, 2, 3, 4, 6, 7].includes(b.cat) ? [2] : []),
      ...([2, 3, 4, 6, 8].includes(b.cat) ? [3] : []),
      ...(!b.website ||
      !b.phone ||
      !b.rating ||
      b.rating < 4.5 ||
      b.reviews < 100
        ? [5]
        : []),
      ...([0, 1, 2, 4, 5, 7, 8].includes(b.cat) ? [6] : []),
      ...([3, 4].includes(b.cat) ? [7] : []),
      ...([0, 1, 2, 5, 7].includes(b.cat) ? [4] : []),
    ]),
  ];
}
export function idea(b, s) {
  const subject = aspects[b.cat] || "your services";
  return [
    "a mobile website for " + subject,
    "a more direct path from your homepage to " + subject,
    "a series of short local posts about " + subject,
    "a consistent visual identity across your signage, posts and offers",
    "a booking page with time slots and confirmation messages",
    "an update to local search listings so customers can find hours and directions",
    "a simple way to turn repeated enquiries into tracked follow-ups",
    "an online catalogue with an enquiry button for each item",
  ][s];
}
export function pitches(b, s, { name, agency }) {
  const intro =
    [name, agency].filter(Boolean).join(" from ") || "a local freelancer";
  const offer = idea(b, s);
  const ask = b.post
    ? "I saw your post about " +
      (s === 8 ? "your project" : services[s].toLowerCase()) +
      ". Are you still looking for someone? I can send relevant examples and a short plan if the project is open."
    : "I came across " +
      b.name +
      " in " +
      b.area +
      ". I had an idea for " +
      offer +
      ".";
  const next = b.post
    ? "What’s the best way to share my work?"
    : s <= 1
      ? "May I send you a one-page concept to look over?"
      : "Would it help if I sent a short example this week?";
  const subject = b.post ? "Re: " + b.name : "An idea for " + b.name;
  return {
    subject,
    call:
      "Hi, this is " +
      intro +
      ". " +
      (b.post
        ? ""
        : "Am I speaking with the person who handles " +
          (s === 4 ? "bookings" : "marketing") +
          " at " +
          b.name +
          "?\n\n") +
      ask +
      "\n\n" +
      next,
    email:
      "Hi" +
      (b.post ? "" : " " + b.name + " team") +
      ",\n\nI’m " +
      intro +
      ". " +
      ask +
      "\n\n" +
      next +
      "\n\nBest,\n" +
      (name || agency || "[Your name]") +
      (name && agency ? "\n" + agency : ""),
  };
}
export const safeURL = (str) => {
  try {
    const u = new URL(str);
    if (["https:", "http:"].includes(u.protocol) && !u.username && !u.password)
      return u.href;
  } catch {}
  return "";
};
export const phoneURL = (b) =>
  "tel:" + String(b.phone || "").replace(/[^\d+]/g, "");
export const validEmail = (s) =>
  /^[a-z0-9._+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(s || "");
export const maps = (b) =>
  listingURL(b.source) ||
  "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(b.name + " " + (b.address || b.area)) +
    (b.id?.startsWith("ChIJ")
      ? "&query_place_id=" + encodeURIComponent(b.id)
      : "");
export const google = (q) =>
  "https://www.google.com/search?q=" + encodeURIComponent(q);
export function categoryFor(str) {
  let i = [
    /restaurant|mess\b|tiffin|dining|fast.food|biryani|pizza/,
    /gym|fitness|yoga|pilates/,
    /salon|barber|hair|spa\b|beauty/,
    /bakery|cake|pastry/,
    /boutique|clothing|saree|apparel|supermarket|retail|jewell|fashion|gift/,
    /clinic|dent|doctor|hospital|medical/,
    /café|cafe|coffee|tea house/,
    /hotel|resort|lodg|guest.house|apartments/,
    /./,
  ].findIndex((r) => r.test(str.toLowerCase()));
  return i < 0 ? 8 : i === 8 && /shop|store/i.test(str) ? 4 : i;
}
export const serviceTerms = [
  "website developer",
  "website redesign",
  "social media manager",
  "graphic designer",
  "booking system",
  "local SEO",
  "automation freelancer",
  "ecommerce developer",
];
export const requestQuery = (location, s, keywords = "") =>
  [
    location,
    keywords && s < 0
      ? keywords
      : [
          keywords,
          s === 8
            ? "freelancer"
            : s >= 0
              ? '"' + serviceTerms[s] + '"'
              : '("website developer" OR "graphic designer" OR "social media manager" OR "automation" OR "SEO")',
        ]
          .join(" ")
          .trim(),
    '("looking for" OR "we need" OR "seeking" OR "hiring") (site:linkedin.com/posts OR site:reddit.com OR site:facebook.com/posts)',
  ].join(" ");
export function normalizePosts(items, loc, s) {
  const seen = new Set();
  return items.flatMap((x) => {
    const source = safeURL(x.link),
      str = (x.title + " " + x.snippet).toLowerCase();
    if (
      !source ||
      seen.has(source) ||
      !/(looking for|need(?:ed)?|seeking|hiring|recommend|want to hire)/.test(
        str,
      ) ||
      /looking for (work|a job|clients|opportunities)|i offer |open to work|i.m a freelance|looking for projects/.test(
        str,
      )
    )
      return [];
    seen.add(source);
    const match = [
      /web.*(dev|design)|developer/,
      /redesign|revamp|ui.?ux/,
      /social media|reels/,
      /graphic|branding|logo/,
      /booking/,
      /seo/,
      /automat/,
      /e.?commerce/,
    ].findIndex((r) => r.test(str));
    return [
      {
        id: source,
        post: true,
        live: true,
        area: loc,
        name: x.title || "Public post",
        service: s >= 0 ? s : match >= 0 ? match : 8,
        summary: x.snippet || "",
        date: x.date || "",
        author: new URL(source).hostname,
        source,
      },
    ];
  });
}
export function normalizeMaps(items, loc, cat) {
  const seen = new Set();
  return items.flatMap((x) => {
    const name = x.title || x.name,
      id = String(x.placeId || x.cid || name + " " + (x.address || loc));
    if (
      !name ||
      seen.has(id) ||
      x.permanentlyClosed ||
      x.businessStatus === "CLOSED_PERMANENTLY"
    )
      return [];
    seen.add(id);
    const c = categoryFor(x.category || x.type || name);
    const rawWebsite = safeURL(x.website);
    const social =
      rawWebsite &&
      /(^|\.)(instagram\.com|facebook\.com|linktr\.ee|wa\.me)$/i.test(
        new URL(rawWebsite).hostname,
      );
    const hours =
      x.openingHours && typeof x.openingHours === "object"
        ? Object.entries(x.openingHours)
            .map(([d, v]) => d + " " + v)
            .join(" · ")
        : "";
    const business = {
      name,
      id,
      area: loc,
      address:
        x.address &&
        !x.address.toLowerCase().includes(loc.split(",")[0].toLowerCase())
          ? x.address + ", " + loc
          : x.address || loc,
      hours,
      social: social ? rawWebsite : "",
      cat: c === 8 && cat >= 0 ? cat : c,
      kind: x.category,
      checked: !!x.checked,
      phone: numberFrom(x.phoneNumber || x.phone, true),
      website: social ? "" : rawWebsite,
      rating: Number(x.rating) || 0,
      reviews: Number(x.ratingCount) || 0,
      provider: "Google Maps",
    };
    return [{ ...business, source: listingURL(x.link) || maps(business) }];
  });
}
// Each group corresponds to a Scout category. A wildcard covers all shop types.
const groups = [
  ["amenity", "restaurant|fast_food|food_court|bar|pub"],
  ["leisure", "fitness_centre|sports_centre|dance|yoga"],
  ["shop", "hairdresser|beauty|massage|cosmetics"],
  ["shop", "bakery|pastry|confectionery"],
  ["shop", "*"],
  ["amenity", "clinic|dentist|doctors|hospital|veterinary|pharmacy"],
  ["amenity", "cafe|ice_cream"],
  ["tourism", "hotel|guest_house|motel|hostel|apartment|resort"],
  ["office", "*"],
  ["craft", "*"],
  [
    "amenity",
    "bank|fuel|car_wash|car_rental|cinema|driving_school|language_school|training|studio|arts_centre",
  ],
];
export function overpassQuery(lat, lon, cat, area, radius = 4500) {
  if (!Number.isFinite(+lat) || !Number.isFinite(+lon))
    throw Error("Invalid location.");
  const boundary = Number.isSafeInteger(area) && area > 0;
  const scope = boundary
    ? "area.city"
    : `around:${radius === 15000 ? 15000 : 4500},${+lat},${+lon}`;
  const queries = groups.flatMap(([key, values], i) => {
    if (cat >= 0 && cat !== Math.min(i, 8)) return [];
    if (cat < 0 && key === "shop" && values !== "*") return [];
    const tag = values === "*" ? key : `${key}~"^(${values})$"`;
    return [`nwr(${scope})[${tag}][name];`];
  });
  const prefix = boundary ? `area(${3600000000 + area})->.city;` : "";
  return `[out:json][timeout:50];${prefix}(${queries.join("")});out tags center;`;
}
export function cityArea(point) {
  const [s, n, w, e] = (point.boundingbox || []).map(Number);
  // Avoid very large regional or country-wide queries on shared infrastructure.
  return point.osm_type === "relation" &&
    n > s &&
    e > w &&
    n - s <= 1.5 &&
    e - w <= 1.5 &&
    Number.isSafeInteger(+point.osm_id)
    ? +point.osm_id
    : undefined;
}
export function normalizeOpen(items, loc) {
  const seen = new Set();
  return items
    .flatMap((x) => {
      const t = x.tags || {},
        name = t.name || t["name:en"];
      if (!name) return [];
      if (
        /^(government|diplomatic|political_party|association|religion|charity|ngo|administrative|water_utility|foundation|educational_institution|research)$/.test(
          t.office,
        ) ||
        /^(vacant|no|closed|disused|abandoned)$/.test(t.shop) ||
        t.disused === "yes" ||
        t.abandoned === "yes"
      )
        return [];
      const index = groups.findIndex(
        ([key, values]) =>
          t[key] && (values === "*" || values.split("|").includes(t[key])),
      );
      const kind = index < 0 ? "" : t[groups[index][0]].replaceAll("_", " ");
      const street =
        t["addr:full"] ||
        [
          t["addr:housenumber"],
          t["addr:street"],
          t["addr:place"],
          t["addr:neighbourhood"],
          t["addr:suburb"],
          t["addr:city"],
          t["addr:postcode"],
        ]
          .filter(Boolean)
          .join(", ");
      const city = loc.split(",")[0];
      const address = street
        ? street +
          (street.toLowerCase().includes(city.toLowerCase()) ? "" : ", " + city)
        : loc;
      const identity = x.type + ":" + x.id;
      if (seen.has(identity)) return [];
      seen.add(identity);
      const email = (t["contact:email"] || t.email || "")
        .split(/[;,]/)
        .map((s) => s.trim())
        .find(validEmail);
      return [
        {
          id: "osm-" + x.type + x.id,
          name,
          cat: index < 0 ? 8 : Math.min(index, 8),
          kind,
          area: address,
          address,
          source: "https://www.openstreetmap.org/" + x.type + "/" + x.id,
          provider: "OpenStreetMap",
          lat: x.lat ?? x.center?.lat,
          lon: x.lon ?? x.center?.lon,
          phone: osmNumber(t),
          email: validEmail(email) ? email : null,
          website: safeURL(t["contact:website"] || t.website || t.url),
          hours: t.opening_hours,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(!!b.phone) +
        Number(!!b.email) -
        Number(!!a.phone) -
        Number(!!a.email),
    );
}
export async function request(path, data) {
  const proxy = globalThis.scoutProxy;
  const geo = path === "geo",
    osm = path === "osm";
  if (!proxy && !geo && !osm)
    throw Error(
      "For automatic Google searches, run npm start in the Scout project folder. You can also paste Google Maps listings here.",
    );
  const url = geo
    ? "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&polygon_geojson=1&polygon_threshold=0.0001&q=" +
      encodeURIComponent(data.q)
    : "https://overpass-api.de/api/interpreter";
  let r;
  try {
    r = await fetch(proxy ? "/api/" + path : url, {
      ...(proxy
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : geo
          ? {}
          : {
              method: "POST",
              body: new URLSearchParams({ data: data.query }),
            }),
      signal: AbortSignal.timeout(75000),
    });
  } catch {
    throw Error(
      "Search could not connect. Check your network or paste Google Maps listings.",
    );
  }
  if (!r.ok) {
    const message = proxy ? (await r.json().catch(() => ({}))).error : null;
    throw Error(
      message ||
        (r.status === 429
          ? "Too many requests. Try later."
          : "Search is unavailable. Try another source."),
    );
  }
  return r.json();
}
export function pastedLeads(text, loc, cat) {
  return normalizeMaps(pastedCards(text), loc, cat).map((b) => ({
    ...b,
    provider: "Copied listing",
  }));
}
export async function lookupPhone(b, send = request) {
  const data = await send("phone", {
    name: b.name,
    q: b.name + " " + (b.address || b.area),
    link: listingURL(b.source),
  });
  const phone = numberFrom(data.phone, true);
  if (!phone || !listingURL(data.source)) return null;
  return {
    phone,
    phoneSource: data.source,
    phoneAddress: data.address,
    ...(!b.website && safeURL(data.website)
      ? { website: safeURL(data.website) }
      : {}),
  };
}
// Batch updates require an exact place identifier. Name-only candidates still require review.
export async function checkMapContact(b, send = request) {
  const link = listingURL(b.source);
  if (!link || placeKey(link) !== b.id) return {};
  const item = await send("phone", {
    name: b.name,
    q: b.name + " " + b.area,
    link,
    batch: true,
  });
  if (placeKey(item.source) !== b.id) return { checked: true };
  const phone = numberFrom(item.phone, true);
  const website = safeURL(item.website);
  return {
    checked: true,
    ...(phone ? { phone, phoneSource: item.source } : {}),
    ...(!b.website && website ? { website } : {}),
    ...(item.address ? { address: item.address } : {}),
  };
}
const cachedPlaces = new Map();
let nextGeocode = 0;
async function geocode(loc, send) {
  if (send !== request) return send("geo", { q: loc });
  const key = loc.trim().toLowerCase();
  if (cachedPlaces.has(key)) return cachedPlaces.get(key);
  if (Date.now() < nextGeocode)
    throw Error("Please wait a moment between map searches.");
  nextGeocode = Date.now() + 1100;
  const places = await send("geo", { q: loc });
  if (places.length) cachedPlaces.set(key, places);
  return places;
}
export async function liveSearch(
  { mode, loc, cat, service, post, keywords, page = 1, onScope },
  send = request,
) {
  if (post) {
    const results = await send("search", {
      q: requestQuery(loc, service, keywords),
      num: 20,
      page,
      tbs: "qdr:m",
    });
    return normalizePosts(results.organic || [], loc, service);
  }
  if (mode === "Google") {
    const plan = mapPlan(cat);
    plan[0].page = page;
    return (await mapBatch(plan, loc, send)).rows;
  }
  const [point] = await geocode(loc, send);
  if (!point)
    throw Error("Location not found. Try including the city and country.");
  const area = cityArea(point);
  const result = await send("osm", {
    query: overpassQuery(point.lat, point.lon, cat, area),
  });
  if (result.remark && !result.elements?.length)
    throw Error("Map search timed out. Try a specific category.");
  onScope?.(
    area ? "Mapped boundary" : "Within 4.5 km of the centre",
    result.remark,
  );
  return normalizeOpen(result.elements || [], loc);
}
export async function findEmail(b, send = request) {
  const domain = b.website
    ? new URL(b.website).hostname.replace(/^www\./, "")
    : "";
  const q = domain
    ? "site:" + domain + ' contact email "@' + domain + '"'
    : '"' + b.name + '" ' + b.area + " contact email";
  const { organic = [] } = await send("email", { q });
  for (const x of organic) {
    const link = safeURL(x.link);
    if (!link) continue;
    const host = new URL(link).hostname;
    if (domain && host !== domain && !host.endsWith("." + domain)) continue;
    const emails =
      (x.snippet || "").match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) || [];
    const email = emails.find(
      (e) => validEmail(e) && !/@(example\.com|sentry\.io)|no-?reply/i.test(e),
    );
    if (email) return { email, emailSource: link };
  }
  return null;
}
export function matches(
  b,
  {
    service = -1,
    cat = -1,
    query = "",
    loc = "",
    missing = false,
    phone = false,
    email = false,
    stars = 0,
  } = {},
) {
  const location = loc && [b.area, b.address].join(" ").toLowerCase();
  const words = !loc
    ? []
    : loc
        .toLowerCase()
        .split(/[\s,]+/)
        .filter(Boolean);
  return (
    words.every(
      (w) =>
        location.includes(w) ||
        (/chennai/.test(location) && ["india", "tamil", "nadu"].includes(w)),
    ) &&
    (cat < 0 || b.cat === cat) &&
    (service < 0 || opportunities(b).includes(service)) &&
    (!query ||
      [
        b.name,
        b.area,
        b.summary,
        b.author,
        b.address,
        b.phone,
        b.email,
        b.kind,
        categories[b.cat],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim())) &&
    (b.post ||
      ((!missing || !b.website) &&
        (!phone || !!b.phone) &&
        (!email || !!b.email) &&
        (!stars || b.rating >= stars)))
  );
}

export const isChennai = (loc) =>
  /^chennai(?:[\s,]+tamil nadu)?(?:[\s,]+india)?$/i.test(loc.trim());

// A single "businesses" query tends to return business consultants.
const order = [1, 2, 3, 5, 4, 0, 6, 7, 8];
export function mapPlan(cat) {
  return (cat < 0 ? order : [cat]).map((i) => ({ cat: i, page: 1 }));
}

function nearby(link, loc) {
  if (!isChennai(loc)) return true;
  const coords = link?.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/);
  if (!coords) return true;
  // Loose bounds allow nearby suburbs but exclude distant cities in ranked results.
  return (
    +coords[1] >= 12.8 &&
    +coords[1] <= 13.29 &&
    +coords[2] >= 80.08 &&
    +coords[2] <= 80.35
  );
}

export async function mapBatch(plan, loc, send = request) {
  const [{ cat, page }, ...rest] = plan;
  const term = cat === 8 ? "local service companies" : categories[cat];
  const { places = [], more } = await send("maps", {
    q: term + " in " + loc,
    page,
  });
  const rows = normalizeMaps(
    places.filter((x) => nearby(x.link, loc)),
    loc,
    cat,
  );
  if (more) rest.unshift({ cat, page: page + 1 });
  return { rows, remaining: rest };
}

// Retain richer fields if a place appears in more than one category.
export function mergeListings(previous, batch) {
  const byId = new Map(previous.map((b) => [b.id, b]));
  for (const b of batch) {
    const old = byId.get(b.id);
    if (!old) byId.set(b.id, b);
    else
      byId.set(b.id, {
        ...old,
        phone: old.phone || b.phone,
        website: old.website || b.website,
        social: old.social || b.social,
        email: old.email || b.email,
      });
  }
  return [...byId.values()].sort(
    (a, b) => Number(!!b.phone) - Number(!!a.phone),
  );
}
