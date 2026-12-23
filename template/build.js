// render.js memanggil renderBuild(data, images). images = { "assets/...png": true } untuk fail yang wujud.
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function renderBuild(d, images) {
  const itemPath = n => `assets/items/${slug(n)}.png`;
  // Tiada gambar: kotak border kuning dengan nama sahaja, tanpa ikon ganti.
  const icon = n => images[itemPath(n)] ? `<img class="icon" src="../${itemPath(n)}" alt="">` : '';
  const cell = (n, inner) => `<div class="item ${images[itemPath(n)] ? '' : 'missing'}">${inner}</div>`;

  const build = b => `
    <section class="shield build"><div class="in">
      <div class="head"><h2>${esc(b.title)}</h2><p class="arcana"><b>Arcana:</b> ${esc(b.arcana)}</p></div>
      <div class="grid">${b.items.map((it, i) => cell(it.name, `
        <span class="num">${i + 1}</span>${icon(it.name)}
        <span class="name">${esc(it.name)}${it.label ? `<em class="label">${esc(it.label)}</em>` : ''}</span>`)).join('')}
      </div>
    </div></section>`;

  const heroPath = `assets/hero/${d.slug}.png`;
  const hero = images[heroPath]
    ? `<div class="hero photo"><img src="../${heroPath}" alt=""></div>`
    : `<div class="hero missing"><span>${esc(d.hero)}</span></div>`;
  const s = d.situational, h = d.highlight, f = d.footer;

  document.getElementById('canvas').innerHTML = `
    <header>
      <div class="titles">
        <h1 data-t="${esc(d.hero.toUpperCase())}">${esc(d.hero.toUpperCase())}</h1>
        <p class="sub">${esc(d.subtitle)}</p>
        <p class="tag">${esc(d.tag)}</p>
      </div>${hero}
    </header>
    ${d.builds.map(build).join('')}
    <section class="situasi">
      <div class="head"><h2>${esc(s.title)}</h2><i>★</i><p>${esc(s.note)}</p></div>
      <div class="grid">${s.items.map(it => cell(it.name, `${icon(it.name)}
        <span class="name"><small>${esc(it.when)}</small>${esc(it.name)}</span>`)).join('')}</div>
    </section>
    <section class="shield formless"><div class="in">
      <div class="head"><p class="kicker">${esc(h.kicker)}:</p><h2>${esc(h.name.toUpperCase())} <span>${esc(h.suffix)}</span></h2><em class="label">${esc(h.label)}</em></div>
      <div class="body">${icon(h.name)}<div>
        <p class="stats">${h.stats.map(x => `<b>${esc(x)}</b>`).join('')}</p>
        <p class="effect">${esc(h.effect)}</p>
        <p class="facts">${h.facts.map(([k, v]) => `<span>${esc(k)}: <b>${esc(v)}</b></span>`).join('')}</p>
      </div></div>
    </div></section>
    <footer>
      <div class="banner"><div class="bar"></div><img src="../assets/brand/logo.png" alt=""></div>
      <p><b>${esc(f.channel)}</b><i>★</i>${esc(f.text)}</p>
    </footer>`;

  return [heroPath, ...new Set([...d.builds.flatMap(b => b.items), ...s.items, h].map(x => itemPath(x.name)))];
}
