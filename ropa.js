// Moldes 3D de prendas: cada prenda es una "funda" del propio cuerpo (la zona que cubre, un poco inflada)
// pintada con la foto de frente adelante y la de espalda atrás. Las fotos se proyectan en la pose "A",
// que se parece a una prenda estirada sobre la cama.
import * as THREE from "./vendor/three.module.min.js";
import { junta } from "./cuerpo/cuerpo.js";

// Cómo es cada tipo de prenda. Fracciones relativas a la altura (H) o a los huesos.
const MOLDES = {
  remera:    { zona: "torso", manga: 0.45, ruedo: -0.015, holgura: 0.009 },
  chomba:    { zona: "torso", manga: 0.45, ruedo: -0.015, holgura: 0.009 },
  camisa:    { zona: "torso", manga: 0.95, ruedo: -0.025, holgura: 0.010 },
  musculosa: { zona: "torso", manga: 0,    ruedo: -0.015, holgura: 0.008 },
  buzo:      { zona: "torso", manga: 0.95, ruedo: -0.02, holgura: 0.016 },
  sweater:   { zona: "torso", manga: 0.95, ruedo: -0.02, holgura: 0.014 },
  campera:   { zona: "torso", manga: 0.97, ruedo: -0.025, holgura: 0.022 },
  camperon:  { zona: "torso", manga: 0.97, ruedo: -0.16, holgura: 0.026 },
  jean:      { zona: "piernas", largo: 1.0,  holgura: 0.007 },
  pantalon:  { zona: "piernas", largo: 1.0,  holgura: 0.008 },
  jogging:   { zona: "piernas", largo: 1.0,  holgura: 0.010 },
  bermuda:   { zona: "piernas", largo: 0.55, holgura: 0.010 },
  short:     { zona: "piernas", largo: 0.30, holgura: 0.010 },
  malla:     { zona: "piernas", largo: 0.25, holgura: 0.009 },
  gorra:     { zona: "cabeza", holgura: 0.010 },
  gorro:     { zona: "cabeza", holgura: 0.012 },
  sombrero:  { zona: "cabeza", holgura: 0.014 },
  zapatillas:{ zona: "calzado", holgura: 0.010 },
  ojotas:    { zona: "calzado", holgura: 0.004 },
  sandalias: { zona: "calzado", holgura: 0.006 },
  borcegos:  { zona: "calzado", holgura: 0.012, caña: 0.05 },
  zapatos:   { zona: "calzado", holgura: 0.008 },
};

// Qué vértices del cuerpo cubre la prenda (en pose "A").
function cubre(d, Va, molde) {
  const nb = d.meta.nb, en = new Uint8Array(nb);
  const J = n => junta(d, Va, n);
  let top = 0; for (let i = 1; i < nb * 3; i += 3) top = Math.max(top, Va[i]);
  const H = top;
  const pel = J("joint-pelvis"), cue = J("joint-neck"), cab = J("joint-head");
  const lados = ["l", "r"].map(l => ({ l, sh: J(`joint-${l}-shoulder`), ma: J(`joint-${l}-hand`), ro: J(`joint-${l}-knee`), to: J(`joint-${l}-ankle`) }));
  const bL = d.b["brazo:l"], bR = d.b["brazo:r"];
  for (let i = 0; i < nb; i++) {
    const x = Va[i * 3], y = Va[i * 3 + 1], z = Va[i * 3 + 2];
    const wb = Math.max(bL[i], bR[i]) / 255;
    const lado = lados[x > 0 ? 0 : 1];
    // posición a lo largo del brazo: 0 en el hombro, 1 en la muñeca
    const ax = lado.ma[0] - lado.sh[0], ay = lado.ma[1] - lado.sh[1], az = lado.ma[2] - lado.sh[2];
    const tBrazo = ((x - lado.sh[0]) * ax + (y - lado.sh[1]) * ay + (z - lado.sh[2]) * az) / (ax * ax + ay * ay + az * az);
    let si = false;
    if (molde.zona === "torso") {
      const escote = cue[1] - 0.012 * H + Math.abs(x) * 0.35;   // escote redondo
      const ruedo = pel[1] + molde.ruedo * H;
      if (y > ruedo && y < escote) si = wb < 0.5 ? true : tBrazo < molde.manga;
      if (molde.manga === 0 && wb > 0.25) si = false;
    } else if (molde.zona === "piernas") {
      const cintura = pel[1] + 0.035 * H;
      const rodilla = lado.ro[1], tobillo = lado.to[1] + 0.02 * H;
      const fin = molde.largo >= 1 ? tobillo : rodilla + (1 - molde.largo) * (pel[1] - rodilla) * 0.9 - (molde.largo > 0.5 ? 0.03 * H : 0);
      si = wb < 0.2 && y < cintura && y > fin;
    } else if (molde.zona === "cabeza") {
      si = y > cab[1] + 0.42 * (top - cab[1]) && wb < 0.1;
    } else if (molde.zona === "calzado") {
      si = y < lado.to[1] + (molde.caña || 0.012) * H && wb < 0.1;
    }
    en[i] = si ? 1 : 0;
  }
  return en;
}

// Rellena los píxeles transparentes con el color de los vecinos, para que no queden agujeros.
function rellenar(img, tam = 384) {
  const c = document.createElement("canvas");
  const k = tam / Math.max(img.width, img.height);
  c.width = Math.max(2, Math.round(img.width * k)); c.height = Math.max(2, Math.round(img.height * k));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const w = c.width, h = c.height, im = ctx.getImageData(0, 0, w, h), p = im.data;
  for (let it = 0; it < 400; it++) {
    const q = new Uint8ClampedArray(p); let cambios = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (p[i + 3] > 128) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = (yy * w + xx) * 4; if (p[j + 3] > 128) { r += p[j]; g += p[j + 1]; b += p[j + 2]; n++; }
      }
      if (n) { q[i] = r / n; q[i + 1] = g / n; q[i + 2] = b / n; q[i + 3] = 255; cambios++; }
    }
    p.set(q); if (!cambios) break;
  }
  for (let i = 3; i < p.length; i += 4) p[i] = 255;
  ctx.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const texturas = new Map();
async function textura(blob) {
  if (!texturas.has(blob)) texturas.set(blob, createImageBitmap(blob).then(rellenar));
  return texturas.get(blob);
}

// Arma la malla de una prenda. V: pose final, Va: pose "A", N: normales del cuerpo en pose final.
export async function crearPrenda(d, V, Va, N, prenda) {
  const molde = MOLDES[prenda.tipo]; if (!molde) return null;
  const en = cubre(d, Va, molde);
  const caras = d.b.caras, frente = [], espalda = [];
  for (let f = 0; f < caras.length; f += 3) {
    const a = caras[f], b = caras[f + 1], c = caras[f + 2];
    if (!(en[a] && en[b] && en[c])) continue;
    // normal de la cara en pose "A" para decidir si mira adelante o atrás
    const ux = Va[b * 3] - Va[a * 3], uy = Va[b * 3 + 1] - Va[a * 3 + 1];
    const vx = Va[c * 3] - Va[a * 3], vy = Va[c * 3 + 1] - Va[a * 3 + 1];
    (ux * vy - uy * vx > 0 ? frente : espalda).push(a, b, c);
  }
  if (!frente.length) return null;
  // Caja de proyección (en pose "A", vista de frente)
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < en.length; i++) if (en[i]) {
    const x = Va[i * 3], y = Va[i * 3 + 1];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const grupo = new THREE.Group();
  const nb = d.meta.nb;
  const armar = async (indices, blob, espejo) => {
    const pos = new Float32Array(nb * 3), uv = new Float32Array(nb * 2);
    for (let i = 0; i < nb; i++) {
      if (!en[i]) continue;
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = V[i * 3 + k] + N[i * 3 + k] * molde.holgura;
      const u = (Va[i * 3] - x0) / (x1 - x0);
      uv[i * 2] = espejo ? 1 - u : u; uv[i * 2 + 1] = (Va[i * 3 + 1] - y0) / (y1 - y0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(indices); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: await textura(blob), roughness: 0.85, side: THREE.DoubleSide });
    return new THREE.Mesh(g, m);
  };
  grupo.add(await armar(frente, prenda.frente, false));
  if (espalda.length) grupo.add(await armar(espalda, prenda.espalda || prenda.frente, true));
  return grupo;
}
