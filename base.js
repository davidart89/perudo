'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('perudo.' + k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('perudo.' + k, JSON.stringify(v)); } catch (e) {} }
};
const URL_ = 'https://davidart89.github.io/perudo/';
const svg = (n, c) => `<svg${c ? ` class="${c}"` : ''} aria-hidden="true"><use href="#i-${n}"/></svg>`;
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const pick = a => a[Math.floor(Math.random() * a.length)];
function rand(n) { // fair whole number 0..n-1
  const b = new Uint32Array(1), top = Math.floor(4294967296 / n) * n;
  do crypto.getRandomValues(b); while (b[0] >= top);
  return b[0] % n;
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
