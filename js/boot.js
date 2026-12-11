// Decides between the 3D island and the static page before anything heavy loads.
// Phones, people who ask for reduced motion, and browsers without WebGL get the static page:
// the same text, one column, with a short clip of the island. ?3d and ?static force either mode.
const Q = new URLSearchParams(location.search);
const hasGL = (() => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
})();
const small = innerWidth < 820 || Math.min(innerWidth, innerHeight) < 560;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;

function goStatic() {
  body.classList.remove('loading');
  body.classList.add('static');
  document.querySelectorAll('section').forEach(s => s.classList.add('on'));
  // Each clip downloads when it comes near the screen and plays only while visible.
  // People who ask for reduced motion keep the still frame.
  if (calm) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); }
    else v.pause();
  }), { rootMargin: '200px 0px' });
  document.querySelectorAll('video.still').forEach(v => io.observe(v));
}
window.__goStatic = goStatic;

// The loading screen: the bar follows the real download, then the build steps world.js reports.
const bar = document.querySelector('#loader i');
let shown = 0;
window.__progress = p => { shown = Math.max(shown, p); if (bar) bar.style.transform = `scaleX(${shown})`; };

function start3D() {
  body.classList.add('loading');
  // three.js and the model pack download side by side instead of one after the other.
  for (const f of ['three.module.min.js', 'GLTFLoader.js', 'BufferGeometryUtils.js']) {
    const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = `js/vendor/${f}`; document.head.append(l);
  }
  window.__pack = fetch('models/island.pack').then(async r => {
    if (!r.ok) throw new Error(`pack ${r.status}`);
    const total = +r.headers.get('content-length') || 0;
    if (!total || !r.body) return r.arrayBuffer();
    const reader = r.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); got += value.length;
      window.__progress(.85 * Math.min(1, got / total));
    }
    return new Blob(parts).arrayBuffer();
  });
  window.__pack.catch(() => {});  // world.js reports the failure and falls back to single files
  // The island's images: asked for now, so they are already in the browser's cache when the build reaches them.
  for (const u of ['models/hex/Textures/colormap.png', 'models/factory/Textures/colormap.png', 'models/city/Textures/colormap.png',
    'tex/forecast.png', 'tex/dash.png', 'tex/doc.png', 'tex/report.png']) fetch(u).catch(() => {});
  // On a very slow connection, stop waiting and show the static page instead of a loading screen forever.
  setTimeout(() => { if (!body.classList.contains('ready')) goStatic(); }, 20000);
  import('./world.js').catch(e => { console.error(e); goStatic(); });
}

if (Q.has('static') || (!Q.has('3d') && (small || calm || !hasGL))) goStatic();
else start3D();
