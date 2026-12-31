import React, { useEffect, useRef } from "react";
const shapes = [
  [
    [-17, 15],
    [-17, 22],
    [-5, 36],
    [10, 37],
    [13, 33],
    [30, 31],
    [34, 28],
    [42, 12],
    [51, 11],
    [49, 6],
    [42, -2],
    [39, -12],
    [34, -22],
    [31, -29],
    [20, -35],
    [15, -29],
    [11, -17],
    [13, -8],
    [9, 5],
    [-5, 5],
  ],
  [
    [-10, 36],
    [-9, 43],
    [-2, 44],
    [-5, 48],
    [8, 54],
    [5, 59],
    [16, 69],
    [29, 71],
    [34, 62],
    [43, 68],
    [56, 68],
    [68, 72],
    [74, 68],
    [87, 77],
    [116, 74],
    [131, 72],
    [144, 73],
    [161, 70],
    [179, 66],
    [168, 60],
    [160, 50],
    [153, 57],
    [135, 54],
    [142, 47],
    [133, 42],
    [126, 40],
    [129, 34],
    [121, 38],
    [122, 31],
    [115, 23],
    [108, 21],
    [106, 17],
    [109, 11],
    [105, 9],
    [101, 14],
    [103, 2],
    [98, 9],
    [97, 16],
    [90, 22],
    [86, 21],
    [80, 15],
    [77, 8],
    [72, 18],
    [68, 23],
    [62, 25],
    [57, 26],
    [52, 28],
    [48, 31],
    [53, 23],
    [58, 23],
    [57, 18],
    [43, 12],
    [37, 23],
    [34, 31],
    [35, 36],
    [27, 37],
    [26, 42],
    [23, 36],
    [18, 43],
    [16, 40],
    [12, 44],
    [9, 43],
    [5, 43],
    [0, 39],
  ],
  [
    [-6, 50],
    [-3, 58],
    [1, 52],
  ],
  [
    [80, 10],
    [82, 7],
    [80, 6],
  ],
  [
    [45, -14],
    [50, -13],
    [46, -26],
    [43, -22],
  ],
  [
    [130, 32],
    [142, 44],
    [140, 36],
  ],
  [
    [108, 2],
    [118, 7],
    [118, -5],
    [110, -4],
  ],
  [
    [95, 6],
    [106, -6],
    [100, -4],
  ],
  [
    [107, -6],
    [116, -8],
    [110, -9],
  ],
  [
    [120, 18],
    [125, 8],
    [122, 9],
  ],
  [
    [112, -22],
    [127, -12],
    [137, -16],
    [143, -11],
    [153, -28],
    [145, -38],
    [115, -35],
  ],
];
function inside(p, x, y) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [d, e] = p[j];
    if (b > y != e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c;
  }
  return c;
}
export default function Globe() {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current,
      ctx = c.getContext("2d");
    if (!ctx) return;
    const ratio = 2;
    c.width = 850 * ratio;
    c.height = 430 * ratio;
    ctx.scale(ratio, ratio);
    const r = 320,
      cx = 462,
      cy = 348,
      rad = Math.PI / 180;
    function project(lon, lat) {
      const l = (lon - 67) * rad,
        f = lat * rad,
        a = -3 * rad;
      const x = Math.sin(l) * Math.cos(f),
        y = Math.sin(f) * Math.cos(a) - Math.cos(l) * Math.cos(f) * Math.sin(a),
        z = Math.cos(l) * Math.cos(f) * Math.cos(a) + Math.sin(f) * Math.sin(a);
      return [
        cx + r * (x * 0.963 - y * 0.27),
        cy - r * (y * 0.963 + x * 0.27),
        z,
      ];
    }
    let seed = 90;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = "rgba(119,242,220," + rand() * 0.6 + ")";
      ctx.fillRect(rand() * 850, rand() * 380, rand() * 1.4, 1);
    }
    const glow = ctx.createRadialGradient(cx, cy, r * 0.56, cx, cy, r + 55);
    [
      [0, "#071416"],
      [0.48, "#0c2c29"],
      [0.69, "#124a40"],
      [0.755, "#249d7b"],
      [0.766, "#67ffc8"],
      [0.771, "#29daab4d"],
      [0.81, "#109e7326"],
      [1, "#10756600"],
    ].forEach(([n, col]) => glow.addColorStop(n, col));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 850, 430);
    for (let y = -35; y < 90; y += 0.84) {
      const step = 0.84 / Math.cos(y * rad);
      for (let x = -40; x < 188; x += step) {
        const [px, py, z] = project(x, y);
        if (z < 0 || py > 418) continue;
        const land = shapes.some((p) => inside(p, x, y));
        ctx.beginPath();
        ctx.arc(px, py, (land ? 1.28 : 0.72) * (0.58 + 0.42 * z), 0, 7);
        ctx.fillStyle = land
          ? "rgba(101,255,204," + (0.25 + rand() * 0.54) + ")"
          : "#57dbbc40";
        ctx.fill();
      }
    }
    const points = [
      [297, 145],
      [488, 207],
      [648, 106],
      [549, 82],
      [725, 196],
      [224, 226],
      [395, 90],
    ];
    for (const [a, b, h] of [
      [0, 1, 110],
      [1, 2, 120],
      [1, 3, 65],
      [1, 5, 149],
      [0, 3, 108],
      [2, 4, 65],
      [6, 1, 80],
      [0, 5, 52],
    ]) {
      const [x, y] = points[a],
        [u, v] = points[b];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + u) * 0.5, (y + v) * 0.5 - h * 1.6, u, v);
      ctx.strokeStyle = "rgba(103,255,197,.55)";
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 7);
      ctx.fillStyle = "#c4ffe4";
      ctx.shadowBlur = 16;
      ctx.shadowColor = "#22ffc2";
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }, []);
  return (
    <div className="orb" aria-hidden="true">
      <canvas ref={ref} />
      <span className="route one" />
      <span className="route two" />
      <span className="route three" />
      {[
        [297, 145],
        [488, 207],
        [648, 106],
        [549, 82],
        [725, 196],
        [224, 226],
        [395, 90],
      ].map(([x, y], i) => (
        <i
          key={x}
          style={{ left: x, top: y, animationDelay: -0.45 * i + "s" }}
        />
      ))}
    </div>
  );
}
