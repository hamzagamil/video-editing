// Renders transparent 1080x1920 PNG text overlays (Arabic, Cairo font) with Chromium.
// Usage: node render_overlays.js <overlays.json> <outdir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [, , specPath, outDir] = process.argv;
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const font = (n) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, n + '.woff2')).toString('base64');

const css = `
@font-face{font-family:Cairo;font-weight:700;src:url(${font('cairo-arabic-700-normal')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E;}
@font-face{font-family:Cairo;font-weight:800;src:url(${font('cairo-arabic-800-normal')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E;}
@font-face{font-family:Cairo;font-weight:900;src:url(${font('cairo-arabic-900-normal')}) format('woff2');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E;}
@font-face{font-family:Cairo;font-weight:700;src:url(${font('cairo-latin-700-normal')}) format('woff2');}
@font-face{font-family:Cairo;font-weight:800;src:url(${font('cairo-latin-800-normal')}) format('woff2');}
@font-face{font-family:Cairo;font-weight:900;src:url(${font('cairo-latin-900-normal')}) format('woff2');}
html,body{margin:0;width:1080px;height:1920px;background:transparent;overflow:hidden}
body{font-family:Cairo,'Noto Color Emoji',sans-serif;direction:rtl;position:relative}
.wrap{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;text-align:center}
/* big title */
.kicker{font-weight:800;font-size:62px;color:#fff;background:#E63B2E;padding:2px 34px 8px;border-radius:14px;
  box-shadow:0 8px 24px rgba(0,0,0,.35);margin-bottom:18px;letter-spacing:0}
.title{font-weight:900;font-size:170px;line-height:1.05;color:#FFD23F;
  -webkit-text-stroke:10px #1a0f08;paint-order:stroke fill;
  text-shadow:0 10px 30px rgba(0,0,0,.55)}
.sub{font-weight:800;font-size:68px;color:#fff;-webkit-text-stroke:7px #1a0f08;paint-order:stroke fill;
  text-shadow:0 6px 18px rgba(0,0,0,.6);margin-top:6px}
/* step label */
.label{font-weight:800;font-size:66px;color:#fff;background:rgba(20,12,6,.72);
  padding:8px 42px 18px;border-radius:24px;border-bottom:8px solid #FFD23F;
  box-shadow:0 10px 30px rgba(0,0,0,.35)}
/* call to action */
.cta{font-weight:900;font-size:96px;color:#1a0f08;background:#FFD23F;padding:6px 56px 22px;border-radius:28px;
  box-shadow:0 14px 40px rgba(0,0,0,.45)}
.cta2{font-weight:800;font-size:56px;color:#fff;-webkit-text-stroke:6px #1a0f08;paint-order:stroke fill;margin-top:22px;
  text-shadow:0 6px 18px rgba(0,0,0,.6)}
`;

function html(o) {
  let inner = '';
  if (o.type === 'title') {
    inner = `${o.kicker ? `<div class="kicker">${o.kicker}</div>` : ''}<div class="title">${o.text}</div>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}`;
  } else if (o.type === 'label') {
    inner = `<div class="label">${o.text}</div>`;
  } else if (o.type === 'cta') {
    inner = `<div class="cta">${o.text}</div>${o.sub ? `<div class="cta2">${o.sub}</div>` : ''}`;
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body><div class="wrap" style="top:${o.top}px">${inner}</div></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  fs.mkdirSync(outDir, { recursive: true });
  for (const o of spec) {
    await page.setContent(html(o), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(outDir, o.id + '.png'), omitBackground: true });
  }
  await browser.close();
})();
