// Prueba con IA, versión gratis: arma una imagen con tu foto + las prendas del outfit
// y la manda con el menú Compartir a la app de Gemini, junto con el texto para pegar.

function cargar(blob) { return createImageBitmap(blob); }

export async function armarLamina(fotoYo, prendas) {
  const yo = await cargar(fotoYo);
  const imgs = [];
  for (const p of prendas) imgs.push({ p, img: await cargar(p.frente) });
  const H = 1400, margen = 40, anchoYo = Math.round(yo.width * (H - 2 * margen) / yo.height);
  const anchoRopa = 700;
  const c = document.createElement("canvas");
  c.width = margen * 3 + anchoYo + anchoRopa; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(yo, margen, margen, anchoYo, H - 2 * margen);
  // prendas apiladas de arriba a abajo, cada una en su celda
  const celda = (H - 2 * margen) / Math.max(1, imgs.length);
  imgs.forEach(({ img }, i) => {
    const k = Math.min((anchoRopa - 20) / img.width, (celda - 20) / img.height);
    const w = img.width * k, h = img.height * k;
    const x0 = margen * 2 + anchoYo + (anchoRopa - w) / 2, y0 = margen + i * celda + (celda - h) / 2;
    x.drawImage(img, x0, y0, w, h);
  });
  return new Promise(ok => c.toBlob(ok, "image/jpeg", 0.92));
}

export function textoPedido(prendas) {
  const lista = prendas.map(p => `- ${p.nombre}`).join("\n");
  return `En esta imagen, a la izquierda estoy yo y a la derecha hay prendas de ropa:
${lista}

Generá una foto realista mía, de cuerpo entero y de frente, usando exactamente esas prendas (mismos colores, estampados y detalles).
Mantené mi cara, mi cuerpo, mis proporciones y mi pose. Fondo blanco liso, luz de estudio suave.`;
}

export async function compartir(lamina, texto) {
  try { await navigator.clipboard.writeText(texto); } catch (e) { /* se puede copiar a mano */ }
  const archivo = new File([lamina], "probar-outfit.jpg", { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    await navigator.share({ files: [archivo] });
    return "compartido";
  }
  // Sin menú Compartir (por ejemplo en compu): descargar la imagen
  const a = document.createElement("a"); a.href = URL.createObjectURL(archivo); a.download = archivo.name; a.click();
  return "descargado";
}

// Prueba automática gratis con un modelo abierto de Hugging Face (IDM-VTON).
// Ojo: funciona con prendas de arriba (remeras, buzos, camperas); tiene cola y límite diario gratis.
const GRADIO = "https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js";
async function sobreBlanco(blob) {
  const img = await createImageBitmap(blob);
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
  return new Promise(ok => c.toBlob(ok, "image/jpeg", 0.92));
}
export async function probarHF(fotoYo, prenda, alEstado = () => {}) {
  alEstado("Conectando…");
  const { Client, handle_file } = await import(GRADIO);
  const app = await Client.connect("yisol/IDM-VTON");
  alEstado("Generando (puede tardar uno o dos minutos si hay cola)…");
  const job = app.submit("/tryon", {
    dict: { background: handle_file(fotoYo), layers: [], composite: null },
    garm_img: handle_file(await sobreBlanco(prenda.frente)),
    garment_des: prenda.nombre, is_checked: true, is_checked_crop: true, denoise_steps: 30, seed: 42,
  });
  for await (const ev of job) {
    if (ev.type === "status") {
      if (ev.stage === "error") throw new Error(ev.message || "el servicio devolvió un error");
      if (ev.queue && ev.position != null) alEstado(`En cola: puesto ${ev.position + 1}…`);
    }
    if (ev.type === "data") return ev.data[0].url;
  }
  throw new Error("no llegó ninguna imagen");
}
