// Bucket edges by latitude so that a dense city doesn't require a polygon scan
// for every place. Even-odd parity handles excluded areas inside the boundary.
function polygonContains(rings, south, north) {
  const bands = Array.from({ length: 256 }, () => []);
  const band = (y) =>
    Math.min(
      255,
      Math.max(0, Math.floor((256 * (y - south)) / (north - south))),
    );
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j],
        [x2, y2] = ring[i];
      if (y1 === y2) continue;
      const edge = [x1, y1, x2, y2];
      const last = band(Math.max(y1, y2));
      for (let k = band(Math.min(y1, y2)); k <= last; k++) bands[k].push(edge);
    }
  }
  return (x, y) => {
    let inside = false;
    for (const [a, b, c, d] of bands[band(y)])
      if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b))
        inside = !inside;
    return inside;
  };
}

export function searchRegion(point) {
  const lat = Number(point.lat),
    lon = Number(point.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon))
    throw Error("No map coordinates for this location.");
  const [s, n, w, e] = (point.boundingbox || []).map(Number);
  const { type, coordinates } = point.geojson || {};
  const name = point.name || point.display_name.split(",")[0];
  if (
    ["country", "continent", "state", "province", "region"].includes(
      point.addresstype,
    ) &&
    (e - w > 1.5 || n - s > 1.5)
  )
    throw Error(
      "Choose a city or neighbourhood within " +
        name +
        " to search for businesses.",
    );
  if (
    n > s &&
    e > w &&
    e - w <= 1.5 &&
    n - s <= 1.5 &&
    ["Polygon", "MultiPolygon"].includes(type)
  ) {
    const tests = (type === "Polygon" ? [coordinates] : coordinates).map(
      (rings) => polygonContains(rings, s, n),
    );
    return {
      name,
      bounds: [w, s, e, n],
      scope: "Mapped boundary",
      contains: (x, y) =>
        x >= w && x <= e && y >= s && y <= n && tests.some((t) => t(x, y)),
    };
  }
  const radius = point.addresstype === "city" ? 15 : 4.5;
  const dy = radius / 111.32,
    dx = dy / Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  return {
    name,
    bounds: [lon - dx, lat - dy, lon + dx, lat + dy],
    scope: radius + " km from centre",
    radius: radius * 1000,
    contains: (x, y) => ((x - lon) / dx) ** 2 + ((y - lat) / dy) ** 2 <= 1,
  };
}
