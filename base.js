'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('perudo.' + k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('perudo.' + k, JSON.stringify(v)); } catch (e) {} }
};
const URL_ = 'https://davidart89.github.io/perudo/';
const svg = (n, c) => `<svg${c ? ` class="${c}"` : ''} aria-hidden="true"><use href="#i-${n}"/></svg>`;
// Android vibrates. iPhones have no vibration for web apps, but up to iOS 26.4 flipping a hidden
// switch gives a tick. From iOS 26.5 Apple only allows that for a real finger tap, so it does nothing there.
let ticker = null;
const tick = () => {
  if (!ticker) { ticker = document.createElement('label'); ticker.setAttribute('aria-hidden', 'true'); ticker.style.display = 'none'; const i = document.createElement('input'); i.type = 'checkbox'; i.tabIndex = -1; i.setAttribute('switch', ''); ticker.append(i); document.body.append(ticker); }
  ticker.click();
};
const buzz = p => { try {
  if (navigator.vibrate) return void navigator.vibrate(p);
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  let t = 0; (Array.isArray(p) ? p : [p]).forEach((ms, i) => { if (i % 2 === 0) t ? setTimeout(tick, t) : tick(); t += ms; });
} catch (e) {} };
// On iPhone, lay a real (invisible) switch over a button so the finger's own tap gives a tick.
function feel(btn) {
  if (!btn || btn.disabled || navigator.vibrate || !/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
  const w = document.createElement('div'), l = document.createElement('label'), i = document.createElement('input');
  w.className = 'feel'; l.setAttribute('aria-hidden', 'true'); i.type = 'checkbox'; i.tabIndex = -1; i.setAttribute('switch', '');
  btn.replaceWith(w); l.append(i); w.append(btn, l); let used = false;
  i.onchange = () => { if (used) return; used = true; setTimeout(() => { used = false; btn.click(); }, 30); }; // let the tick play before the screen changes
}
const botOf = id => Brain.BOTS[String(id).replace('bot-', '')];
const pick = a => a[Math.floor(Math.random() * a.length)];
function rand(n) { // fair whole number 0..n-1
  const b = new Uint32Array(1), top = Math.floor(4294967296 / n) * n;
  do crypto.getRandomValues(b); while (b[0] >= top);
  return b[0] % n;
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
