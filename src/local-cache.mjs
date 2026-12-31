// Bounded, origin-local reuse of public data. Private browsing may disable it.
const budget = 192 * 1024 * 1024;
const result = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
export async function openCache() {
  let db;
  try {
    const req = indexedDB.open("scout.world.v1", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("bytes");
      req.result.createObjectStore("index");
    };
    db = await result(req);
  } catch {}
  async function get(key) {
    if (!db) return;
    try {
      const tx = db.transaction(["index", "bytes"]);
      const [meta, value] = await Promise.all([
        result(tx.objectStore("index").get(key)),
        result(tx.objectStore("bytes").get(key)),
      ]);
      if (meta && value != null) return { ...meta, value };
    } catch {}
  }
  async function put(key, value) {
    if (!db) return;
    try {
      const size = value.byteLength ?? JSON.stringify(value).length * 2;
      if (size > budget / 2) return;
      const tx = db.transaction(["index", "bytes"], "readwrite");
      const index = tx.objectStore("index"),
        data = tx.objectStore("bytes");
      const entries = await result(index.getAll());
      let total = size;
      for (const entry of entries.sort((a, b) => b.time - a.time)) {
        if (entry.key === key) continue;
        total += entry.size;
        if (total > budget) {
          data.delete(entry.key);
          index.delete(entry.key);
        }
      }
      data.put(value, key);
      index.put({ key, time: Date.now(), size }, key);
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = reject;
      });
    } catch {}
  }
  async function read(key, ttl, load) {
    const hit = await get(key);
    if (hit && Date.now() - hit.time < ttl) return hit.value;
    const value = await load();
    await put(key, value);
    return value;
  }
  return { get, put, read };
}
