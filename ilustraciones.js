// Dibujos de las prendas de ejemplo (se ven mientras no cargues las tuyas).
const R = (vb, cuerpo) => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;
const remera = (c, extra = "") => R("0 0 150 125", `<path d="M50 5 Q75 18 100 5 L145 40 L128 60 L112 48 L112 122 L38 122 L38 48 L22 60 L5 40 Z" fill="${c}" stroke="rgba(0,0,0,.12)"/><path d="M58 6 Q75 22 92 6" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="3"/>${extra}`);
const manga = (c, extra = "") => R("0 0 170 150", `<path d="M58 5 Q85 20 112 5 L140 18 L166 135 L146 140 L126 60 L126 146 L44 146 L44 60 L24 140 L4 135 L30 18 Z" fill="${c}" stroke="rgba(0,0,0,.12)"/>${extra}`);
const pierna = (c, largo, extra = "") => R(`0 0 120 ${largo + 6}`, `<path d="M10 0 L110 0 L116 ${largo} L68 ${largo} L60 ${Math.min(50, largo * .45)} L52 ${largo} L4 ${largo} Z" fill="${c}" stroke="rgba(0,0,0,.12)"/><rect x="10" y="0" width="100" height="10" fill="rgba(0,0,0,.12)"/>${extra}`);
const zapa = (c, s = "#ddd") => R("0 0 120 46", `<path d="M4 30 Q6 12 24 10 L40 8 Q50 22 70 24 L100 26 Q116 28 116 38 L116 42 L4 42 Z" fill="${c}" stroke="rgba(0,0,0,.18)"/><rect x="4" y="38" width="112" height="6" rx="2" fill="${s}"/>`);

export const ILUSTRACIONES = {
  "Gorra negra": R("0 0 80 42", `<path d="M10 30 Q12 4 40 4 Q66 4 68 28 Z" fill="#232323"/><path d="M60 26 Q78 26 78 34 L58 33 Z" fill="#232323"/>`),
  "Gorro de lana": R("0 0 80 60", `<circle cx="40" cy="8" r="7" fill="#c0392b"/><path d="M12 48 Q12 12 40 12 Q68 12 68 48 Z" fill="#c0392b"/><rect x="10" y="44" width="60" height="14" rx="4" fill="#a93226"/>`),
  "Remera blanca": remera("#f7f7f5"),
  "Remera estampada": remera("#e9e3d6", `<rect x="58" y="42" width="34" height="40" fill="#b5412e"/><text x="75" y="35" font-size="8" text-anchor="middle" fill="#333" font-family="sans-serif">THE ART</text>`),
  "Musculosa": R("0 0 110 125", `<path d="M30 5 L42 5 Q55 30 68 5 L80 5 Q84 30 98 40 L98 122 L12 122 L12 40 Q26 30 30 5 Z" fill="#2d2d2d"/>`),
  "Buzo gris": manga("#9ea3a8", `<path d="M70 70 L100 70 L104 100 L66 100 Z" fill="rgba(0,0,0,.08)"/>`),
  "Campera de jean": manga("#6b8fbf", `<line x1="85" y1="10" x2="85" y2="146" stroke="#4a6a96" stroke-width="3"/><rect x="54" y="50" width="20" height="14" fill="#5b7fb0"/><rect x="96" y="50" width="20" height="14" fill="#5b7fb0"/>`),
  "Short": pierna("#4d5b6a", 70),
  "Bermuda": pierna("#c2a878", 95),
  "Malla": pierna("#1fa2e8", 60, `<circle cx="30" cy="30" r="6" fill="#fff" opacity=".6"/><circle cx="90" cy="40" r="5" fill="#fff" opacity=".6"/>`),
  "Jean": pierna("#5b7fb0", 160),
  "Jogging": pierna("#3c3c46", 160, `<rect x="4" y="150" width="48" height="10" fill="#2c2c34"/><rect x="68" y="150" width="48" height="10" fill="#2c2c34"/>`),
  "Zapatillas": zapa("#f5f5f5"),
  "Ojotas": R("0 0 120 30", `<ellipse cx="60" cy="20" rx="56" ry="8" fill="#ff8a3d"/><path d="M40 18 Q60 0 80 18" fill="none" stroke="#333" stroke-width="4"/>`),
  "Borcegos": R("0 0 120 70", `<path d="M10 4 L50 4 L52 40 L100 46 Q116 50 116 60 L116 66 L6 66 Z" fill="#5a3a22"/><rect x="6" y="62" width="110" height="7" fill="#2a1a10"/>`),
};
