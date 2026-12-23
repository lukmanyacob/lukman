// Guna: node render.js data/shangguan.json [feed|story]   (tanpa saiz = dua-dua)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

// safe = kawasan atas dan bawah yang boleh ada teks
const SIZES = { feed: { height: 1350, safe: [0, 1350] }, story: { height: 1920, safe: [250, 1570] } };

(async () => {
  const data = JSON.parse(fs.readFileSync(process.argv[2] || 'data/shangguan.json', 'utf8'));
  const images = {};
  for (const dir of ['assets/hero', 'assets/items'])
    for (const f of fs.readdirSync(path.join(__dirname, dir))) images[`${dir}/${f}`] = true;

  const sizes = process.argv[3] ? [process.argv[3]] : Object.keys(SIZES);
  if (!SIZES[sizes[0]]) throw new Error(`Saiz tak dikenali: ${sizes[0]}`);

  const browser = await chromium.launch();
  try {
    let needed;
    for (const size of sizes) {
      const page = await browser.newPage({ viewport: { width: 1080, height: SIZES[size].height } });
      await page.goto('file://' + path.join(__dirname, 'template/build.html'));
      await page.evaluate(c => { document.documentElement.className = c; }, size);
      needed = await page.evaluate(([d, i]) => renderBuild(d, i), [data, images]);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.decode()));
      });

      // Semakan: teks bawah 26px, terkeluar dari kotak, atau bahagian bertindih
      const problems = await page.evaluate(([top, bottom]) => {
        const out = [], c = document.getElementById('canvas');
        const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const n = walk.currentNode, t = n.textContent.trim();
          if (!t) continue;
          const size = parseFloat(getComputedStyle(n.parentElement).fontSize);
          if (size < 26) out.push(`${size}px: ${t}`);
          const r = document.createRange(); r.selectNodeContents(n);
          const rects = [...r.getClientRects()];
          // Kira tinggi huruf sebenar sahaja, bukan ruang kosong font
          const b = { left: Math.min(...rects.map(q => q.left)), right: Math.max(...rects.map(q => q.right)),
            top: Math.min(...rects.map(q => (q.top + q.bottom) / 2 - size * .4)), bottom: Math.max(...rects.map(q => (q.top + q.bottom) / 2 + size * .45)) };
          if (b.top < top || b.bottom > bottom) out.push(`luar kawasan selamat: ${t}`);
          const box = (n.parentElement.closest('.icon.missing, .in, .hero, footer, header, section')).getBoundingClientRect();
          if (b.left < box.left || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1) out.push(`terkeluar: ${t}`);
        }
        const kids = [...c.children].filter(e => !e.matches('.art')).map(e => e.getBoundingClientRect());
        kids.forEach((r, i) => { if (i && r.top < kids[i - 1].bottom + 6) out.push(`bahagian ${i} terlalu rapat: ${r.top - kids[i - 1].bottom}px`); });
        for (const h of c.querySelectorAll('.head')) if (h.scrollWidth > h.clientWidth) out.push(`tajuk terlalu lebar: ${h.textContent}`);
        return out;
      }, SIZES[size].safe);

      const file = path.join(__dirname, 'output', `${data.slug}-${data.season}-${size}.png`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      await page.screenshot({ path: file });
      console.log('Siap:', path.relative(process.cwd(), file));
      console.log('Masalah layout:', problems.length ? '\n  ' + problems.join('\n  ') : 'tiada');
      if (problems.length) process.exitCode = 1;
      await page.close();
    }
    const missing = needed.filter(p => !images[p]);
    console.log(`Gambar belum ada (${missing.length}):\n  ` + missing.join('\n  '));
  } finally { await browser.close(); }
})();
