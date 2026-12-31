import {
  placeKey,
  listingURL,
  parseMapCard,
  matchesName,
  websiteURL,
} from "./src/contacts.mjs";

// Read the visible listings in a separate browser window. No existing profile,
// Google credentials, internal endpoints or challenge handling are needed.
export function readCards() {
  const texts = (n, selector) =>
    n.querySelector(selector)?.innerText?.trim() || "";
  const phone = (n) =>
    n
      .querySelector('[data-item-id^="phone:tel:"]')
      ?.getAttribute("data-item-id") ||
    n.querySelector('a[href^="tel:"]')?.getAttribute("href") ||
    texts(n, ".UsdlK") ||
    n.querySelector('[aria-label^="Phone:"]')?.getAttribute("aria-label");
  const website = (n) =>
    n.querySelector(
      'a[data-item-id="authority"],a[data-value="Website"],a[aria-label*="website" i],a.lcr4fd[href^="http"]',
    )?.href || "";
  const results = [];
  const seen = new Set();
  for (const a of document.querySelectorAll(
    'a.hfpxzc, [role="feed"] a[href*="/maps/place/"], [role="article"] a[href*="/maps/place/"]',
  )) {
    const n = a.closest('[role="article"], .Nv2PK') || a.parentElement;
    if (!n || !n.getClientRects().length || seen.has(a.href)) continue;
    const title =
      texts(n, '.qBF1Pd,.fontHeadlineSmall,[role="heading"]') ||
      a.getAttribute("aria-label");
    if (!title) continue;
    seen.add(a.href);
    results.push({
      title,
      text: n.innerText,
      phone: phone(n),
      website: website(n),
      ratingText: n
        .querySelector('[role="img"][aria-label*="stars"]')
        ?.getAttribute("aria-label"),
      link: a.href,
    });
  }
  if (results.length) return results;
  const h = document.querySelector('h1.DUwDvf,[role="main"] h1');
  if (!h || !location.pathname.includes("/maps/place/")) return [];
  const n = h.closest('[role="main"]') || document;
  return [
    {
      title: h.innerText.trim(),
      text: "",
      phone: phone(n),
      website: website(n),
      address: texts(n, '[data-item-id="address"]'),
      category: texts(n, 'button[jsaction*="category"]'),
      link: location.href,
    },
  ];
}
export function readPosts() {
  const rows = [],
    seen = new Set();
  for (const h of document.querySelectorAll("#search h3, #rso h3, main h3")) {
    const a = h.closest("a[href]");
    if (!a || !h.getClientRects().length) continue;
    let u;
    try {
      u = new URL(a.href);
      if (u.hostname === "www.google.com" && u.pathname === "/url")
        u = new URL(u.searchParams.get("q") || u.searchParams.get("url"));
    } catch {
      continue;
    }
    if (
      u.protocol !== "https:" ||
      /(^|\.)(google\.com|gstatic\.com|googleadservices\.com)$/.test(
        u.hostname,
      ) ||
      seen.has(u.href)
    )
      continue;
    const n =
      h.closest("div.MjjYud,div.g,[data-sokoban-container],div.tF2Cxc") ||
      a.parentElement?.parentElement?.parentElement;
    const snippet = (
      n?.querySelector(".VwiC3b,[data-sncf],.yXK7lf")?.innerText ||
      n?.innerText ||
      ""
    ).slice(0, 850);
    const date = snippet.match(/^.{0,26}?(?:ago|20\d\d)/i)?.[0];
    seen.add(u.href);
    rows.push({ title: h.innerText, link: u.href, snippet, date });
  }
  return rows;
}
export function destination(path, data) {
  const q = String(data.q || "")
    .trim()
    .slice(0, 600);
  if (!q) throw Error("Enter a location or search term.");
  if (path === "maps" || path === "phone") {
    const direct = path === "phone" && listingURL(data.link);
    return (
      direct ||
      "https://www.google.com/maps/search/?api=1&hl=en&query=" +
        encodeURIComponent(q)
    );
  }
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", q);
  url.searchParams.set("hl", "en");
  if (path === "search") {
    url.searchParams.set("tbs", "qdr:m");
    url.searchParams.set(
      "start",
      String(10 * (Math.max(1, Math.min(10, Number(data.page) || 1)) - 1)),
    );
  }
  return url.href;
}
let browser,
  context,
  tab,
  mapTab,
  busy = false;
async function getPage(isMap) {
  const current = isMap ? mapTab : tab;
  if (current && !current.isClosed()) return current;
  if (!browser?.isConnected()) {
    const { chromium } = await import("playwright-core").catch(() => {
      throw Error(
        "Browser support is missing. Run npm install in the project folder.",
      );
    });
    for (const channel of ["chrome", "msedge", undefined]) {
      try {
        browser = await chromium.launch({
          headless: false,
          channel,
          chromiumSandbox: true,
          timeout: 10000,
        });
        break;
      } catch {}
    }
    if (!browser?.isConnected())
      throw Error(
        "Scout could not open Chrome or Edge. Try OpenStreetMap or paste copied results.",
      );
    context = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1280, height: 840 },
    });
  }
  const page = await context.newPage();
  if (isMap) mapTab = page;
  else tab = page;
  return page;
}
async function check(page) {
  if (
    /consent\.google|\/sorry\//.test(page.url()) ||
    (await page.locator('form#captcha-form,iframe[src*="recaptcha"]').count())
  )
    throw Error(
      "Google needs your attention in its window. Search stopped. Review the page or use copied listings.",
    );
}
async function navigate(page, url, isMap) {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 18000 });
  } catch {
    throw Error("Google did not load. Check your connection and try again.");
  }
  await check(page);
  const css = isMap
    ? 'a.hfpxzc, [role="feed"] a[href*="/maps/place/"],h1.DUwDvf,[data-item-id="address"]'
    : "#search h3, #rso h3, main h3, #topstuff";
  await page
    .locator(css)
    .first()
    .waitFor({ state: "visible", timeout: 8500 })
    .catch(() => {});
  await check(page);
  await page.waitForTimeout(700);
}
// Keep the current feed in place. Maps may discard offscreen cards as it scrolls.
const feeds = new WeakMap();
export async function readGoogle(page, path, data) {
  const isMap = path === "maps" || path === "phone";
  const url = destination(path, data);
  const previous = feeds.get(page);
  const resume =
    path === "maps" &&
    data.page > 1 &&
    previous?.url === url &&
    previous.location === page.url() &&
    previous.page + 1 === data.page;
  if (!resume) {
    feeds.delete(page);
    await navigate(page, url, isMap);
  } else await check(page);
  if (!isMap) {
    const organic = await page.evaluate(readPosts);
    if (!organic.length)
      throw Error(
        "No readable Google results. You can open the search directly.",
      );
    return { organic };
  }
  const raw = resume ? previous.raw : new Map();
  const before = raw.size;
  // On a reopened tab, recover earlier pages by scrolling from the start.
  const limit =
    path === "phone"
      ? 10
      : resume
        ? before + 30
        : 30 * Math.max(1, Number(data.page) || 1);
  const started = Date.now();
  const collect = async () => {
    for (const x of await page.evaluate(readCards)) {
      const link = listingURL(x.link);
      if (!link) continue;
      const item = parseMapCard({ ...x, link, website: websiteURL(x.website) });
      // The place coordinates and name stay stable when navigation parameters change.
      const id = placeKey(link);
      if (!item.title || item.permanentlyClosed) continue;
      const prev = raw.get(id);
      raw.set(id, {
        ...item,
        phone: item.phone || prev?.phone || "",
        website: item.website || prev?.website || "",
        placeId: id,
      });
    }
  };
  await collect();
  const feed = page.locator('[role="feed"]').first();
  let more = false;
  if (path === "maps" && (await feed.count())) {
    let idle = 0;
    while (raw.size < limit && Date.now() - started < 23000) {
      const count = raw.size;
      const status = await feed.evaluate(
        (el) => {
          if (/reached the end of the list|no more results/i.test(el.innerText))
            return "end";
          const y = el.scrollTop;
          el.scrollBy(0, Math.max(900, el.clientHeight * 1.7));
          return el.scrollTop > y ? "moving" : "waiting";
        },
        undefined,
        { timeout: 3000 },
      );
      if (status === "end") break;
      await page.waitForTimeout(status === "moving" ? 380 : 1000);
      await check(page);
      await collect();
      idle = raw.size > count || status === "moving" ? 0 : idle + 1;
      if (idle >= 4) break;
    }
    more =
      raw.size >= limit || (Date.now() - started >= 23000 && raw.size > before);
    feeds.set(page, {
      url,
      location: page.url(),
      page: Number(data.page) || 1,
      raw,
    });
  }
  const places = [...raw.values()].slice(before);
  if (!places.length && path === "phone" && data.batch) return {};
  if (
    !places.length &&
    !before &&
    path === "maps" &&
    (await page
      .locator("text=/Google Maps (?:can.t|couldn.t) find|No results found/i")
      .count())
  )
    return { places: [], more: false };
  if (!places.length && !before)
    throw Error(
      "Google Maps returned no readable listings. Try a more specific area or paste the listings.",
    );
  if (path === "phone") {
    const expected = placeKey(data.link);
    const matches = places.filter(
      (x) =>
        matchesName(x.title, data.name) &&
        (!expected || x.placeId === expected),
    );
    if (matches.length !== 1 && data.batch) return {};
    if (matches.length !== 1)
      throw Error(
        "No unique matching business. Open Google Maps to check this branch.",
      );
    const item = matches[0];
    if (!item.phone && !page.url().includes("/maps/place/")) {
      await navigate(page, item.link, true);
      const detail = (await page.evaluate(readCards)).find((x) =>
        matchesName(x.title, item.title),
      );
      if (detail && placeKey(detail.link) === item.placeId)
        Object.assign(item, parseMapCard(detail), {
          link: item.link,
          website: websiteURL(detail.website),
        });
    }
    return {
      phone: item.phone,
      source: item.link,
      address: item.address,
      website: item.website,
    };
  }
  // Some categories hide contacts on the search card. Check two per batch immediately.
  // Keep the results page intact and put a strict bound on extra work.
  const gaps = places.filter((x) => !x.phone && x.link).slice(0, 2);
  if (gaps.length && (await feed.count())) {
    const detail = await page.context().newPage();
    try {
      for (const item of gaps) {
        try {
          await detail.goto(item.link, {
            waitUntil: "domcontentloaded",
            timeout: 6500,
          });
          await check(detail);
          await detail
            .locator('[data-item-id^="phone:tel:"],[data-item-id="address"]')
            .first()
            .waitFor({ state: "visible", timeout: 2500 })
            .catch(() => {});
          await check(detail);
          const match = (await detail.evaluate(readCards)).find((x) =>
            matchesName(x.title, item.title),
          );
          if (match && placeKey(match.link) === item.placeId) {
            const parsed = parseMapCard(match);
            item.checked = true;
            item.phone = parsed.phone;
            item.address = parsed.address || item.address;
            item.website = websiteURL(parsed.website) || item.website;
          }
        } catch (error) {
          if (error.message.includes("Search stopped")) throw error;
          break;
        }
      }
    } finally {
      await detail.close().catch(() => {});
    }
  }
  return { places, more: more && places.length > 0 };
}
export async function searchGoogle(path, data) {
  if (busy)
    throw Error("A Google search is already running. Wait for it to finish.");
  busy = true;
  try {
    return await readGoogle(await getPage(path === "maps"), path, data);
  } finally {
    busy = false;
  }
}
export async function closeBrowser() {
  await browser?.close();
}
