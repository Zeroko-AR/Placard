// Prendas propias: se guardan en el celu (IndexedDB), nunca se suben a internet.

export const TIPOS = [
  // [tipo, nombre, slot, grupo]
  ["gorra", "Gorra", "cabeza", null],
  ["gorro", "Gorro", "cabeza", null],
  ["sombrero", "Sombrero", "cabeza", null],
  ["remera", "Remera", "torso", "remeras"],
  ["musculosa", "Musculosa", "torso", "remeras"],
  ["camisa", "Camisa", "torso", "remeras"],
  ["chomba", "Chomba", "torso", "remeras"],
  ["buzo", "Buzo", "torso", "abrigos"],
  ["sweater", "Sweater", "torso", "abrigos"],
  ["campera", "Campera", "torso", "abrigos"],
  ["camperon", "Camperón", "torso", "abrigos"],
  ["short", "Short", "piernas", "verano"],
  ["bermuda", "Bermuda", "piernas", "verano"],
  ["malla", "Malla", "piernas", "verano"],
  ["jean", "Jean", "piernas", "invierno"],
  ["pantalon", "Pantalón", "piernas", "invierno"],
  ["jogging", "Jogging", "piernas", "invierno"],
  ["zapatillas", "Zapatillas", "calzado", null],
  ["ojotas", "Ojotas", "calzado", null],
  ["sandalias", "Sandalias", "calzado", null],
  ["borcegos", "Borcegos", "calzado", null],
  ["zapatos", "Zapatos", "calzado", null],
];
export const tipoInfo = t => TIPOS.find(x => x[0] === t);

// ---------- Base de datos ----------
let _db;
function db() {
  return _db ||= new Promise((ok, mal) => {
    const r = indexedDB.open("placard", 2);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("prendas")) d.createObjectStore("prendas", { keyPath: "id" });
      if (!d.objectStoreNames.contains("ajustes")) d.createObjectStore("ajustes");
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
}
async function tx(modo, fn, almacen = "prendas") {
  const d = await db();
  return new Promise((ok, mal) => {
    const t = d.transaction(almacen, modo), st = t.objectStore(almacen);
    const req = fn(st);
    t.oncomplete = () => ok(req && req.result); t.onerror = () => mal(t.error);
  });
}
export const listar = async () => ((await tx("readonly", s => s.getAll())) || []).sort((a, b) => a.creada - b.creada);
export const guardar = p => tx("readwrite", s => s.put(p));
export const borrar = id => tx("readwrite", s => s.delete(id));
export const leerAjuste = clave => tx("readonly", s => s.get(clave), "ajustes");
export const guardarAjuste = (clave, valor) => tx("readwrite", s => s.put(valor, clave), "ajustes");

// ---------- Imágenes ----------
export async function cargarImagen(file, maximo = 1024) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

// Borra el fondo liso: "inunda" desde los bordes todos los píxeles parecidos al color del fondo.
// tolerancia: 0..100. Devuelve un canvas nuevo con transparencia, recortado a la prenda.
// Si la foto ya viene sin fondo (por ejemplo, recortada con el iPhone), la respeta.
export function yaSinFondo(c) {
  const d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  let t = 0; for (let i = 3; i < d.length; i += 16) if (d[i] < 20) t++;
  return t / (d.length / 16) > 0.05;
}

export function borrarFondo(origen, tolerancia = 30) {
  const w = origen.width, h = origen.height;
  const ctx = origen.getContext("2d", { willReadFrequently: true });
  const src = ctx.getImageData(0, 0, w, h).data;
  if (yaSinFondo(origen)) tolerancia = 0;
  // Color de fondo: promedio de los bordes
  let r = 0, g = 0, b = 0, n = 0;
  const muestra = i => { r += src[i]; g += src[i + 1]; b += src[i + 2]; n++; };
  for (let x = 0; x < w; x += 4) { muestra(x * 4); muestra(((h - 1) * w + x) * 4); }
  for (let y = 0; y < h; y += 4) { muestra(y * w * 4); muestra((y * w + w - 1) * 4); }
  r /= n; g /= n; b /= n;
  const lim = (tolerancia / 100) * 160, lim2 = lim * lim;
  const dist2 = i => (src[i] - r) ** 2 + (src[i + 1] - g) ** 2 + (src[i + 2] - b) ** 2;
  const fondo = new Uint8Array(w * h), cola = new Int32Array(w * h);
  let ini = 0, fin = 0;
  const empujar = p => { if (!fondo[p] && (src[p * 4 + 3] < 20 || dist2(p * 4) < lim2)) { fondo[p] = 1; cola[fin++] = p; } };
  for (let x = 0; x < w; x++) { empujar(x); empujar((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { empujar(y * w); empujar(y * w + w - 1); }
  while (ini < fin) {
    const p = cola[ini++], x = p % w, y = (p - x) / w;
    if (x > 0) empujar(p - 1); if (x < w - 1) empujar(p + 1);
    if (y > 0) empujar(p - w); if (y < h - 1) empujar(p + w);
  }
  // Alfa con borde suave (promedio 3x3) y recorte al contenido
  const out = new ImageData(w, h), o = out.data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    let s = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += fondo[yy * w + xx]; c++; }
    }
    const a = Math.min(src[p * 4 + 3], Math.round(255 * (1 - s / c)));
    o[p * 4] = src[p * 4]; o[p * 4 + 1] = src[p * 4 + 1]; o[p * 4 + 2] = src[p * 4 + 2]; o[p * 4 + 3] = a;
    if (a > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const res = document.createElement("canvas");
  if (x1 < 0) { res.width = w; res.height = h; res.getContext("2d").putImageData(out, 0, 0); return res; }
  res.width = x1 - x0 + 1; res.height = y1 - y0 + 1;
  res.getContext("2d").putImageData(out, -x0, -y0);
  return res;
}

export const aBlob = canvas => new Promise(ok => canvas.toBlob(ok, "image/png"));

// ---------- Copia de seguridad ----------
const aBase64 = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
const deBase64 = async url => (await fetch(url)).blob();
const CLAVES_LS = ["placard-medidas", "placard-estado", "placard-indice", "placard-outfits"];

export async function exportar() {
  const prendas = [];
  for (const p of await listar()) prendas.push({ ...p, frente: await aBase64(p.frente), espalda: p.espalda ? await aBase64(p.espalda) : null });
  const miFoto = await leerAjuste("miFoto");
  const ls = Object.fromEntries(CLAVES_LS.map(k => [k, localStorage.getItem(k)]));
  const datos = { app: "placard", version: 1, fecha: new Date().toISOString(), prendas, miFoto: miFoto ? await aBase64(miFoto) : null, ls };
  return new Blob([JSON.stringify(datos)], { type: "application/json" });
}

export async function importar(file) {
  const datos = JSON.parse(await file.text());
  if (datos.app !== "placard") throw new Error("ese archivo no es una copia de Placard");
  for (const p of datos.prendas) await guardar({ ...p, frente: await deBase64(p.frente), espalda: p.espalda ? await deBase64(p.espalda) : null });
  if (datos.miFoto) await guardarAjuste("miFoto", await deBase64(datos.miFoto));
  for (const [k, v] of Object.entries(datos.ls || {})) if (v != null) localStorage.setItem(k, v);
  return datos.prendas.length;
}
