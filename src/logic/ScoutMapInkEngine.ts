import L from 'leaflet';

export type ProceduralInkType = 'relief' | 'forest' | 'water';

export interface InkBBox {
  s: number;
  w: number;
  n: number;
  e: number;
}

export interface ReliefData {
  g: Array<[number, number, number, 0 | 1]>;
  zmin: number;
  zmax: number;
}

export interface ForestData {
  g: Array<[number, number, 0 | 1, number]>;
}

export interface WaterData {
  l: Array<{ p: 0 | 1; c: Array<[number, number]> }>;
  a: Array<Array<[number, number]>>;
}

export type ProceduralInkData = ReliefData | ForestData | WaterData;

export const PROCEDURAL_AREA_CAPS: Record<ProceduralInkType, number> = {
  relief: 250,
  forest: 64,
  water: 250,
};

const GP = 'https://data.geopf.fr';

function rng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

function r5(x: number): number {
  return Math.round(x * 1e5) / 1e5;
}

export function computeBBoxAreaKm2(b: InkBBox): { w: number; h: number; a: number } {
  const lat = (b.s + b.n) / 2;
  const w = (b.e - b.w) * 111.32 * Math.cos((lat * Math.PI) / 180);
  const h = (b.n - b.s) * 110.54;
  return { w: Math.abs(w), h: Math.abs(h), a: Math.abs(w * h) };
}

function inRing(x: number, y: number, ring: number[][]): boolean {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      ins = !ins;
    }
  }
  return ins;
}

function inPoly(x: number, y: number, poly: number[][][]): boolean {
  if (!inRing(x, y, poly[0])) return false;
  for (let h = 1; h < poly.length; h++) {
    if (inRing(x, y, poly[h])) return false;
  }
  return true;
}

function polyArea(poly: number[][][], lat: number): number {
  const r = poly[0];
  let a = 0;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110540;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    a += r[j][0] * kx * (r[i][1] * ky) - r[i][0] * kx * (r[j][1] * ky);
  }
  return Math.abs(a / 2);
}

function dp(pts: number[][], tol: number): number[][] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  const st: Array<[number, number]> = [[0, pts.length - 1]];
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  while (st.length) {
    const s = st.pop()!;
    const a = pts[s[0]];
    const b = pts[s[1]];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    let md = 0;
    let mi = -1;
    for (let i = s[0] + 1; i < s[1]; i++) {
      const p = pts[i];
      const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
      const ex = a[0] + t * dx - p[0];
      const ey = a[1] + t * dy - p[1];
      const d = ex * ex + ey * ey;
      if (d > md) {
        md = d;
        mi = i;
      }
    }
    if (md > tol * tol && mi > 0) {
      keep[mi] = 1;
      st.push([s[0], mi], [mi, s[1]]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

async function getJson(url: string, signal?: AbortSignal): Promise<any> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function pool<T>(tasks: Array<() => Promise<T>>, concurrency: number): Promise<T[]> {
  const out = new Array<T>(tasks.length);
  let i = 0;
  const next = async (): Promise<void> => {
    if (i >= tasks.length) return;
    const k = i++;
    out[k] = await tasks[k]();
    return next();
  };
  await Promise.all(Array.from({ length: concurrency }, () => next()));
  return out;
}

async function wfs(
  type: string,
  cql: string | null,
  props: string,
  bbox: InkBBox | null,
  count: number,
  signal?: AbortSignal,
): Promise<any[]> {
  let u =
    `${GP}/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:${type}` +
    `&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&COUNT=${count}&PROPERTYNAME=${props}`;
  if (cql) {
    u += `&CQL_FILTER=${encodeURIComponent(cql)}`;
  } else if (bbox) {
    u += `&BBOX=${bbox.w},${bbox.s},${bbox.e},${bbox.n},EPSG:4326`;
  }
  const j = await getJson(u, signal);
  return j.features || [];
}

function polysOf(f: any): number[][][][] {
  const g = f?.geometry;
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}

export async function generateReliefData(
  b: InkBBox,
  scale = 10000,
  signal?: AbortSignal,
): Promise<ReliefData> {
  const A = computeBBoxAreaKm2(b);
  let sp = (6 * scale) / 1000;
  let cols = 10;
  let rows = 10;
  const dims = () => {
    cols = Math.max(10, Math.round((A.w * 1000) / sp));
    rows = Math.max(10, Math.round((A.h * 1000) / sp));
  };
  dims();
  while (cols * rows > 3400) {
    sp *= 1.12;
    dims();
  }

  const lats: number[] = [];
  const lons: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      lats.push(r5(b.n - ((r + 0.5) / rows) * (b.n - b.s)));
      lons.push(r5(b.w + ((c + 0.5) / cols) * (b.e - b.w)));
    }
  }

  const tasks: Array<() => Promise<number[]>> = [];
  for (let i = 0; i < lats.length; i += 300) {
    const start = i;
    tasks.push(async () => {
      const url =
        `${GP}/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${lons.slice(start, start + 300).join('|')}` +
        `&lat=${lats.slice(start, start + 300).join('|')}&resource=ign_rge_alti_wld&zonly=true`;
      const j = await getJson(url, signal);
      return j.elevations || [];
    });
  }

  const chunks = await pool(tasks, 4);
  let z: number[] = ([] as number[]).concat(...chunks);
  if (z.length !== lats.length) throw new Error('Altitudes incomplètes.');
  const ok = z.filter((v) => v > -1000).sort((a, b2) => a - b2);
  if (ok.length < z.length * 0.5) throw new Error('Pas de données d’altitude sur cette zone.');
  const mean = ok[Math.floor(ok.length / 2)];
  z = z.map((v) => (v > -1000 ? v : mean));
  const p5 = ok[Math.floor(ok.length * 0.05)];
  const p95 = ok[Math.floor(ok.length * 0.95)];
  const range = p95 - p5;
  if (range < 30) {
    throw new Error(`Terrain presque plat (${Math.round(range)} m) : pas de relief à dessiner.`);
  }

  const Z = (r: number, c: number) =>
    z[Math.max(0, Math.min(rows - 1, r)) * cols + Math.max(0, Math.min(cols - 1, c))];
  const sl = new Array<number>(z.length);
  const sa: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const gx = (Z(r, c + 1) - Z(r, c - 1)) / 2;
      const gy = (Z(r + 1, c) - Z(r - 1, c)) / 2;
      const s = Math.sqrt(gx * gx + gy * gy);
      sl[r * cols + c] = s;
      sa.push(s);
    }
  }
  sa.sort((a, b2) => a - b2);
  const s90 = sa[Math.floor(sa.length * 0.9)] || 1;
  const big = range >= 120;
  const fa = Math.min(1, 0.35 + range / 300);
  const rnd = rng(Math.round(b.s * 1e4) ^ Math.round(b.w * 1e4));
  const g: ReliefData['g'] = [];

  for (let r2 = 0; r2 < rows; r2++) {
    for (let c2 = 0; c2 < cols; c2++) {
      const n = Math.max(0, Math.min(1, (z[r2 * cols + c2] - p5) / range));
      const sn = Math.min(1, sl[r2 * cols + c2] / s90);
      const score = 0.62 * n + 0.38 * sn;
      let kind: 0 | 1 = 0;
      let prob = 0;
      if (score > 0.6) {
        kind = big ? 1 : 0;
        prob = big ? 0.78 : 0.45;
      } else if (score > 0.4) {
        kind = 0;
        prob = Math.pow((score - 0.4) / 0.2, 1.2) * 0.55;
      }
      if (!prob || rnd() > prob) continue;
      const jr = (rnd() - 0.5) * 0.8;
      const jc = (rnd() - 0.5) * 0.8;
      g.push([
        r5(b.n - ((r2 + 0.5 + jr) / rows) * (b.n - b.s)),
        r5(b.w + ((c2 + 0.5 + jc) / cols) * (b.e - b.w)),
        Math.round(n * fa * 100) / 100,
        kind,
      ]);
    }
  }
  if (!g.length) throw new Error('Pas assez de relief marqué sur cette zone.');
  g.sort((a, b2) => b2[0] - a[0]);
  return { g, zmin: Math.round(p5), zmax: Math.round(p95) };
}

export async function generateForestData(
  b: InkBBox,
  scale = 10000,
  signal?: AbortSignal,
): Promise<ForestData> {
  const nat =
    "nature IN ('Forêt fermée de feuillus','Forêt fermée de conifères','Forêt fermée mixte','Forêt ouverte','Bois')";
  const cql = `${nat} AND BBOX(geometrie,${b.w},${b.s},${b.e},${b.n},'EPSG:4326')`;
  const fs = await wfs('zone_de_vegetation', cql, 'nature,geometrie', null, 4000, signal);
  if (!fs.length) throw new Error('Aucune forêt dans cette zone.');

  const lat0 = (b.s + b.n) / 2;
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110540;
  const polys: Array<{ p: number[][][]; t: number; a: number }> = [];
  let tot = 0;
  fs.forEach((f) => {
    const nature = String(f?.properties?.nature || '');
    const t = /conif/i.test(nature) ? 1 : /mixte/i.test(nature) ? 2 : 0;
    polysOf(f).forEach((p) => {
      const a = polyArea(p, lat0);
      if (a > 400) {
        polys.push({ p, t, a });
        tot += a;
      }
    });
  });
  if (!polys.length) throw new Error('Aucune forêt assez grande dans cette zone.');

  let sp = (4.4 * scale) / 1000;
  sp = Math.max(sp, Math.sqrt(tot / 3200) * 1.02);
  const dLat = sp / ky;
  const dLon = sp / kx;
  const rnd = rng(Math.round(b.s * 1e4) ^ 7);
  const g: ForestData['g'] = [];

  polys.forEach((o) => {
    const xs = o.p[0].map((q) => q[0]);
    const ys = o.p[0].map((q) => q[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    for (let y = y0 + dLat / 2; y < y1; y += dLat) {
      for (let x = x0 + dLon / 2; x < x1; x += dLon) {
        const px = x + (rnd() - 0.5) * dLon * 0.7;
        const py = y + (rnd() - 0.5) * dLat * 0.7;
        if (px < b.w || px > b.e || py < b.s || py > b.n) continue;
        if (inPoly(px, py, o.p)) {
          const kind: 0 | 1 = o.t === 2 ? (rnd() < 0.5 ? 0 : 1) : (o.t as 0 | 1);
          g.push([r5(py), r5(px), kind, Math.round((0.8 + rnd() * 0.4) * 100) / 100]);
        }
      }
    }
  });

  if (!g.length) throw new Error('Aucune forêt assez grande dans cette zone.');
  g.sort((a, b2) => b2[0] - a[0]);
  return { g: g.slice(0, 4200) };
}

export async function generateWaterData(
  b: InkBBox,
  scale = 10000,
  signal?: AbortSignal,
): Promise<WaterData> {
  const tol = (0.5 * scale) / 1000 / 110540;
  const [r0, r1, r2] = await Promise.all([
    wfs('troncon_hydrographique', null, 'nature,persistance,geometrie', b, 3000, signal),
    wfs('plan_d_eau', null, 'nature,geometrie', b, 300, signal),
    wfs('surface_hydrographique', null, 'nature,geometrie', b, 400, signal),
  ]);

  const lines: WaterData['l'] = [];
  const areas: WaterData['a'] = [];
  let total = 0;

  r0.forEach((f) => {
    const g = f?.geometry;
    if (!g) return;
    const parts: number[][][] =
      g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    const perm: 0 | 1 = /permanent/i.test(String(f?.properties?.persistance || '')) ? 1 : 0;
    parts.forEach((pt) => {
      const s = dp(pt, tol);
      if (s.length > 1 && total < 20000) {
        lines.push({ p: perm, c: s.map((q) => [r5(q[1]), r5(q[0])]) });
        total += s.length;
      }
    });
  });

  r1.concat(r2).forEach((f) => {
    polysOf(f).forEach((p) => {
      const s = dp(p[0], tol);
      if (s.length > 3 && total < 20000) {
        areas.push(s.map((q) => [r5(q[1]), r5(q[0])]));
        total += s.length;
      }
    });
  });

  if (!lines.length && !areas.length) {
    throw new Error('Aucun cours d’eau ni plan d’eau dans cette zone.');
  }
  return { l: lines, a: areas };
}

function drawMountain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { ink: string; fill: string; lw: number },
) {
  ctx.beginPath();
  ctx.moveTo(x - 0.5 * w, y);
  ctx.lineTo(x - 0.36 * w, y - 0.42 * h);
  ctx.lineTo(x - 0.2 * w, y - h);
  ctx.lineTo(x - 0.07 * w, y - 0.62 * h);
  ctx.lineTo(x + 0.02 * w, y - 0.52 * h);
  ctx.lineTo(x + 0.2 * w, y - 0.8 * h);
  ctx.lineTo(x + 0.34 * w, y - 0.38 * h);
  ctx.lineTo(x + 0.5 * w, y);
  ctx.quadraticCurveTo(x, y + 0.08 * h, x - 0.5 * w, y);
  ctx.closePath();
  ctx.fillStyle = o.fill;
  ctx.fill();
  ctx.strokeStyle = o.ink;
  ctx.lineWidth = o.lw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.lineWidth = Math.max(0.5, o.lw * 0.65);
  ctx.beginPath();
  const n = Math.max(3, Math.min(8, Math.round(w / 5)));
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    ctx.moveTo(x - 0.2 * w + t * 0.22 * w, y - h + t * 0.48 * h);
    ctx.lineTo(x - 0.2 * w + t * 0.22 * w + 0.07 * w, y - 0.42 * h * (1 - t * 0.3));
  }
  for (let k = 1; k <= n; k++) {
    const u = k / (n + 1);
    ctx.moveTo(x + 0.2 * w + u * 0.3 * w, y - 0.8 * h + u * 0.8 * h);
    ctx.lineTo(x + 0.2 * w + u * 0.3 * w - 0.03 * w, y - 0.1 * h * (1 - u));
  }
  ctx.stroke();
}

function drawHill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { ink: string; fill: string; lw: number },
) {
  ctx.beginPath();
  ctx.moveTo(x - 0.5 * w, y);
  ctx.bezierCurveTo(x - 0.3 * w, y - 0.9 * h, x + 0.3 * w, y - 0.9 * h, x + 0.5 * w, y);
  ctx.fillStyle = o.fill;
  ctx.fill();
  ctx.strokeStyle = o.ink;
  ctx.lineWidth = o.lw;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.lineWidth = Math.max(0.5, o.lw * 0.6);
  ctx.beginPath();
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    ctx.moveTo(x + 0.08 * w + t * 0.3 * w, y - 0.5 * h * (1 - t));
    ctx.lineTo(x + 0.08 * w + t * 0.3 * w, y - 0.08 * h);
  }
  ctx.stroke();
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  kind: 0 | 1,
  o: { ink: string; fill: string; lw: number },
) {
  ctx.strokeStyle = o.ink;
  ctx.lineWidth = o.lw;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 0.34 * w);
  ctx.stroke();

  ctx.beginPath();
  if (kind === 1) {
    ctx.moveTo(x - 0.3 * w, y - 0.28 * w);
    ctx.lineTo(x, y - w);
    ctx.lineTo(x + 0.3 * w, y - 0.28 * w);
    ctx.closePath();
  } else {
    const r = 0.27 * w;
    ctx.arc(x - 0.2 * w, y - 0.55 * w, r, Math.PI * 0.6, Math.PI * 1.7);
    ctx.arc(x, y - 0.78 * w, r, Math.PI * 1.1, Math.PI * 1.95);
    ctx.arc(x + 0.2 * w, y - 0.55 * w, r, Math.PI * 1.3, Math.PI * 0.4);
    ctx.closePath();
  }
  ctx.fillStyle = o.fill;
  ctx.fill();
  ctx.stroke();
}

export function drawProceduralInk(
  ctx: CanvasRenderingContext2D,
  map: L.Map,
  type: ProceduralInkType,
  data: ProceduralInkData,
  width: number,
  height: number,
  pad: number,
) {
  const sz = map.getSize();
  const ox = sz.x * pad;
  const oy = sz.y * pad;
  const lat0 = map.getCenter().lat;
  const mpp = (156543.03392 * Math.cos((lat0 * Math.PI) / 180)) / Math.pow(2, map.getZoom());
  const pxmm = 10000 / 1000 / mpp;
  const ink = '#3b2a14';
  const fill = 'rgba(245, 234, 208, 0.55)';
  const P = (ll: [number, number]): [number, number] => {
    const q = map.latLngToContainerPoint(L.latLng(ll[0], ll[1]));
    return [q.x + ox, q.y + oy];
  };
  const lw = Math.max(0.6, Math.min(2.4, pxmm * 0.22));

  if (type === 'relief') {
    const d = data as ReliefData;
    const o = { ink, fill, lw };
    d.g.forEach((g) => {
      const p = P([g[0], g[1]]);
      if (p[0] < -60 || p[1] < -60 || p[0] > width + 60 || p[1] > height + 60) return;
      if (g[3] === 1) {
        const wm = pxmm * 7.5 * (0.55 + 0.9 * g[2]);
        if (wm >= 3) drawMountain(ctx, p[0], p[1], wm, wm * 0.62, o);
      } else {
        const wh = pxmm * 5 * (0.6 + 0.5 * g[2]);
        if (wh >= 3) drawHill(ctx, p[0], p[1], wh, wh * 0.5, o);
      }
    });
  } else if (type === 'forest') {
    const d = data as ForestData;
    const of = { ink: '#2c4a1c', fill: 'rgba(106, 160, 76, 0.65)', lw: Math.max(0.5, lw * 0.8) };
    d.g.forEach((g) => {
      const p = P([g[0], g[1]]);
      const wt = pxmm * 3.6 * g[3];
      if (wt < 3 || p[0] < -30 || p[1] < -30 || p[0] > width + 30 || p[1] > height + 30) return;
      drawTree(ctx, p[0], p[1], wt, g[2], of);
    });
  } else if (type === 'water') {
    const d = data as WaterData;
    const blue = '#2c5d8f';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    d.a.forEach((a) => {
      ctx.beginPath();
      a.forEach((q, i) => {
        const p = P(q);
        if (i) ctx.lineTo(p[0], p[1]);
        else ctx.moveTo(p[0], p[1]);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(120,170,220,.28)';
      ctx.fill();
      ctx.strokeStyle = blue;
      ctx.lineWidth = Math.max(0.8, pxmm * 0.35);
      ctx.stroke();

      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(44,93,143,.45)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      const step = Math.max(3, pxmm * 1.1);
      for (let yy = -height; yy < height * 2; yy += step) {
        ctx.moveTo(0, yy);
        ctx.lineTo(width, yy);
      }
      ctx.stroke();
      ctx.restore();
    });

    d.l.forEach((l) => {
      ctx.beginPath();
      l.c.forEach((q, i) => {
        const p = P(q);
        if (i) ctx.lineTo(p[0], p[1]);
        else ctx.moveTo(p[0], p[1]);
      });
      ctx.strokeStyle = blue;
      ctx.lineWidth = Math.max(0.7, pxmm * (l.p ? 0.5 : 0.3));
      ctx.setLineDash(l.p ? [] : [pxmm * 1.4, pxmm * 1.1]);
      ctx.stroke();
      ctx.setLineDash([]);
    });
  }
}
