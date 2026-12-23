// render.js memanggil renderBuild(data, images). images = { "assets/...png": true } untuk fail yang wujud.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function renderBuild(d, images) {
  const itemPath = n => `assets/items/${slug(n)}.png`;
  // Tiada gambar: kotak border kuning dengan nama sahaja, tanpa ikon ganti.
  const icon = n => images[itemPath(n)]
    ? `<div class="icon"><img src="../${itemPath(n)}" alt="${esc(n)}"></div>`
    : `<div class="icon missing"><span>${esc(n)}</span></div>`;

  const build = b => `
    <section class="build">
      <div class="head"><h2>${esc(b.title)}</h2><p class="arcana"><b>Arcana:</b> ${esc(b.arcana)}</p></div>
      <div class="row">${b.items.map((it, i) => `<div class="slot">${icon(it.name)}
        <span class="num">${i + 1}</span>${it.label ? `<em class="label">${esc(it.label)}</em>` : ''}</div>`).join('')}
      </div>
    </section>`;

  const heroPath = `assets/hero/${d.slug}.png`;
  const hero = images[heroPath]
    ? `<div class="art"><img src="../${heroPath}" alt=""></div>`
    : `<div class="hero missing"><span>${esc(d.hero)}</span></div>`;
  const s = d.situational, h = d.highlight, f = d.footer;

  document.getElementById('canvas').innerHTML = `${hero}
    <header>
      <h1 data-t="${esc(d.hero.toUpperCase())}">${esc(d.hero.toUpperCase())}</h1>
      <p><span class="sub">${esc(d.subtitle)}</span><span class="tag">${esc(d.tag)}</span></p>
    </header>
    ${d.builds.map(build).join('')}
    <section class="situasi">
      <h2>${esc(s.title)}</h2>
      ${s.items.map(it => `<div class="pick">${icon(it.name)}<span>${esc(it.when)}</span></div>`).join('')}
    </section>
    <section class="shield formless"><div class="in">
      ${images[itemPath(h.name)] ? icon(h.name) : ''}
      <div><div class="head"><p class="kicker">${esc(h.kicker)}: <b>${esc(h.name.toUpperCase())} ${esc(h.suffix)}</b></p><em class="label">${esc(h.label)}</em></div>
      <p class="stats">${h.stats.map(x => `<b>${esc(x)}</b>`).join('')}</p>
      <p class="effect">${esc(h.effect)}</p></div>
    </div></section>
    <footer>
      <div class="banner"><div class="bar"></div><img src="../assets/brand/logo.png" alt=""></div>
      <p><b>${esc(f.channel)}</b><i>★</i>${esc(f.text)}</p>
    </footer>`;

  return [heroPath, ...new Set([...d.builds.flatMap(b => b.items), ...s.items, h].map(x => itemPath(x.name)))];
}
