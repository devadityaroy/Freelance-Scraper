import { parquetMetadataAsync, parquetReadObjects } from "hyparquet";
import { decompress } from "fzstd";

const catalog = "https://stac.overturemaps.org";
const bucket = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com";
const columns = [
  "id",
  "bbox",
  "basic_category",
  "taxonomy",
  "operating_status",
  "names",
  "phones",
  "emails",
  "socials",
  "websites",
  "addresses",
];
const compressors = { ZSTD: (input) => decompress(input) };
export const overlaps = ([w, s, e, n], [left, bottom, right, top]) =>
  w <= right && e >= left && s <= top && n >= bottom;

// Only read row groups whose spatial statistics intersect this search.
export function groupsFor(metadata, bounds) {
  let start = 0;
  const groups = [];
  for (const group of metadata.row_groups) {
    const end = start + Number(group.num_rows);
    const stats = {};
    let lo = Infinity,
      hi = 0;
    for (const column of group.columns) {
      const m = column.meta_data;
      const [key, field] = m.path_in_schema;
      if (key === "bbox") stats[field] = m.statistics;
      if (!columns.includes(key)) continue;
      const offset = Number(m.dictionary_page_offset ?? m.data_page_offset);
      lo = Math.min(lo, offset);
      hi = Math.max(hi, offset + Number(m.total_compressed_size));
    }
    const box = [
      stats.xmin?.min_value,
      stats.ymin?.min_value,
      stats.xmax?.max_value,
      stats.ymax?.max_value,
    ];
    if (!box.every(Number.isFinite)) throw Error("Missing geographic index");
    if (overlaps(box, bounds)) groups.push({ start, end, lo, hi, box });
    start = end;
  }
  return groups;
}
async function get(url, headers, signal) {
  const r = await fetch(url, {
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
    credentials: "omit",
    redirect: "error",
  });
  if (!r.ok) throw Error("Overture HTTP " + r.status);
  return r;
}

export async function readPlaces(bounds, cache, signal, progress, consume) {
  const json = (url) =>
    cache(url, 86400000, async () => (await get(url, {}, signal)).json());
  const { latest } = await json(catalog + "/catalog.json");
  if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(latest))
    throw Error("Unknown Overture release");
  const root = catalog + "/" + latest + "/places/place/";
  const collection = await json(root + "collection.json");
  const items = collection.links.filter((l) => l.rel === "item");
  const extents = collection.extent.spatial.bbox.slice(1);
  if (items.length !== extents.length || !items.length)
    throw Error("Incomplete Overture index");
  const candidates = items.filter((item, i) => overlaps(bounds, extents[i]));
  let failures = 0;
  for (const item of candidates) {
    if (!item.href.startsWith(root)) throw Error("Invalid catalog item");
    const { assets, bbox } = await json(item.href);
    if (!overlaps(bounds, bbox)) throw Error("Overture index changed");
    const url = assets.aws.href,
      byteLength = assets.aws["file:size"];
    if (
      !url.startsWith(
        bucket + "/release/" + latest + "/theme=places/type=place/",
      ) ||
      !Number.isSafeInteger(byteLength)
    )
      throw Error("Invalid place archive");
    const slice = (start, end) =>
      cache(url + "#" + start + "-" + end, 60 * 86400000, async () => {
        if (
          start < 0 ||
          end > byteLength ||
          end <= start ||
          end - start > 16 * 1024 * 1024
        )
          throw Error("Invalid byte range");
        const res = await get(
          url,
          { Range: "bytes=" + start + "-" + (end - 1) },
          signal,
        );
        if (
          res.status !== 206 ||
          res.headers.get("content-range") !==
            "bytes " + start + "-" + (end - 1) + "/" + byteLength
        ) {
          await res.body?.cancel();
          throw Error("Range requests unavailable");
        }
        const result = await res.arrayBuffer();
        if (result.byteLength !== end - start) throw Error("Incomplete data");
        return result;
      });
    const metadata = await parquetMetadataAsync(
      { byteLength, slice },
      { initialFetchSize: 4 * 1024 * 1024 },
    );
    const groups = groupsFor(metadata, bounds);
    const [w, s, e, n] = bounds;
    const distance = ({ box: [a, b, c, d] }) =>
      Math.abs(a + c - w - e) + Math.abs(b + d - s - n);
    groups.sort((a, b) => distance(a) - distance(b));
    let next = 0,
      done = 0;
    progress(0, groups.length, latest);
    // One contiguous HTTP range per group, with at most three downloads in flight.
    // Parse one group at a time even if simultaneous transfers finish together.
    let decode = Promise.resolve();
    async function readNext() {
      while (next < groups.length) {
        signal.throwIfAborted();
        const { lo, hi, start, end } = groups[next++];
        try {
          const bytes = await slice(lo, hi);
          signal.throwIfAborted();
          const task = decode.then(async () => {
            signal.throwIfAborted();
            const file = {
              byteLength,
              slice: (a, b) => bytes.slice(a - lo, b - lo),
            };
            const rows = await parquetReadObjects({
              file,
              metadata,
              columns,
              compressors,
              rowStart: start,
              rowEnd: end,
            });
            consume(rows);
          });
          decode = task.catch(() => {});
          await task;
        } catch (err) {
          signal.throwIfAborted();
          if (++failures >= 3) throw err;
        }
        progress(++done, groups.length, latest);
      }
    }
    await Promise.all([readNext(), readNext(), readNext()]);
  }
  if (failures || !candidates.length)
    throw Error("Incomplete Overture map coverage");
}
