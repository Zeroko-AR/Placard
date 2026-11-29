// Cuerpo 3D ajustado a las medidas. Todo se calcula en el celu: las medidas no salen del teléfono.
// Datos base: MakeHuman / MPFB2 (CC0). Unidades internas: decímetros (como MakeHuman).

export async function cargarDatos(url = "cuerpo/") {
  const meta = await (await fetch(url + "cuerpo.json")).json();
  const buf = await (await fetch(url + "cuerpo.bin")).arrayBuffer();
  const tipos = { "<f4": Float32Array, "<u2": Uint16Array, "<i2": Int16Array, "|u1": Uint8Array };
  const b = {};
  for (const [k, [off, t, shape]] of Object.entries(meta.bloques)) {
    const n = shape.reduce((a, x) => a * x, 1);
    b[k] = new tipos[t](buf, off, n);
  }
  return { meta, b };
}

const PARAMS = ["peso", "busto", "cintura", "cadera", "hombros", "pierna", "panza"];

export function construir(d, p) {
  const { b, meta } = d, S = meta.escala;
  const V = Float32Array.from(b.base);
  const peso = p.peso || 0;
  if (peso) {
    const D = b[peso > 0 ? "d:peso+" : "d:peso-"], w = Math.abs(peso) * S;
    for (let i = 0; i < V.length; i++) V[i] += w * D[i];
  }
  for (const k of PARAMS.slice(1)) {
    const v = p[k] || 0;
    if (!v) continue;
    const s = v > 0 ? "+" : "-", I = b["si:" + k + s], D = b["sd:" + k + s], w = Math.abs(v) * S;
    for (let j = 0; j < I.length; j++) {
      const i = I[j] * 3;
      V[i] += w * D[j * 3]; V[i + 1] += w * D[j * 3 + 1]; V[i + 2] += w * D[j * 3 + 2];
    }
  }
  return V;
}

export function junta(d, V, nombre) {
  const idx = d.meta.juntas[nombre]; const c = [0, 0, 0];
  for (const i of idx) { c[0] += V[i * 3]; c[1] += V[i * 3 + 1]; c[2] += V[i * 3 + 2]; }
  return c.map(x => x / idx.length);
}

function perimetroEnvolvente(pts) {
  if (pts.length < 3) return 0;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cr(hi.at(-2), hi.at(-1), p) <= 0) hi.pop(); hi.push(p); }
  const h = lo.slice(0, -1).concat(hi.slice(0, -1));
  let s = 0;
  for (let i = 0; i < h.length; i++) { const a = h[i], c = h[(i + 1) % h.length]; s += Math.hypot(a[0] - c[0], a[1] - c[1]); }
  return s;
}

// Mide el cuerpo como lo haría un centímetro (contorno = envolvente del corte horizontal).
export function medir(d, V) {
  const nb = d.meta.nb;
  let top = -1e9, floor = 1e9;
  for (let i = 0; i < nb; i++) { const y = V[i * 3 + 1]; if (y > top) top = y; if (y < floor) floor = y; }
  const sh = junta(d, V, "joint-l-shoulder"), pel = junta(d, V, "joint-pelvis"), L = sh[1] - pel[1];
  const xs = Math.abs(sh[0]) * 0.92;
  const corte = (y, xlim) => {
    const pts = [];
    for (let i = 0; i < nb; i++) {
      if (Math.abs(V[i * 3 + 1] - y) < 0.06 && Math.abs(V[i * 3]) < xlim) pts.push([V[i * 3], V[i * 3 + 2]]);
    }
    return perimetroEnvolvente(pts);
  };
  const rango = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  const pecho = Math.max(...rango(.6, .82, 12).map(f => corte(pel[1] + f * L, xs)));
  const cintura = corte(pel[1] + 0.30 * L, xs);
  const cadera = Math.max(...rango(-.35, .1, 12).map(f => corte(pel[1] + f * L, xs * 1.2)));
  let xmin = 1e9, xmax = -1e9, crotch = 1e9;
  for (let i = 0; i < nb; i++) {
    const x = V[i * 3], y = V[i * 3 + 1];
    if (Math.abs(y - (sh[1] + 0.25)) < 0.15 && Math.abs(x) < Math.abs(sh[0]) * 1.25) { if (x < xmin) xmin = x; if (x > xmax) xmax = x; }
    if (Math.abs(x) < 0.04 && y < pel[1] && y > pel[1] - 3 && y < crotch) crotch = y;
  }
  return { altura: top - floor, pecho, cintura, cadera, hombros: (xmax - xmin) * 1.12, entrepierna: crotch - floor };
}

// Busca los parámetros que mejor reproducen las medidas (en cm). Devuelve vértices en metros, pies en el piso.
export function ajustar(d, medidasCm) {
  const MED = ["pecho", "cintura", "cadera", "hombros", "entrepierna"];
  const PESOS = { pecho: 1, cintura: 1, cadera: 1, hombros: 0.7, entrepierna: 0.3 };
  const altura = (medidasCm.altura || 175) / 10;
  const usadas = MED.filter(k => medidasCm[k] > 0);
  let x = { peso: 0, busto: 0, cintura: 0, cadera: 0, hombros: 0, pierna: 0, panza: 0 };
  const evalua = p => { const m = medir(d, construir(d, p)); const s = altura / m.altura; return usadas.map(k => m[k] * s * 10); };
  if (usadas.length) {
    const meta = usadas.map(k => medidasCm[k]), w = usadas.map(k => PESOS[k]);
    let mejor = { x: { ...x }, err: Infinity };
    for (let it = 0; it < 8; it++) {
      const f0 = evalua(x), r = f0.map((v, i) => v - meta[i]);
      const err = r.reduce((a, v, i) => a + w[i] * v * v, 0);
      if (err < mejor.err) mejor = { x: { ...x }, err };
      const J = PARAMS.map(k => { const xp = { ...x, [k]: Math.min(1, x[k] + 0.05) }; const h = xp[k] - x[k] || -0.05; if (h < 0) xp[k] = x[k] + h; return evalua(xp).map((v, i) => (v - f0[i]) / h); });
      // (JᵀWJ + λI) dx = -JᵀWr
      const n = PARAMS.length, A = Array.from({ length: n }, () => new Array(n).fill(0)), g = new Array(n).fill(0);
      for (let a = 0; a < n; a++) { for (let c = 0; c < n; c++) for (let i = 0; i < r.length; i++) A[a][c] += J[a][i] * w[i] * J[c][i]; A[a][a] += 2; for (let i = 0; i < r.length; i++) g[a] -= J[a][i] * w[i] * r[i]; }
      const dx = resolver(A, g);
      PARAMS.forEach((k, i) => x[k] = Math.max(-1, Math.min(1, x[k] + dx[i])));
    }
    const f0 = evalua(x), err = f0.reduce((a, v, i) => a + w[i] * (v - meta[i]) ** 2, 0);
    if (err > mejor.err) x = mejor.x;
  }
  const Va = construir(d, x);
  const m = medir(d, Va), s = altura / m.altura;
  let V = posarBrazos(d, Va);
  let floor = 1e9;
  for (let i = 0; i < d.meta.nb; i++) floor = Math.min(floor, V[i * 3 + 1]);
  const aMetros = A => { for (let i = 0; i < A.length; i += 3) { A[i] *= s / 10; A[i + 1] = (A[i + 1] - floor) * s / 10; A[i + 2] *= s / 10; } };
  aMetros(V); aMetros(Va);
  const fin = medir(d, V.map(v => v * 10));
  // V: pose final (brazos abajo). Va: pose "A" (brazos abiertos), sirve para proyectar las fotos de la ropa.
  return { V, Va, params: x, logrado: Object.fromEntries(Object.entries(fin).map(([k, v]) => [k, Math.round(v * 10)])) };
}

function resolver(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

// Baja los brazos de la pose "A" a una pose natural, separados unos grados del cuerpo.
export function posarBrazos(d, V, separacion = 12) {
  V = Float32Array.from(V);
  for (const [lado, sg] of [["l", 1], ["r", -1]]) {
    const sh = junta(d, V, `joint-${lado}-shoulder`), el = junta(d, V, `joint-${lado}-elbow`);
    const actual = Math.atan2(el[1] - sh[1], Math.abs(el[0] - sh[0])) * 180 / Math.PI;
    const ang = ((-(90 - separacion)) - actual) * Math.PI / 180 * sg;
    const c = Math.cos(ang), s = Math.sin(ang), W = d.b["brazo:" + lado];
    for (let i = 0; i < W.length; i++) {
      if (!W[i]) continue;
      const w = W[i] / 255, px = V[i * 3] - sh[0], py = V[i * 3 + 1] - sh[1];
      V[i * 3] += w * (c * px - s * py + sh[0] - V[i * 3]);
      V[i * 3 + 1] += w * (s * px + c * py + sh[1] - V[i * 3 + 1]);
    }
  }
  return V;
}
