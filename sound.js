// Every sound is made on the phone: bone on leather, wood knocks, a small charango.
const Sound = (() => {
  let ctx, out, on = true, clicks = [], strings = {}, noise, cup = '', bell;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function buffer(sec, fn) {
    const n = Math.floor(sec * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i / ctx.sampleRate, i);
    return b;
  }
  // One die knocking: a few short ringing tones, plus a muffled thump from the cup wall.
  function click() {
    const f = rnd(1500, 2600), body = rnd(210, 340), modes = [1, 1.62, 2.37, 3.1].map((m, i) => [f * m * rnd(.97, 1.03), rnd(.5, 1) / (i + 1), rnd(130, 240) * (1 + i * .5), rnd(0, 6)]);
    return buffer(.13, t => {
      let s = 0;
      for (const [w, a, k, p] of modes) s += a * Math.sin(6.283 * w * t + p) * Math.exp(-k * t);
      s += (Math.random() * 2 - 1) * Math.exp(-900 * t) * .7;
      return (s * .42 + Math.sin(6.283 * body * t) * Math.exp(-42 * t) * .5) * Math.min(1, t * 4000);
    });
  }
  // Plucked string (Karplus-Strong)
  function pluck(freq) {
    const N = Math.round(ctx.sampleRate / freq), ring = new Float32Array(N); let p = 0, last = 0;
    for (let i = 0; i < N; i++) { last = .45 * last + .55 * (Math.random() * 2 - 1); ring[i] = last; }
    return buffer(1.9, t => { const q = (p + 1) % N, v = ring[p]; ring[p] = .4985 * (ring[p] + ring[q]); p = q; return v * Math.min(1, (1.9 - t) * 8); });
  }
  // iPhone: 'playback' is heard even with the silent switch on. Muted in the app, step back so music keeps playing.
  // Only touch it when it really changes: setting it again, even to the same value, can make the sound stutter.
  const session = () => { const want = on && !shy ? 'playback' : 'ambient'; if (mode === want) return; mode = want; try { if (navigator.audioSession) navigator.audioSession.type = want; } catch (e) {} };
  // iPhones can cut a web app's sound (a call, a lock, another app) and still report that all is well. So don't take its
  // word for it: check the clock moves and that something really comes out, and rebuild on the next touch if not.
  let stuck = 0, mode = '', dead = '', // dead: '' fine, 'away' start clean, 'bad' it failed
    meter = null, quiet = 0, seen = null, built = 0, shy = false, waking = null;
  let why = ''; const fixes = []; // what went wrong, shown at the foot of the Rules tab
  function rebuild() {
    if (dead === 'away') shy = false; else if (Date.now() - built < 15000) shy = !shy; // the last rebuild didn't hold: try the gentler audio mode, which can share with a call
    if (dead !== 'away') fixes.push(dead === 'bad' ? why || 'went quiet' : 'froze'); why = '';
    const old = ctx; dead = ''; quiet = 0; seen = null; ctx = null; tune = null; mode = ''; try { old.close().catch(() => {}); } catch (e) {}
  }
  function frozen() { // says it's running, but its clock has stopped
    if (!ctx || ctx.state !== 'running') { seen = null; return false; } const t = Date.now();
    if (!seen || seen.c !== ctx) { seen = { c: ctx, t, at: ctx.currentTime }; return false; } if (t - seen.t < 400) return false;
    const stopped = ctx.currentTime - seen.at < .05; seen = { c: ctx, t, at: ctx.currentTime }; return stopped;
  }
  function listen() { // was the last sound really heard?
    const c = ctx, m = meter; let peak = 0, n = 0, bad = false; const d = new Float32Array(1024);
    const t = setInterval(() => { if (c !== ctx || c.state !== 'running') return clearInterval(t); m.getFloatTimeDomainData(d); for (const v of d) { if (v !== v) bad = true; else if (v > peak) peak = v; } if (++n < 10) return; clearInterval(t); quiet = peak > .0005 && !bad ? 0 : quiet + 1; if (bad || quiet > 1 || frozen()) dead = 'bad'; }, 30);
  }
  let lastListen = 0;
  function init() {
    if (ctx && (dead || frozen())) rebuild();
    session();
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); built = Date.now();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 8; comp.attack.value = .003; comp.release.value = .16;
      // everything passes a soft ceiling, so loud moments round off instead of crackling
      const soft = ctx.createWaveShaper(), curve = new Float32Array(2049), trim = ctx.createGain(); for (let i = 0; i < 2049; i++) curve[i] = .92 * Math.tanh((i / 1024 - 1) * 1.9) / Math.tanh(1.9);
      soft.curve = curve; trim.gain.value = .5; out = ctx.createGain(); out.gain.value = .95; out.connect(comp); comp.connect(trim); trim.connect(soft); soft.connect(ctx.destination); meter = ctx.createAnalyser(); meter.fftSize = 1024; soft.connect(meter);
      bed = ctx.createGain(); bed.gain.value = 1; bed.connect(soft); // music goes under everything else
      // a little room around everything
      const room = ctx.createConvolver(), wet = ctx.createGain(); wet.gain.value = .2;
      room.buffer = buffer(.7, t => (Math.random() * 2 - 1) * Math.exp(-8.5 * t)); out.connect(room); room.connect(wet); wet.connect(comp);
      clicks = Array.from({ length: 12 }, click);
      noise = buffer(1, () => Math.random() * 2 - 1);
      // tune the strings ahead of time, one per quiet moment, so a win never freezes the screen
      const todo = [220, 329.6, 440, 659.3, 261.6, 311.1, 196, 246.9, 293.7, 392, 587.3, 174.6, 349.2, 523.3, 164.8, 415.3, 493.9, 277.2, 554.4, 880].filter(f => !strings[f]);
      (function next() { const f = todo.shift(); if (!f || !ctx) return; strings[f] = strings[f] || pluck(f); setTimeout(next, 60); })();
    }
    band();
    if (ctx.state !== 'running') {
      const c = ctx; c.resume().catch(() => {}); if (waking === c) return; waking = c; clearTimeout(stuck); // after a lock or a call iPhones can leave sound dead: build it again on the next tap
      stuck = setTimeout(() => { waking = null; if (ctx === c && c.state !== 'running' && !document.hidden) { fixes.push('would not wake'); if (Date.now() - built < 15000) shy = !shy; mode = ''; tune = null; ctx = null; c.close().catch(() => {}); } }, 1200);
    }
  }
  // Table music: one recorded loop per table, fetched the first time it's wanted. Each file has a spare second
  // of the loop at both ends, so it repeats without a gap however the phone decodes it.
  const LOOP = { rosewood: 82.29787, felt: 96.00982, marble: 80.9561, pub: 88.27585, beach: 88.61506, saloon: 79.29063, cantina: 92, teahouse: 81.95122, neon: 76.8 };
  let bed, want = '', tune = null, kept = {}, fetching = '';
  function hush() { if (!tune) return; const { src, vol, c } = tune; tune = null; try { vol.gain.cancelScheduledValues(c.currentTime); vol.gain.setTargetAtTime(0, c.currentTime, .25); src.stop(c.currentTime + 1.5); } catch (e) {} }
  async function band() {
    const n = on ? want : ''; if (tune && (tune.n !== n || tune.c !== ctx)) hush(); if (!n || !ctx || tune || fetching === n) return;
    const c = ctx; let buf = kept[n];
    if (!buf) {
      fetching = n; try { const r = await fetch(`music/${n}.m4a`); if (!r.ok) throw 0; const a = await r.arrayBuffer(); buf = await new Promise((y, x) => c.decodeAudioData(a, y, x)); kept = { [n]: buf }; } catch (e) {}
      if (fetching === n) fetching = ''; if (!buf) return; if (n !== (on ? want : '') || c !== ctx || tune) return band();
    }
    const src = c.createBufferSource(), vol = c.createGain(); src.buffer = buf; src.loop = true; src.loopStart = .5; src.loopEnd = .5 + LOOP[n];
    // start from the time of day, so phones in the same room play roughly in step
    vol.gain.setValueAtTime(0, c.currentTime); vol.gain.linearRampToValueAtTime(.3, c.currentTime + 1.5); src.connect(vol); vol.connect(bed); src.start(0, .5 + Date.now() / 1000 % LOOP[n]); tune = { n, c, src, vol };
  }
  const duck = sec => { if (!tune) return; const g = bed.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.2, t, .05); g.setTargetAtTime(1, t + sec, .6); };
  try { if (navigator.audioSession && navigator.audioSession.addEventListener) navigator.audioSession.addEventListener('statechange', () => { if (navigator.audioSession.state === 'interrupted' && ctx) { dead = 'bad'; why = 'was interrupted'; } }); } catch (e) {}
  const ready = () => on && ctx && ctx.state === 'running';
  function play(buf, when, gain, rate, cutoff, pan) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate || 1; g.gain.value = gain;
    let tail = s;
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; tail.connect(f); tail = f; }
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; tail.connect(p); tail = p; }
    tail.connect(g); g.connect(out); s.start(ctx.currentTime + when);
  }
  function thud(when, from, to, len, gain) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .6);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
  }
  function swish(when, len, a, b, gain) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + when;
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(gain, t + len * .4); g.gain.linearRampToValueAtTime(.0001, t + len);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .4); s.stop(t + len);
  }
  // a copper cup rings, a wooden one knocks
  function wall(when, gain) {
    if (cup === 'copper') { bell = bell || buffer(.9, t => [[760, 1, 7], [1490, .7, 10], [2330, .5, 15], [3470, .35, 22]].reduce((s, [f, a, k]) => s + a * Math.sin(6.283 * f * t) * Math.exp(-k * t), 0) * .4 * Math.min(1, t * 3000)); play(bell, when, gain, rnd(.97, 1.04)); }
    if (cup === 'wood') { thud(when, 620, 400, .07, gain * 1.3); play(clicks[5], when, gain * .8, .5, 1700); }
  }
  const knock = (when, pitch, gain) => { thud(when, 420 * pitch, 190 * pitch, .11, gain); play(clicks[0], when, gain * .35, .55 * pitch, 1900); };
  const note = (f, when, gain) => play(strings[f] || (strings[f] = pluck(f)), when, gain, 1, 5200, rnd(-.3, .3));
  const strum = (fs, when, gain, up) => (up ? [...fs].reverse() : fs).forEach((f, i) => note(f, when + i * .017, gain));
  const safe = fn => (...a) => {
    const go = () => { if (ready()) try { fn(...a); if (Date.now() - lastListen > 1500) { lastListen = Date.now(); listen(); } } catch (e) { dead = 'bad'; } };
    if (ready() || !on || !ctx) return go();
    const c = ctx, t = Date.now(); c.resume().then(() => { if (ctx === c && Date.now() - t < 400) go(); }).catch(() => {}); // still waking up: play it a moment late, not never
  };
  for (const e of ['touchend', 'click', 'keydown']) document.addEventListener(e, () => { if (on && (!ctx || ctx.state !== 'running' || dead || frozen())) { if (!dead && ctx && ctx.state === 'running') dead = 'bad'; init(); } }, true); // any touch wakes the sound
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ctx) dead = dead || 'away'; } /* start clean after any time away */ if (document.hidden && tune) ctx.suspend().catch(() => {}); if (!document.hidden && on && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); });
  return {
    init, set(v) { if (v && !on && ctx) dead = dead || 'away'; on = v; if (v) { if (ctx) init(); } else { session(); band(); } }, // off and on again is a full restart
    repairs: () => !ctx ? '' : fixes.length ? `Sound restarted ${fixes.length === 1 ? 'once' : fixes.length + ' times'} since opening. Last time it ${fixes[fixes.length - 1]}.` : 'Sound is working normally.',
    healthy: () => !!ctx && ctx.state === 'running' && !dead, music(n) { n = LOOP[n] ? n : ''; if (n !== want) { want = n; band(); } }, playing: () => tune ? tune.n : '', cup(k) { cup = k; },
    // dice colliding in the cup: force 0..1, n dice
    rattle: safe((force, n) => {
      thud(0, 210, 120, .06, .18 + force * .4); // low enough to feel in the hand
      wall(0, .06 + force * .16);
      const hits = 1 + Math.round(rnd(.4, 1) * Math.min(n, 5) * (.4 + force * .5));
      for (let i = 0; i < hits; i++) play(clicks[Math.random() * 12 | 0], rnd(0, .075), (.4 + force * .75) * rnd(.5, 1), rnd(.8, 1.25), 2600 + force * 3800, rnd(-.6, .6));
    }),
    slam: safe(n => {
      thud(0, 150, 46, .34, .95); swish(0, .09, 1400, 320, 1); knock(0, 1.3, .7); wall(0, .5);
      let t = .05; for (let i = 0; i < n + 3; i++) { play(clicks[Math.random() * 12 | 0], t, .8 * Math.pow(.8, i), rnd(.7, 1), 2300, rnd(-.4, .4)); t += rnd(.03, .08); }
    }),
    peek: safe(() => { swish(0, .2, 350, 1100, .3); play(clicks[3], .05, .14, .7, 1500); }),
    cover: safe(() => { swish(0, .1, 900, 300, .1); thud(.12, 130, 60, .14, .35); }), // the thud as the cup lands
    call: safe(() => { duck(2.6); for (const [t, p] of [[0, 1], [.13, 1], [.3, .7]]) { knock(t, p, .9); thud(t, 130, 48, .35, .8); } [220, 329.6, 440].forEach((f, i) => note(f, .32 + i * .03, .45)); }),
    reveal: safe(n => { swish(0, .3, 300, 2200, .28); thud(.02, 95, 48, .5, .6); for (let i = 0; i < n; i++) play(clicks[i], .24 + i * .045, .6, .9 + i * .07, 6000, -.4 + i * .2); }), // one click as each die lands: keep in step with KNOCK and GAP in app.js
    tap: safe(() => knock(0, 1.5, .4)),
    tick: safe((k, wild, met) => { play(clicks[wild ? 7 : 2], 0, .2, 1 + Math.min(k, 16) * .04, 5200); if (met) note(659.3, 0, .22); }), // one counted die in the reveal, quiet and a little higher each time; a soft note when the count reaches the bid
    lose: safe(() => { knock(0, 1.1, .5); knock(.13, .75, .6); }),
    gone: safe(() => { knock(0, 1, .5); knock(.16, .76, .55); knock(.34, .52, .6); thud(.34, 90, 36, .7, .5); }),
    pop: safe(() => { thud(0, 520, 760, .09, .22); thud(.07, 700, 980, .08, .16); }),
    nudge: safe(() => { knock(0, 1.4, .6); knock(.12, 1.4, .6); }),
    good: safe(() => { note(440, 0, .5); note(659.3, .09, .5); }),
    bad: safe(() => { knock(0, .8, .5); knock(.12, .8, .5); }),
    palifico: safe(() => { duck(2); [220, 261.6, 329.6, 311.1, 329.6].forEach((f, i) => note(f, i * .14, .4)); thud(0, 80, 45, .6, .5); thud(.56, 80, 45, .8, .6); }),
    win: safe(() => { duck(5);
      const Am = [220, 261.6, 329.6, 440, 659.3], G = [196, 246.9, 293.7, 392, 587.3], F = [174.6, 261.6, 349.2, 440, 523.3], E = [164.8, 246.9, 329.6, 415.3, 493.9], A = [220, 277.2, 329.6, 440, 554.4, 659.3, 880];
      [[Am, 0], [Am, .3, 1], [Am, .45], [G, .75], [G, 1.05, 1], [F, 1.2], [F, 1.5, 1], [E, 1.65], [E, 1.95, 1], [E, 2.1]].forEach(([c, t, up]) => strum(c, t, .27, up));
      strum(A, 2.55, .36);
      for (let i = 0; i < 7; i++) thud(i * .375, 100, 50, .2, .4); thud(2.55, 110, 42, .9, .8);
    })
  };
})();
