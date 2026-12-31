import { maps } from "./leads.mjs";
import snapshot from "./chennai.json" with { type: "json" };
import data from "./directory.json" with { type: "json" };

export const directoryDate = snapshot.date;
export const directory = [
  ...data.biz.map((b) => (b.source ? b : { ...b, source: maps(b) })),
  ...snapshot.items.map(
    ([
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
    ]) => {
      const source =
        "https://www.openstreetmap.org/" + id.slice(4).replace(/(\d+)/, "/$1");
      return {
        id,
        name,
        cat,
        kind,
        address,
        area: address,
        phone,
        email,
        website,
        hours,
        lat,
        lon,
        source,
        provider: "OpenStreetMap",
      };
    },
  ),
];
