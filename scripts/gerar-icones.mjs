// Gera os ícones do PWA (cubo 3D sobre fundo azul para verde). Rode: node scripts/gerar-icones.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

function svg(size, escala, redondo) {
  const c = size / 2;
  const s = size * escala;
  const hw = s / 2;
  const hh = s * 0.29;
  const vh = s * 0.58;
  const topo = c - (hh * 2 + vh) / 2;
  const p = (pts) => pts.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const faceTopo = p([[c, topo], [c + hw, topo + hh], [c, topo + hh * 2], [c - hw, topo + hh]]);
  const faceEsq = p([[c - hw, topo + hh], [c, topo + hh * 2], [c, topo + hh * 2 + vh], [c - hw, topo + hh + vh]]);
  const faceDir = p([[c + hw, topo + hh], [c, topo + hh * 2], [c, topo + hh * 2 + vh], [c + hw, topo + hh + vh]]);
  let linhas = "";
  for (let i = 1; i < 5; i++) {
    const y = topo + hh * 2 + (vh * i) / 5;
    linhas += '<polyline points="' + p([[c - hw, y - hh], [c, y], [c + hw, y - hh]]) + '" fill="none" stroke="#1d4ed8" stroke-opacity="0.28" stroke-width="' + (size * 0.012) + '"/>';
  }
  const raio = redondo ? size * 0.22 : 0;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d4ed8"/><stop offset="1" stop-color="#059669"/></linearGradient></defs>' +
    '<rect width="' + size + '" height="' + size + '" rx="' + raio + '" fill="url(#g)"/>' +
    '<polygon points="' + faceTopo + '" fill="#ffffff"/>' +
    '<polygon points="' + faceEsq + '" fill="#dbeafe"/>' +
    '<polygon points="' + faceDir + '" fill="#a7f3d0"/>' +
    linhas + "</svg>";
}

await mkdir("public/icons", { recursive: true });
const saidas = [
  ["public/icons/icon-192.png", 192, 0.62, true],
  ["public/icons/icon-512.png", 512, 0.62, true],
  ["public/icons/icon-maskable-192.png", 192, 0.44, false],
  ["public/icons/icon-maskable-512.png", 512, 0.44, false],
  ["public/icons/apple-touch-icon.png", 180, 0.6, false],
];
for (const [arq, size, escala, redondo] of saidas) {
  await sharp(Buffer.from(svg(size, escala, redondo))).png().toFile(arq);
  console.log("ok", arq);
}
