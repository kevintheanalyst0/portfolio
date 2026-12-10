// Decides between the 3D island and the static page before anything heavy loads.
// Phones, people who ask for reduced motion, and browsers without WebGL get the static page:
// the same text, one column, with a still image of each scene. ?3d and ?static force either mode.
const Q = new URLSearchParams(location.search);
const hasGL = (() => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
})();
const small = innerWidth < 820 || Math.min(innerWidth, innerHeight) < 560;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function goStatic() {
  document.body.classList.add('static');
  document.querySelectorAll('section').forEach(s => s.classList.add('on'));
}
window.__goStatic = goStatic;

if (Q.has('static') || (!Q.has('3d') && (small || calm || !hasGL))) goStatic();
else import('./world.js').catch(e => { console.error(e); goStatic(); });
