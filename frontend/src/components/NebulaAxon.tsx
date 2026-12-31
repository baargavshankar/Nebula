import { useEffect, useRef } from 'react';

/**
 * Nebula's approved home core (the "axon" reference): six smoky nebula
 * clusters — Memory, Gmail, AI News, WhatsApp, Calendar, Reminders — made of
 * moving glowing dots joined by single solid, slightly thicker lines, with a
 * few straight solid lines into a bright core. Around the core turn two solid
 * ellipse rings, each carrying a single rotating dot, plus the older ring of
 * glowing green dots (no line).
 *
 * Drag rotates the whole system around the core: the projection pivot is the
 * core itself, so it stays centred on screen at every yaw/pitch. A tap (press
 * without dragging) pulses the core and reports through onTap, which the HUD
 * wires to start/stop listening.
 */

type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';
type Rgb = [number, number, number];

type Cluster = {
  name: string;
  sub: string;
  rgb: Rgb;
  pos: [number, number, number];
  radius: number;
  tilt: number;
};

// Same clusters, tints and placement as the approved reference.
const CLUSTERS: Cluster[] = [
  { name: 'MEMORY', sub: 'notes · recall', rgb: [92, 214, 196], pos: [-1.005, 0.633, -0.142], radius: 0.34, tilt: 0.7 },
  { name: 'GMAIL', sub: 'mail · brief', rgb: [232, 116, 128], pos: [1.035, 0.733, -0.342], radius: 0.36, tilt: -0.5 },
  { name: 'AI NEWS', sub: 'around the world', rgb: [126, 178, 240], pos: [0.495, 1.073, 0.258], radius: 0.3, tilt: 0.2 },
  { name: 'WHATSAPP', sub: 'messages', rgb: [128, 226, 158], pos: [-1.105, -0.487, 0.308], radius: 0.34, tilt: -0.3 },
  { name: 'CALENDAR', sub: 'events · reminders', rgb: [238, 176, 104], pos: [1.065, -0.727, 0.108], radius: 0.38, tilt: 0.9 },
  { name: 'REMINDERS', sub: 'voice · alarms', rgb: [178, 150, 238], pos: [-0.485, -1.227, -0.192], radius: 0.32, tilt: 0.4 },
];

// Rotation pivot = core. proj(0,0,0) is this screen point for every yaw/pitch.
const CORE_X = 0.5;
const CORE_Y = 0.455;

type Pt = {
  x: number; y: number; z: number; ci: number;
  s: number; tw: number; white: number;
  ph: number; ph2: number; sp: number; amp: number; trav: boolean;
};

export function NebulaAxon(p: { phase: Phase; onTap: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const phaseRef = useRef(p.phase);
  phaseRef.current = p.phase;
  const tapRef = useRef(p.onTap);
  tapRef.current = p.onTap;
  // View state lives outside React: dragging must never re-render the HUD.
  const view = useRef({
    yaw: 0.35, pitch: -0.16, vy: 0, vp: 0,
    drag: false, interacted: false, lx: 0, ly: 0, moved: 0, pulse: 0,
  });

  useEffect(() => {
    if (p.phase === 'listening') view.current.pulse = 1;
  }, [p.phase]);

  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;

    // Deterministic scene, exactly as approved: same seed, same clusters.
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 0.72;

    /* ---- fractal value-noise nebula texture (volumetric gas, not flat blobs) ---- */
    const noiseGrid = (n: number) => {
      const g = new Float32Array((n + 1) * (n + 1));
      for (let i = 0; i < g.length; i++) g[i] = rnd();
      return g;
    };
    const sample = (g: Float32Array, n: number, x: number, y: number) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const at = (a: number, b: number) => g[(b % (n + 1)) * (n + 1) + (a % (n + 1))];
      return at(xi, yi) * (1 - u) * (1 - v) + at(xi + 1, yi) * u * (1 - v)
        + at(xi, yi + 1) * (1 - u) * v + at(xi + 1, yi + 1) * u * v;
    };
    const nebulaTex = (rgb: Rgb, bright: number) => {
      const S = 256, c = document.createElement('canvas');
      c.width = c.height = S;
      const g = c.getContext('2d')!;
      const img = g.createImageData(S, S);
      const octaves = [4, 8, 16, 32, 64];
      const grids = octaves.map(noiseGrid);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2);
        const fall = Math.max(0, 1 - (dx * dx + dy * dy));
        let f = 0, amp = 0.52;
        for (let o = 0; o < 5; o++) {
          f += amp * sample(grids[o], octaves[o], (x / S) * octaves[o], (y / S) * octaves[o]);
          amp *= 0.52;
        }
        const dens = Math.pow(Math.max(0, f - 0.34) * 1.75, 1.85) * Math.pow(fall, 1.5);
        const hot = Math.pow(Math.max(0, f - 0.62) * 2.4, 2.2) * fall;
        const idx = (y * S + x) * 4;
        img.data[idx] = Math.min(255, rgb[0] * dens * bright + 255 * hot * 0.75);
        img.data[idx + 1] = Math.min(255, rgb[1] * dens * bright + 245 * hot * 0.72);
        img.data[idx + 2] = Math.min(255, rgb[2] * dens * bright + 235 * hot * 0.7);
        img.data[idx + 3] = Math.min(255, (dens * 0.92 + hot) * 255);
      }
      g.putImageData(img, 0, 0);
      return c;
    };
    const gasTex = CLUSTERS.map((c) => nebulaTex(c.rgb, 1.05));
    const bgTexA = nebulaTex([52, 92, 168], 0.8);
    const bgTexB = nebulaTex([96, 64, 150], 0.72);
    const bgTexC = nebulaTex([30, 110, 128], 0.7);

    /* ---- points along curved filament arms inside each cluster ---- */
    const pts: Pt[] = [];
    const edges: [number, number, number, number][] = []; // a, b, cluster, bow
    const coreStrands: [number, number][] = []; // point, cluster
    CLUSTERS.forEach((c, ci) => {
      const base = pts.length, N = 230;
      const arms = Array.from({ length: 4 }, () => ({
        a: rnd() * 6.28, len: 0.55 + rnd() * 0.75,
        curve: (rnd() - 0.5) * 1.5, z: (rnd() - 0.5) * 0.7,
      }));
      for (let i = 0; i < N; i++) {
        const arm = arms[i % 4], t = Math.pow(rnd(), 0.72);
        const ang = arm.a + arm.curve * t, rad = t * arm.len * c.radius * 1.55;
        const spread = 0.035 + t * c.radius * 0.34;
        pts.push({
          x: c.pos[0] + Math.cos(ang) * rad + gauss() * spread,
          y: c.pos[1] + Math.sin(ang) * rad * 0.78 + gauss() * spread,
          z: c.pos[2] + arm.z * t * c.radius + gauss() * spread * 1.15,
          ci, s: 0.28 + Math.pow(rnd(), 3.2) * 1.25, tw: rnd() * 6.28,
          white: Math.pow(rnd(), 1.6), ph: rnd() * 6.28, ph2: rnd() * 6.28,
          sp: 0.35 + rnd() * 0.85, amp: 0.018 + rnd() * 0.05, trav: rnd() < 0.09,
        });
      }
      for (let i = 0; i < N; i++) {
        const a = pts[base + i], d: [number, number][] = [];
        for (let j = 0; j < N; j++) {
          if (i === j) continue;
          const b = pts[base + j];
          d.push([(a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2, j]);
        }
        d.sort((m, n) => m[0] - n[0]);
        for (let k = 0; k < 2; k++) {
          if (d[k][0] < 0.06 && rnd() < 0.92) {
            edges.push([base + i, base + d[k][1], ci, (rnd() - 0.5) * 0.55]);
          }
        }
      }
      // Only a few strands reach the core, drawn straight (below).
      for (let i = 0; i < 3; i++) coreStrands.push([base + Math.floor(rnd() * N), ci]);
    });

    const stars = Array.from({ length: 520 }, () => ({
      x: rnd(), y: rnd(), s: 0.25 + Math.pow(rnd(), 3.4) * 1.35, w: rnd(), tw: rnd() * 6.28,
    }));
    const bokeh = Array.from({ length: 16 }, () => ({
      x: rnd(), y: rnd(), r: 14 + rnd() * 46, a: 0.012 + rnd() * 0.03,
      rgb: ['150,190,255', '255,225,190', '170,150,255'][Math.floor(rnd() * 3)],
    }));
    // Film grain tile.
    const grain = document.createElement('canvas');
    grain.width = grain.height = 140;
    {
      const g = grain.getContext('2d')!;
      const img = g.createImageData(140, 140);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 110 + rnd() * 145;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }
    const grainPattern = ctx.createPattern(grain, 'repeat');

    const glowSprite = (rgb: string) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d')!;
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.18, `rgba(${rgb},.8)`);
      gr.addColorStop(0.55, `rgba(${rgb},.16)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      return c;
    };
    const sprites = CLUSTERS.map((c) => glowSprite(c.rgb.join(',')));
    const coreSprite = glowSprite('255,228,178');

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const v = view.current;
    let raf = 0, last = 0, t = 0, ringT = 0;

    const proj = (x: number, y: number, z: number, W: number, H: number): [number, number, number] => {
      const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
      const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
      const X = x * cy - z * sy;
      let Z = x * sy + z * cy;
      const Y = y * cp - Z * sp;
      Z = y * sp + Z * cp;
      const s = Math.min(W, H) * 0.255;
      return [W * CORE_X + X * s, H * CORE_Y - Y * s, Z];
    };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // ~30fps is plenty on a phone and leaves the chip for the model/voice.
      if (now - last < 32) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const speed = reduced.matches ? 0.25 : 1;
      t += dt * speed;
      ringT += dt * speed * (phaseRef.current === 'thinking' ? 1.6 : 1);

      const r = cv.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) {
        cv.width = Math.round(r.width * dpr);
        cv.height = Math.round(r.height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = r.width, H = r.height, k = W / 430;

      const bg = ctx.createRadialGradient(W * CORE_X, H * CORE_Y, 10, W * CORE_X, H * CORE_Y, H * 0.88);
      bg.addColorStop(0, '#13294e');
      bg.addColorStop(0.45, '#07142a');
      bg.addColorStop(0.78, '#030918');
      bg.addColorStop(1, '#01030a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = 'screen';
      // Large, slow, photographic background gas.
      ctx.globalAlpha = 0.27;
      ctx.drawImage(bgTexA, -W * 0.55 + Math.sin(t * 0.04) * 10, -H * 0.08, W * 1.9, W * 1.9);
      ctx.globalAlpha = 0.22;
      ctx.drawImage(bgTexB, W * 0.18, H * 0.16, W * 1.65, W * 1.65);
      ctx.globalAlpha = 0.2;
      ctx.drawImage(bgTexC, -W * 0.3, H * 0.38, W * 1.5, W * 1.5);
      ctx.globalAlpha = 1;
      for (const s of stars) {
        const a = 0.14 + 0.6 * Math.abs(Math.sin(t * 0.55 + s.tw));
        ctx.fillStyle = s.w > 0.82 ? `rgba(255,234,205,${a})` : `rgba(196,224,255,${a})`;
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.s, 0, 7);
        ctx.fill();
      }

      if (!v.drag) {
        if (!v.interacted) {
          v.yaw = 0.35 + Math.sin(t * 0.12) * 0.045;
          v.pitch = -0.16 + Math.sin(t * 0.09) * 0.02;
        } else {
          v.yaw += v.vy; v.pitch += v.vp; v.vp *= 0.95; v.vy *= 0.95;
        }
      }
      v.pulse *= 0.962;
      const core = proj(0, 0, 0, W, H);

      // Glowing dots wander here and there inside every cluster (smoke stays).
      const P = pts.map((pt) => {
        const a = pt.amp * (pt.trav ? 2.6 : 1);
        return proj(
          pt.x + Math.sin(t * pt.sp + pt.ph) * a,
          pt.y + Math.cos(t * pt.sp * 0.83 + pt.ph2) * a * 0.8,
          pt.z + Math.sin(t * pt.sp * 0.61 + pt.ph + pt.ph2) * a * 0.7,
          W, H,
        );
      });

      // Cluster gas clouds, back-to-front, sized/faded by depth.
      const clOrder = CLUSTERS
        .map((c, i) => ({ q: proj(c.pos[0], c.pos[1], c.pos[2], W, H), i }))
        .sort((a, b) => b.q[2] - a.q[2]);
      for (const { q, i } of clOrder) {
        const depth = Math.max(0, Math.min(1, 0.68 - q[2] * 0.32));
        const size = Math.min(W, H) * (1.02 - depth * 0.18);
        ctx.save();
        ctx.translate(q[0], q[1]);
        ctx.rotate(CLUSTERS[i].tilt + v.yaw * 0.22);
        ctx.globalAlpha = 0.26 + 0.34 * depth;
        ctx.drawImage(gasTex[i], -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Moving dots connected by a single solid line, slightly thicker —
      // no dotted lines. A soft under-stroke gives the line its glow.
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.setLineDash([]);
      const sorted = edges
        .map((e) => ({ z: (P[e[0]][2] + P[e[1]][2]) / 2, e }))
        .sort((a, b) => b.z - a.z);
      for (const { e } of sorted) {
        const a = P[e[0]], b = P[e[1]], rgb = CLUSTERS[e[2]].rgb.join(',');
        const depth = Math.max(0, Math.min(1, 0.64 - a[2] * 0.3));
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const cxp = mx - dy * e[3] * 0.65, cyp = my + dx * e[3] * 0.65;
        ctx.strokeStyle = `rgba(${rgb},${0.035 + 0.07 * depth})`;
        ctx.lineWidth = 2.6 * k;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cxp, cyp, b[0], b[1]); ctx.stroke();
        ctx.strokeStyle = `rgba(${rgb},${0.1 + 0.3 * depth})`;
        ctx.lineWidth = 1.05 * k;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cxp, cyp, b[0], b[1]); ctx.stroke();
      }

      // Core connecting lines: straight, single solid line, no curve.
      for (const [pi, ci] of coreStrands) {
        const a = P[pi], rgb = CLUSTERS[ci].rgb.join(',');
        const gr = ctx.createLinearGradient(a[0], a[1], core[0], core[1]);
        gr.addColorStop(0, `rgba(${rgb},.28)`);
        gr.addColorStop(0.72, `rgba(${rgb},.12)`);
        gr.addColorStop(1, 'rgba(255,238,205,.05)');
        ctx.strokeStyle = gr;
        ctx.lineWidth = 1.05 * k;
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(core[0], core[1]); ctx.stroke();
      }

      // Nodes: mostly pale/white with a tint, far ones soft bokeh.
      const order = pts.map((pt, i) => ({ z: P[i][2], i, pt })).sort((a, b) => b.z - a.z);
      for (const { i, pt } of order) {
        const q = P[i];
        const depth = Math.max(0, Math.min(1, 0.68 - q[2] * 0.34));
        const tw = 0.86 + 0.14 * Math.sin(t * 1.7 + pt.tw);
        const size = pt.s * (2.5 - depth * 1.25) * (1 + v.pulse * 0.22) * (pt.trav ? 1.9 : 1) * k;
        ctx.globalAlpha = Math.min(1, (0.22 + 0.85 * depth) * tw * (pt.trav ? 1.35 : 1));
        if (pt.trav) {
          const a = pt.amp * 2.6, tb = t - 0.55;
          const qb = proj(
            pt.x + Math.sin(tb * pt.sp + pt.ph) * a,
            pt.y + Math.cos(tb * pt.sp * 0.83 + pt.ph2) * a * 0.8,
            pt.z + Math.sin(tb * pt.sp * 0.61 + pt.ph + pt.ph2) * a * 0.7,
            W, H,
          );
          const gr = ctx.createLinearGradient(qb[0], qb[1], q[0], q[1]);
          gr.addColorStop(0, `rgba(${CLUSTERS[pt.ci].rgb},0)`);
          gr.addColorStop(1, `rgba(${CLUSTERS[pt.ci].rgb},${0.22 * depth})`);
          ctx.strokeStyle = gr;
          ctx.lineWidth = 1.05 * k;
          ctx.beginPath(); ctx.moveTo(qb[0], qb[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        }
        ctx.drawImage(sprites[pt.ci], q[0] - size * 2.6, q[1] - size * 2.6, size * 5.2, size * 5.2);
        if (pt.white > 0.9 && depth > 0.55) {
          const L = size * 4.2;
          ctx.globalAlpha = (pt.white - 0.9) * 3.2 * depth * tw;
          ctx.strokeStyle = 'rgba(235,245,255,.8)';
          ctx.lineWidth = 0.7 * k;
          ctx.beginPath();
          ctx.moveTo(q[0] - L, q[1]); ctx.lineTo(q[0] + L, q[1]);
          ctx.moveTo(q[0], q[1] - L * 0.72); ctx.lineTo(q[0], q[1] + L * 0.72);
          ctx.stroke();
        }
        if (pt.white > 0.55) {
          ctx.globalAlpha = (pt.white - 0.55) * 1.5 * depth * tw;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(q[0], q[1], Math.max(0.4 * k, pt.s * 0.72 * depth * k), 0, 7);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Three rotating layers around the core, geometry matched to the still:
      // two full SOLID ellipse rings, each with a SINGLE rotating dot on it,
      // and one older-style ring of glowing green dots circling (no line).
      // Ellipse tilt/radii stay fixed like the still; the dots travel round.
      ctx.setLineDash([]);
      const solidRings: [number, number, number, number, string, number, number][] = [
        // radius(W), tilt, squash, speed, rgb, sprite index, phase
        [0.319, 0.32, 0.47, 0.55, '170,228,255', 0, 1.05],
        [0.43, 0.74, 0.39, -0.38, '205,180,255', 5, 1.36],
      ];
      for (const [rr, tilt, squash, sp, rgb, si, phase] of solidRings) {
        const Rr = W * rr, rot = ringT * sp + phase;
        ctx.save();
        ctx.translate(core[0], core[1]);
        ctx.rotate(tilt);
        ctx.scale(1, squash);
        for (let seg = 0; seg < 160; seg++) {
          const a0 = (seg / 160) * 6.283, a1 = ((seg + 1.6) / 160) * 6.283;
          const front = 0.5 + 0.5 * Math.sin((a0 + a1) / 2); // lower half in front, brighter
          ctx.globalAlpha = 0.1 + 0.16 * front;
          ctx.strokeStyle = `rgba(${rgb},.55)`;
          ctx.lineWidth = ((3.4 + 1.8 * front) * k) / squash;
          ctx.beginPath(); ctx.arc(0, 0, Rr, a0, a1); ctx.stroke();
          ctx.globalAlpha = 0.34 + 0.62 * front;
          ctx.strokeStyle = `rgba(${rgb},.95)`;
          ctx.lineWidth = ((1.05 + 0.5 * front) * k) / squash;
          ctx.beginPath(); ctx.arc(0, 0, Rr, a0, a1); ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
        // Single rotating dot, drawn un-squashed so it stays a clear round dot.
        const ex = Math.cos(rot) * Rr, ey = Math.sin(rot) * Rr * squash;
        const bx = core[0] + ex * Math.cos(tilt) - ey * Math.sin(tilt);
        const by = core[1] + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        const dotR = W * 0.0145;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(sprites[si], bx - dotR * 3.4, by - dotR * 3.4, dotR * 6.8, dotR * 6.8);
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(${rgb},.98)`;
        ctx.beginPath(); ctx.arc(bx, by, dotR, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.97)';
        ctx.beginPath(); ctx.arc(bx, by, dotR * 0.48, 0, 7); ctx.fill();
      }
      // Older green rotating dots ring — clear glowing dots circling, no line.
      {
        const rr = 0.535, tilt = 0.84, squash = 0.23, sp = 0.9, count = 56;
        const Rr = W * rr, rot = ringT * sp, dotR = W * 0.0095;
        for (let j = 0; j < count; j++) {
          const a = rot + (j / count) * 6.283;
          const ex = Math.cos(a) * Rr, ey = Math.sin(a) * Rr * squash;
          const bx = core[0] + ex * Math.cos(tilt) - ey * Math.sin(tilt);
          const by = core[1] + ex * Math.sin(tilt) + ey * Math.cos(tilt);
          const tw = 0.78 + 0.22 * Math.sin(j * 1.7 + t * 1.3);
          const front = 0.5 + 0.5 * Math.sin(a);
          const dr = dotR * (0.7 + 0.45 * front), al = (0.38 + 0.62 * front) * tw;
          ctx.globalAlpha = 0.55 * al;
          ctx.drawImage(sprites[3], bx - dr * 3.2, by - dr * 3.2, dr * 6.4, dr * 6.4);
          ctx.globalAlpha = al;
          ctx.fillStyle = 'rgba(165,255,215,.98)';
          ctx.beginPath(); ctx.arc(bx, by, dr, 0, 7); ctx.fill();
          ctx.globalAlpha = 0.95 * al;
          ctx.fillStyle = 'rgba(255,255,255,.95)';
          ctx.beginPath(); ctx.arc(bx, by, dr * 0.45, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Core: soft photographic bloom, no hard disc. It breathes, swells on a
      // tap pulse, and sits a little larger while listening.
      const live = phaseRef.current === 'listening' || phaseRef.current === 'speaking' ? 0.14 : 0;
      const breathe = 1 + Math.sin(t * 1.7) * 0.03 + v.pulse * 0.5 + live;
      const R = W * 0.031 * breathe;
      for (const [rr, a] of [[R * 8.5, 0.08], [R * 5, 0.15], [R * 2.8, 0.26], [R * 1.5, 0.38]] as const) {
        ctx.globalAlpha = a;
        ctx.drawImage(coreSprite, core[0] - rr, core[1] - rr, rr * 2, rr * 2);
      }
      ctx.globalAlpha = 1;
      const flare = ctx.createLinearGradient(core[0] - R * 2.6, core[1], core[0] + R * 2.6, core[1]);
      flare.addColorStop(0, 'rgba(255,240,212,0)');
      flare.addColorStop(0.5, 'rgba(255,246,224,.13)');
      flare.addColorStop(1, 'rgba(255,240,212,0)');
      ctx.fillStyle = flare;
      ctx.fillRect(core[0] - R * 2.6, core[1] - 0.7, R * 5.2, 1.4);
      ctx.globalAlpha = 0.08;
      ctx.strokeStyle = 'rgba(140,220,255,.8)';
      ctx.lineWidth = 1.1 * k;
      ctx.beginPath(); ctx.arc(core[0] - R * 0.06, core[1], R * 1.02, 0, 7); ctx.stroke();
      ctx.globalAlpha = 0.06;
      ctx.strokeStyle = 'rgba(255,170,210,.8)';
      ctx.beginPath(); ctx.arc(core[0] + R * 0.06, core[1], R * 1.02, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
      const cg = ctx.createRadialGradient(core[0], core[1], 0, core[0], core[1], R * 1.35);
      cg.addColorStop(0, 'rgba(255,255,255,1)');
      cg.addColorStop(0.34, 'rgba(255,248,224,.99)');
      cg.addColorStop(0.58, 'rgba(255,236,196,.94)');
      cg.addColorStop(0.76, 'rgba(255,224,170,.55)');
      cg.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(core[0], core[1], R * 1.35, 0, 7); ctx.fill();
      const cg2 = ctx.createRadialGradient(core[0], core[1], 0, core[0], core[1], R * 0.52);
      cg2.addColorStop(0, 'rgba(255,255,255,1)');
      cg2.addColorStop(0.75, 'rgba(255,252,240,.96)');
      cg2.addColorStop(1, 'rgba(255,248,224,0)');
      ctx.fillStyle = cg2;
      ctx.beginPath(); ctx.arc(core[0], core[1], R * 0.52, 0, 7); ctx.fill();

      // Foreground depth: faint out-of-focus dust + film grain.
      ctx.globalCompositeOperation = 'screen';
      for (const b of bokeh) {
        const gr = ctx.createRadialGradient(b.x * W, b.y * H, 0, b.x * W, b.y * H, b.r);
        gr.addColorStop(0, `rgba(${b.rgb},${b.a})`);
        gr.addColorStop(1, `rgba(${b.rgb},0)`);
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(b.x * W, b.y * H, b.r, 0, 7); ctx.fill();
      }
      if (grainPattern) {
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = 0.034;
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // Labels ride their clusters (slightly outside them), clamped on screen.
      CLUSTERS.forEach((c, i) => {
        const el = labelRefs.current[i];
        if (!el) return;
        const q = proj(c.pos[0] * 1.16, c.pos[1] * 1.16, c.pos[2] * 1.16, W, H);
        el.style.left = `${Math.max(W * 0.14, Math.min(W * 0.86, q[0]))}px`;
        el.style.top = `${Math.max(H * 0.13, Math.min(H * 0.8, q[1]))}px`;
        el.style.opacity = `${Math.max(0.34, Math.min(1, 0.94 - q[2] * 0.38))}`;
        const sc = 0.96 + Math.max(0, 0.18 - q[2] * 0.09);
        el.style.transform = `translate(-50%,-50%) scale(${sc})`;
      });
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const v = view.current;
  return (
    <div
      className="na"
      role="button"
      tabIndex={0}
      aria-label={p.phase === 'idle' ? 'Nebula core. Tap to start talking, drag to rotate'
        : p.phase === 'listening' ? 'Nebula core. Tap to stop listening, drag to rotate' : 'Nebula core. Tap to interrupt, drag to rotate'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); v.pulse = 1; tapRef.current(); }
      }}
      onPointerDown={(e) => {
        v.drag = true; v.interacted = true; v.moved = 0;
        v.lx = e.clientX; v.ly = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!v.drag) return;
        const dx = e.clientX - v.lx, dy = e.clientY - v.ly;
        v.moved += Math.abs(dx) + Math.abs(dy);
        v.yaw += dx * 0.0075;
        v.pitch = Math.max(-1.05, Math.min(1.05, v.pitch + dy * 0.0055));
        v.vy = dx * 0.0005; v.vp = dy * 0.00032;
        v.lx = e.clientX; v.ly = e.clientY;
      }}
      onPointerUp={() => {
        v.drag = false;
        if (v.moved < 8) { v.pulse = 1; tapRef.current(); } // tap: pulse + listening
      }}
      onPointerCancel={() => { v.drag = false; }}
    >
      <style>{CSS}</style>
      <canvas ref={canvasRef} className="na-canvas" aria-hidden />
      <div className="na-vignette" aria-hidden />
      <div className="na-labels" aria-hidden>
        {CLUSTERS.map((c, i) => (
          <div
            key={c.name}
            ref={(el) => { labelRefs.current[i] = el; }}
            className="na-label"
            style={{ borderColor: `rgba(${c.rgb.join(',')},.75)`, left: '50%', top: '45.5%', opacity: 0 }}
          >
            <span className="na-dot" style={{ background: `rgb(${c.rgb.join(',')})`, boxShadow: `0 0 7px rgb(${c.rgb.join(',')})` }} />
            <div className="na-name" style={{ color: `rgb(${c.rgb.join(',')})` }}>{c.name}</div>
            <div className="na-sub">{c.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const CSS = `
.na{position:absolute;inset:0;overflow:hidden;background:#02040c;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}
.na:active{cursor:grabbing}
.na:focus-visible{outline:2px solid rgba(160,220,255,.8);outline-offset:-2px}
.na-canvas{position:absolute;inset:0;width:100%;height:100%}
.na-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45.5%,transparent 46%,rgba(0,0,4,.62) 100%)}
.na-labels{position:absolute;inset:0;pointer-events:none}
.na-label{position:absolute;transform:translate(-50%,-50%);border:1px solid;border-radius:8px;padding:5px 10px 6px 18px;line-height:1.18;text-align:left;white-space:nowrap;
  background:linear-gradient(120deg,rgba(10,20,38,.88),rgba(6,14,28,.88));backdrop-filter:blur(9px);
  box-shadow:0 8px 24px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.14);will-change:left,top,transform,opacity}
.na-dot{position:absolute;left:7px;top:10px;width:5px;height:5px;border-radius:50%}
.na-name{font-size:clamp(10px,2.6vw,12px);font-weight:800;letter-spacing:.14em}
.na-sub{font-size:clamp(9px,2.35vw,11px);color:rgba(220,236,248,.95);margin-top:1px}
`;
