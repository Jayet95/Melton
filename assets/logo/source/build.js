// Builds Melton logo SVGs with Hebrew text converted to outlines (no font dependency).
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');

const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const fdir = path.join(__dirname, 'node_modules/@fontsource/heebo/files');
const black = opentype.loadSync(path.join(fdir, 'heebo-hebrew-900-normal.woff'));
const medium = opentype.loadSync(path.join(fdir, 'heebo-hebrew-500-normal.woff'));

const C = { gray: '#3F4448', gray2: '#6B7176', orange: '#F26B1D', white: '#FFFFFF', beige: '#E8E2D6' };

// Hebrew has no joining, so RTL = draw the reversed string LTR.
const rtl = (s) => [...s].reverse().join('');
function text(font, str, size, cx, baseline, fill) {
  const s = rtl(str);
  const w = font.getAdvanceWidth(s, size);
  const p = font.getPath(s, cx - w / 2, baseline, size);
  const bb = p.getBoundingBox();
  return { d: `<path d="${p.toPathData(2)}" fill="${fill}"/>`, w, bb };
}

const NAME = 'מלטון';
const SUB = 'חברה למסחר וייצור בע״מ';

function full({ sub = true, dark = false, bg = null }) {
  const fs1 = 120, cx = 400;
  const roofTop = 20, roofH = 74, stroke = 17;
  const nameBase = roofTop + roofH + 112;
  const name = text(black, NAME, fs1, cx, nameBase, dark ? C.white : C.gray);
  const rw = name.w * 1.14;
  const roof = `<path d="M${cx - rw / 2} ${roofTop + roofH} L${cx} ${roofTop} L${cx + rw / 2} ${roofTop + roofH}" fill="none" stroke="${C.orange}" stroke-width="${stroke}" stroke-linejoin="round" stroke-linecap="round"/>`;
  let body = roof + name.d, bottom = name.bb.y2;
  if (sub) {
    const s = text(medium, SUB, 34, cx, nameBase + 70, dark ? C.beige : C.gray2);
    body += s.d; bottom = s.bb.y2;
  }
  const pad = 20;
  const minX = Math.min(cx - rw / 2 - stroke, name.bb.x1) - pad;
  const maxX = Math.max(cx + rw / 2 + stroke, name.bb.x2) + pad;
  const minY = roofTop - stroke - pad + 6, maxY = bottom + pad;
  const vb = [minX, minY, maxX - minX, maxY - minY].map((v) => +v.toFixed(1));
  const bgRect = bg ? `<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="${bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" role="img" aria-label="מלטון חברה למסחר וייצור בע״מ">${bgRect}${body}</svg>\n`;
}

function icon() {
  const S = 512, cx = 256;
  const m = text(black, 'מ', 300, cx, 420, C.white);
  const roof = `<path d="M96 196 L256 88 L416 196" fill="none" stroke="${C.orange}" stroke-width="44" stroke-linejoin="round" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" role="img" aria-label="מלטון"><rect width="${S}" height="${S}" rx="96" fill="${C.gray}"/>${roof}${m.d}</svg>\n`;
}

const files = {
  'melton-logo.svg': full({}),
  'melton-logo-white.svg': full({ dark: true }),
  'melton-logo-compact.svg': full({ sub: false }),
  'melton-logo-compact-white.svg': full({ sub: false, dark: true }),
  'melton-icon.svg': icon(),
};
for (const [f, svg] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), svg);
console.log('glyph check ״:', medium.charToGlyph('״').name, '| wrote', Object.keys(files).join(', '));
