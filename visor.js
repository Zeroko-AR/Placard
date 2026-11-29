// Visor 3D: muestra el cuerpo armado con las medidas y lo gira arrastrando desde el piso.
// Colores y luces son provisorios (grises): la estética se decide más adelante.
import * as THREE from "./vendor/three.module.min.js";
import { cargarDatos, ajustar } from "./cuerpo/cuerpo.js";
import { crearPrenda } from "./ropa.js";

// Alturas de cada zona como fracción de la altura del cuerpo.
const ZONAS = { cabeza: [0.87, 1.03], torso: [0.50, 0.87], piernas: [0.07, 0.50], calzado: [-0.01, 0.07] };

export async function iniciar({ lienzo, piso, zonas, medidas }) {
  const datos = await cargarDatos("cuerpo/");
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const escena = new THREE.Scene();
  escena.background = new THREE.Color("#f2f2f2");
  escena.add(new THREE.HemisphereLight(0xffffff, 0x8a8a80, 1.2));
  const luz = new THREE.DirectionalLight(0xffffff, 2.0); luz.position.set(2, 3, 3); escena.add(luz);
  const luz2 = new THREE.DirectionalLight(0xffffff, 0.7); luz2.position.set(-3, 1, -2); escena.add(luz2);

  const nb = datos.meta.nb;
  const caras = datos.b.caras;
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(caras), 1));
  const pos = new THREE.BufferAttribute(new Float32Array(nb * 3), 3);
  geo.setAttribute("position", pos);
  const cuerpo = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#b9b4ad", roughness: 0.7 }));
  const grupo = new THREE.Group(); grupo.add(cuerpo); escena.add(grupo);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.5, 64), new THREE.MeshStandardMaterial({ color: "#d9d9d9", roughness: 1 }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.002; escena.add(base);

  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  let alto = 1.75;

  let ultimo = null, puesto = {}, mallas = {}, version = 0;
  function actualizar() {
    const { V, Va } = ajustar(datos, medidas());
    pos.array.set(V.subarray(0, nb * 3)); pos.needsUpdate = true;
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    ultimo = { V, Va, N: geo.getAttribute("normal").array };
    let top = 0; for (let i = 1; i < nb * 3; i += 3) top = Math.max(top, V[i]);
    alto = top; encuadrar();
    const antes = puesto; puesto = {}; vestir(antes);
    dibujar();
  }

  // Pone las prendas elegidas: { cabeza: prenda|null, torso: ..., piernas: ..., calzado: ... }
  async function vestir(sel) {
    const v = ++version;
    for (const [zona, prenda] of Object.entries(sel)) {
      const id = prenda && prenda.frente ? prenda.id : null;
      if ((puesto[zona] || null) === id && mallas[zona] !== undefined) continue;
      puesto[zona] = id;
      const malla = id ? await crearPrenda(datos, ultimo.V, ultimo.Va, ultimo.N, prenda) : null;
      if (v !== version && puesto[zona] !== id) { continue; }
      if (mallas[zona]) { grupo.remove(mallas[zona]); mallas[zona].traverse(o => o.geometry && o.geometry.dispose()); }
      mallas[zona] = malla; if (malla) grupo.add(malla);
      dibujar();
    }
  }

  function encuadrar() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const Hv = alto / 0.8, fov = cam.fov * Math.PI / 180;
    const D = Hv / 2 / Math.tan(fov / 2);
    const yc = alto + 0.04 * Hv - Hv / 2;
    cam.position.set(0, yc, D); cam.lookAt(0, yc, 0); cam.updateProjectionMatrix();
    // Ubicar las zonas sobre la pantalla según dónde cae cada parte del cuerpo.
    const aPantalla = y => { const v = new THREE.Vector3(0, y, 0).project(cam); return (1 - v.y) / 2 * h; };
    for (const z of zonas.children) {
      const [a, b] = ZONAS[z.dataset.slot];
      const y1 = aPantalla(b * alto), y2 = aPantalla(a * alto);
      z.style.top = y1 + "px"; z.style.height = (y2 - y1) + "px";
    }
    piso.style.top = aPantalla(-0.01 * alto) + "px";
  }

  let pendiente = false;
  function dibujar() {
    if (pendiente) return; pendiente = true;
    requestAnimationFrame(() => { pendiente = false; renderer.render(escena, cam); });
  }

  // Girar arrastrando desde el piso.
  let x0 = null;
  piso.addEventListener("pointerdown", e => { x0 = e.clientX; piso.setPointerCapture(e.pointerId); });
  piso.addEventListener("pointermove", e => {
    if (x0 === null) return;
    grupo.rotation.y += (e.clientX - x0) * 0.012; x0 = e.clientX; dibujar();
  });
  const soltar = () => x0 = null;
  piso.addEventListener("pointerup", soltar); piso.addEventListener("pointercancel", soltar);

  new ResizeObserver(() => { encuadrar(); dibujar(); }).observe(lienzo);
  actualizar();
  return { actualizar, vestir, girar: a => { grupo.rotation.y = a; dibujar(); } };
}
