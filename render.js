// Guna: node render.js data/shangguan.json
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

(async () => {
  const data = JSON.parse(fs.readFileSync(process.argv[2] || 'data/shangguan.json', 'utf8'));
  const images = {};
  for (const dir of ['assets/hero', 'assets/items'])
    for (const f of fs.readdirSync(path.join(__dirname, dir))) images[`${dir}/${f}`] = true;

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
    await page.goto('file://' + path.join(__dirname, 'template/build.html'));
    const needed = await page.evaluate(([d, i]) => renderBuild(d, i), [data, images]);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(i => i.decode()));
    });

    // Semakan: teks bawah 26px, terkeluar dari kotak, atau bahagian bertindih
    const problems = await page.evaluate(() => {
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
        const box = (n.parentElement.closest('.item, .in, .hero, footer, header, .situasi')).getBoundingClientRect();
        if (b.left < box.left || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1) out.push(`terkeluar: ${t}`);
      }
      const kids = [...c.children].map(e => e.getBoundingClientRect());
      kids.forEach((r, i) => { if (i && r.top < kids[i - 1].bottom + 6) out.push(`bahagian ${i} terlalu rapat: ${r.top - kids[i - 1].bottom}px`); });
      if (kids.at(-1).bottom > 1350) out.push('footer terkeluar canvas');
      for (const h of c.querySelectorAll('.head')) if (h.scrollWidth > h.clientWidth) out.push(`tajuk terlalu lebar: ${h.textContent}`);
      return out;
    });

    const file = path.join(__dirname, 'output', `${data.slug}-${data.season}-feed.png`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file });
    console.log('Siap:', path.relative(process.cwd(), file));
    const missing = needed.filter(p => !images[p]);
    console.log(`Gambar belum ada (${missing.length}):\n  ` + missing.join('\n  '));
    console.log('Masalah layout:', problems.length ? '\n  ' + problems.join('\n  ') : 'tiada');
    if (problems.length) process.exitCode = 1;
  } finally { await browser.close(); }
})();
