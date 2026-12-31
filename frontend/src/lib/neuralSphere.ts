/**
 * Nebula's brain: a clear human-brain silhouette (top view, two hemispheres
 * split by the longitudinal fissure) drawn on a 2D canvas.
 *
 * Baargav's verdict on the old filament web: "looking like a tangled cable".
 * So this is deliberately NOT a dense rotating web. It is the same brain as
 * the app icon: a bold glowing outline, a few gyri folds inside each
 * hemisphere, and sparse synapse dots joined by short straight links.
 * Sparks travel the links; the whole brain gently breathes and swells with
 * the voice level. It should read as "brain" in one glance, even small.
 */

type Impulse = { a: number; b: number; u: number; gen: number; speed: number };
export type Mesh = {
  pts: Float32Array; seed: Float32Array; edges: Uint16Array; sparks: Float32Array;
  adj: number[][]; imp: Impulse[]; flash: Float32Array; kick: number;
};

/** Synapse dots inside the brain, in unit space (x,y in -1..1, fissure at x=0).
 *  Hand-placed, mirrored, sparse on purpose: dots + short links, no tangle. */
const NODES: [number, number][] = [
  [-0.52, -0.58], [-0.24, -0.72], [-0.68, -0.24], [-0.38, -0.34], [-0.14, -0.42],
  [-0.58, 0.14], [-0.30, 0.02], [-0.12, -0.08], [-0.44, 0.46], [-0.18, 0.34],
  [-0.62, 0.52], [-0.28, 0.66], [-0.10, 0.62],
  [0.52, -0.58], [0.24, -0.72], [0.68, -0.24], [0.38, -0.34], [0.14, -0.42],
  [0.58, 0.14], [0.30, 0.02], [0.12, -0.08], [0.44, 0.46], [0.18, 0.34],
  [0.62, 0.52], [0.28, 0.66], [0.10, 0.62],
  [0, -0.18], [0, 0.22],
];
/** Short links only (indices into NODES): neighbours within a hemisphere,
 *  plus two bridges across the fissure. */
const LINKS: [number, number][] = [
  [0, 1], [0, 2], [0, 3], [1, 4], [3, 4], [2, 5], [3, 6], [4, 7], [6, 7],
  [5, 8], [6, 9], [8, 10], [8, 11], [9, 11], [9, 12], [11, 12],
  [13, 14], [13, 15], [13, 16], [14, 17], [16, 17], [15, 18], [16, 19], [17, 20], [19, 20],
  [18, 21], [19, 22], [21, 23], [21, 24], [22, 24], [22, 25], [24, 25],
  [7, 26], [20, 26], [9, 27], [22, 27], [26, 27],
];

/** Fire `count` synapses: currents start at random dots and branch outward. */
export function fire(mesh: Mesh, count: number, gen = 4) {
  if (count >= 8) mesh.kick = Math.min(0.18, mesh.kick + 0.08);
  for (let k = 0; k < count && mesh.imp.length < 120; k++) {
    const a = Math.floor(Math.random() * mesh.adj.length);
    const nb = mesh.adj[a];
    if (nb.length) mesh.imp.push({ a, b: nb[Math.floor(Math.random() * nb.length)], u: 0, gen, speed: 0.02 + Math.random() * 0.02 });
  }
}

export function makeMesh(): Mesh {
  const n = NODES.length;
  const pts = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  NODES.forEach(([x, y], i) => { pts.set([x, y, 0], i * 3); seed[i] = i * 1.7; });
  const edges: number[] = [];
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of LINKS) { edges.push(a, b); adj[a].push(b); adj[b].push(a); }
  const sparks = new Float32Array(14 * 2);
  for (let k = 0; k < 14; k++) { sparks[k * 2] = (k * 5) % LINKS.length; sparks[k * 2 + 1] = (k % 7) / 7; }
  return { pts, seed, edges: Uint16Array.from(edges), sparks, adj, imp: [], flash: new Float32Array(n), kick: 0 };
}

/** One hemisphere outline. side=-1 left, +1 right. Coordinates in unit space,
 *  scaled by R around (cx,cy). Bumpy top/sides (gyri), flatter underside. */
function hemisphere(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, side: 1 | -1) {
  const X = (x: number) => cx + side * x * R;
  const Y = (y: number) => cy + y * R;
  g.beginPath();
  g.moveTo(X(0.035), Y(-0.86));
  // outer edge: crown -> side bulges -> underside -> back to the fissure
  g.bezierCurveTo(X(0.34), Y(-1.0), X(0.72), Y(-0.88), X(0.80), Y(-0.58));
  g.bezierCurveTo(X(1.02), Y(-0.44), X(1.02), Y(-0.10), X(0.88), Y(0.06));
  g.bezierCurveTo(X(1.0), Y(0.30), X(0.92), Y(0.58), X(0.70), Y(0.66));
  g.bezierCurveTo(X(0.66), Y(0.90), X(0.36), Y(0.98), X(0.20), Y(0.84));
  g.bezierCurveTo(X(0.10), Y(0.94), X(0.035), Y(0.88), X(0.035), Y(0.72));
  // up the fissure (slightly wavy, never straight-ruled)
  g.bezierCurveTo(X(0.015), Y(0.40), X(0.05), Y(0.10), X(0.02), Y(-0.20));
  g.bezierCurveTo(X(0.0), Y(-0.50), X(0.02), Y(-0.70), X(0.035), Y(-0.86));
  g.closePath();
}

/** Gyri folds: a few short curved strokes inside one hemisphere. */
const FOLDS: [number, number, number, number, number, number][] = [
  // x0,y0, cx,cy, x1,y1 (unit space, mirrored by side)
  [0.22, -0.62, 0.42, -0.72, 0.58, -0.52],
  [0.16, -0.28, 0.38, -0.40, 0.56, -0.24],
  [0.62, -0.34, 0.76, -0.16, 0.64, 0.02],
  [0.20, 0.10, 0.40, -0.02, 0.58, 0.12],
  [0.24, 0.44, 0.44, 0.34, 0.60, 0.48],
  [0.18, 0.66, 0.34, 0.58, 0.46, 0.70],
];

/** Draw one frame. c = centre, R = radius in px, t = ms, level = 0..1 voice loudness, col = '#rrggbb'. */
export function drawSphere(g: CanvasRenderingContext2D, mesh: Mesh, c: number, R: number, t: number, level: number, col: string) {
  mesh.kick *= 0.96;
  // gentle breathing + voice swell; no rotation, no swirl — the shape stays a brain
  const breathe = 1 + 0.018 * Math.sin(t * 0.0016) + level * 0.07 + mesh.kick;
  const r = R * 0.92 * breathe;
  const cx = c, cy = c + R * 0.02 * Math.sin(t * 0.0011);
  const px = (i: number) => cx + mesh.pts[i * 3] * r;
  const py = (i: number) => cy + mesh.pts[i * 3 + 1] * r;

  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // soft halo behind the brain
  const halo = g.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3);
  halo.addColorStop(0, `${col}40`);
  halo.addColorStop(0.6, `${col}14`);
  halo.addColorStop(1, `${col}00`);
  g.fillStyle = halo;
  g.fillRect(cx - R * 1.35, cy - R * 1.35, R * 2.7, R * 2.7);

  // brain body: translucent fill so the silhouette reads even at a glance
  for (const side of [-1, 1] as const) {
    hemisphere(g, cx, cy, r, side);
    const body = g.createRadialGradient(cx + side * r * 0.4, cy - r * 0.25, r * 0.1, cx + side * r * 0.4, cy, r * 1.05);
    body.addColorStop(0, `${col}3d`);
    body.addColorStop(1, `${col}12`);
    g.fillStyle = body;
    g.fill();
  }

  // synapse links: thin, straight, sparse
  g.beginPath();
  for (let e = 0; e < mesh.edges.length; e += 2) {
    g.moveTo(px(mesh.edges[e]), py(mesh.edges[e]));
    g.lineTo(px(mesh.edges[e + 1]), py(mesh.edges[e + 1]));
  }
  g.strokeStyle = '#7a5cff';
  g.globalAlpha = 0.45 + level * 0.3;
  g.lineWidth = Math.max(1, R / 150);
  g.stroke();
  g.globalAlpha = 1;

  // gyri folds
  g.strokeStyle = col;
  g.globalAlpha = 0.75;
  g.lineWidth = Math.max(1.4, R / 95);
  for (const side of [-1, 1] as const) {
    for (const [x0, y0, fx, fy, x1, y1] of FOLDS) {
      g.beginPath();
      g.moveTo(cx + side * x0 * r, cy + y0 * r);
      g.quadraticCurveTo(cx + side * fx * r, cy + fy * r, cx + side * x1 * r, cy + y1 * r);
      g.stroke();
    }
  }
  g.globalAlpha = 1;

  // bold glowing outline — the part that must read as "brain"
  g.shadowColor = col;
  g.shadowBlur = R * (0.09 + level * 0.12);
  g.strokeStyle = col;
  g.lineWidth = Math.max(2.4, R / 52);
  for (const side of [-1, 1] as const) { hemisphere(g, cx, cy, r, side); g.stroke(); }
  // pale inner rim for a lit edge
  g.shadowBlur = 0;
  g.strokeStyle = '#bfe9ff';
  g.globalAlpha = 0.8;
  g.lineWidth = Math.max(1.1, R / 130);
  for (const side of [-1, 1] as const) { hemisphere(g, cx, cy, r * 0.985, side); g.stroke(); }
  g.globalAlpha = 1;

  // synapse dots
  for (let i = 0; i < mesh.seed.length; i++) {
    const pulse = 0.75 + 0.25 * Math.sin(t * 0.004 + mesh.seed[i]);
    const rad = Math.max(1.6, R / 78) * pulse * (1 + level * 0.5) * (1 + mesh.flash[i] * 1.6);
    g.beginPath();
    g.arc(px(i), py(i), rad, 0, Math.PI * 2);
    g.fillStyle = mesh.flash[i] > 0.25 ? '#ffffff' : '#d7e6f2';
    g.shadowColor = col;
    g.shadowBlur = R * 0.05;
    g.fill();
    mesh.flash[i] *= 0.92;
  }
  g.shadowBlur = 0;

  // sparks drifting along links
  const speed = 0.00012 + level * 0.0006;
  g.fillStyle = '#ffffff';
  for (let k = 0; k < mesh.sparks.length; k += 2) {
    const e = mesh.sparks[k] * 2;
    const u = (mesh.sparks[k + 1] + t * speed) % 1;
    const a = mesh.edges[e], b = mesh.edges[e + 1];
    g.globalAlpha = 0.55;
    g.beginPath();
    g.arc(px(a) + (px(b) - px(a)) * u, py(a) + (py(b) - py(a)) * u, Math.max(1.2, R / 110), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // fired impulses: bright current along a link, flash on arrival
  const next: Impulse[] = [];
  for (const m of mesh.imp) {
    m.u += m.speed * (1 + level * 1.5);
    const u = Math.min(m.u, 1);
    const hx = px(m.a) + (px(m.b) - px(m.a)) * u;
    const hy = py(m.a) + (py(m.b) - py(m.a)) * u;
    g.strokeStyle = '#bfe9ff';
    g.lineWidth = Math.max(1.6, R / 90);
    g.beginPath();
    g.moveTo(px(m.a), py(m.a));
    g.lineTo(hx, hy);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(hx, hy, Math.max(2, R / 70), 0, Math.PI * 2);
    g.fill();
    if (m.u < 1) next.push(m);
    else {
      mesh.flash[m.b] = 1;
      if (m.gen > 0) {
        const nb = mesh.adj[m.b];
        const kids = 1 + (Math.random() < 0.4 ? 1 : 0);
        for (let k = 0; k < kids && next.length < 120; k++) {
          const c2 = nb[Math.floor(Math.random() * nb.length)];
          if (c2 !== m.a) next.push({ a: m.b, b: c2, u: 0, gen: m.gen - 1, speed: m.speed });
        }
      }
    }
  }
  mesh.imp = next;
  g.restore();
}
