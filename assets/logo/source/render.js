// Renders the logo SVGs to PNG with the locally cached Chromium.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const DIR = process.argv[2];
const EXE = process.argv[3];
const jobs = [
  ['melton-logo.svg', 'melton-logo.png', 1600, null],
  ['melton-logo-white.svg', 'melton-logo-white.png', 1600, null],
  ['melton-logo-compact.svg', 'melton-logo-compact.png', 1200, null],
  ['melton-icon.svg', 'melton-icon-512.png', 512, null],
  ['melton-icon.svg', 'melton-icon-192.png', 192, null],
  ['melton-icon.svg', 'apple-touch-icon.png', 180, null],
  ['melton-icon.svg', 'favicon-32.png', 32, null],
  ['melton-logo.svg', 'og-image.png', 1200, { w: 1200, h: 630, bg: '#F7F4EE' }],
];

(async () => {
  const browser = await chromium.launch({ executablePath: EXE });
  const page = await browser.newPage();
  for (const [src, out, width, frame] of jobs) {
    const svg = fs.readFileSync(path.join(DIR, src), 'utf8');
    const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    let W, H, html;
    if (frame) {
      W = frame.w; H = frame.h;
      html = `<body style="margin:0;width:${W}px;height:${H}px;background:${frame.bg};display:flex;align-items:center;justify-content:center"><div style="width:${W * 0.6}px">${svg.replace('<svg ', '<svg width="100%" ')}</div></body>`;
    } else {
      W = width; H = Math.round((width * vh) / vw);
      html = `<body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${W}" height="${H}" style="display:block" `)}</body>`;
    }
    await page.setViewportSize({ width: W, height: H });
    await page.setContent(html);
    await page.screenshot({ path: path.join(DIR, out), omitBackground: !frame, clip: { x: 0, y: 0, width: W, height: H } });
  }
  await browser.close();
  console.log('rendered', jobs.length, 'PNGs');
})();
