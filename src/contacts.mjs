// Keep the listing's local formatting. Never treat a postal code or review count as a phone.
export function numberFrom(value, structured = false) {
  if (!value) return "";
  const raw = String(value)
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[\u2010-\u2015]/g, "-");
  for (const chunk of raw.split(/[;•·,\n|/]/)) {
    const text = chunk
      .trim()
      .replace(/^(?:phone:tel:|tel:|phone:|call:|mobile:)\s*/i, "");
    if (
      !structured &&
      /reviews?\b|stars?\b|₹|[0-9]:[0-9]|^\d{4}-\d\d-\d\d/i.test(text)
    )
      continue;
    for (const m of text.matchAll(
      /(?:^|[^\p{L}\d])(\+?\s*\(?\d(?:[ \t().-]*\d){6,14})(?!\d)/gu,
    )) {
      const phone = m[1].trim(),
        digits = phone.replace(/\D/g, "");
      if (/^(\d)\1+$/.test(digits)) continue;
      if (
        !structured &&
        ((!/^(\+|0|\()/.test(phone) && digits.length < 10) || digits.length < 9)
      )
        continue;
      if (!structured && !/^\+/.test(phone) && digits.length > 12) continue;
      return phone;
    }
  }
  return "";
}
export function osmNumber(t) {
  for (const k of [
    "contact:phone",
    "phone",
    "contact:mobile",
    "mobile",
    "telephone",
    "phone:mobile",
    "contact:telephone",
    "contact:phone:mobile",
    "phone:1",
    "contact:whatsapp",
    "whatsapp",
  ]) {
    const value = String(t[k] || "").replace(/^https?:\/\/wa\.me\//i, "+");
    const phone = numberFrom(value, true);
    if (phone) return phone;
  }
  return "";
}
export function parseMapCard(x) {
  const lines = String(x.text || "")
    .replace(/[\uE000-\uF8FF]/gu, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const name = (x.title || lines[0] || "").trim();
  const score =
    x.ratingText ||
    lines.find((l) => /^\d(?:[.,]\d)?\s*(?:\(|stars?)/i.test(l)) ||
    "";
  const rating = score.match(/^([0-5](?:[.,]\d)?)/)?.[1]?.replace(",", ".");
  const reviews = score
    .match(/(?:\(|stars?\s*[,·]?\s*)([\d, ]+)/i)?.[1]
    ?.replace(/\D/g, "");
  const categoryLine = lines.find(
    (l) =>
      /·/.test(l) &&
      !/(?:opens?|closes?|closed|delivery|dine.in|takeaway|\d:\d)/i.test(l) &&
      l !== name,
  );
  const parts = categoryLine?.split(/\s*·\s*/) || [];
  const address = parts
    .slice(1)
    .filter(
      (a) => a && !/[₹$€]|^(\d+(\.\d+)?\s*(km|mi))$/i.test(a) && !numberFrom(a),
    )
    .join(", ");
  const phone =
    numberFrom(x.phone, true) ||
    numberFrom(
      lines.filter((l) => l !== name && !l.startsWith('"')).join("\n"),
    );
  return {
    ...x,
    title: name,
    phone,
    category: x.category || parts[0] || "",
    address: x.address?.replace(/[\uE000-\uF8FF]/gu, "").trim() || address,
    rating: x.rating || rating,
    ratingCount: x.ratingCount || reviews,
    permanentlyClosed: /permanently closed/i.test(x.text || ""),
  };
}
export function pastedCards(raw) {
  const lines = raw
    .slice(0, 120000)
    .split(/\r?\n/)
    .map((s) => s.replace(/[\uE000-\uF8FF]/gu, "").trim())
    .filter(Boolean);
  const starts = [];
  lines.forEach((l, i) => {
    if (i > 0 && /^(?:[1-5](?:[.,]\d)?\s*(?:\(|stars?)|no reviews)/i.test(l))
      starts.push(i - 1);
  });
  const groups = starts.length
    ? starts.map((n, i) => lines.slice(n, starts[i + 1]))
    : raw.split(/\n\s*\n/).map((g) => g.trim().split(/\r?\n/).filter(Boolean));
  return groups.slice(0, 100).flatMap((g) => {
    if (!g.length) return [];
    const text = g.join("\n");
    const item = parseMapCard({
      title: g[0].trim(),
      text,
      website:
        g.find(
          (l) => /^https?:\/\/\S+$/i.test(l) && !l.includes("google.com/maps"),
        ) || "",
      link:
        g.find((l) => /^https:\/\/(?:www\.)?google\.com\/maps\//.test(l)) || "",
    });
    return item.title &&
      (item.phone || item.rating || item.website || item.link)
      ? [item]
      : [];
  });
}
export function matchesName(a, b) {
  const canon = (s) =>
    s
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
  return !!a && !!b && canon(a) !== "" && canon(a) === canon(b);
}
export function listingURL(x) {
  try {
    const u = new URL(x);
    if (
      u.protocol === "https:" &&
      [
        "www.google.com",
        "maps.google.com",
        "google.com",
        "www.google.co.in",
      ].includes(u.hostname) &&
      u.pathname.startsWith("/maps/place/") &&
      !u.username &&
      !u.password
    )
      return u.href;
  } catch {}
  return "";
}
export function websiteURL(value) {
  try {
    let u = new URL(value);
    if (
      /(^|\.)google\.(com|co\.in)$/.test(u.hostname) &&
      ["/url", "/local_url"].includes(u.pathname)
    )
      u = new URL(u.searchParams.get("q") || u.searchParams.get("url"));
    if (
      /(^|\.)(google\.(com|co\.in)|googleadservices\.com|gstatic\.com|googleusercontent\.com)$/.test(
        u.hostname,
      ) ||
      u.username ||
      u.password
    )
      return "";
    return /^https?:$/.test(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}

export function placeKey(url) {
  const link = listingURL(url);
  return link.match(/!1s(0x[\da-f]+:0x[\da-f]+)/i)?.[1] || link.split("?")[0];
}
