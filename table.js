// Linked tables. No accounts and no server of our own: phones pass small scrambled notes
// through two free public message relays (MQTT over WebSocket), so either one can fail.
// Every phone holds the whole table, so any phone can drop out and come back.
// Dice are only ever sent once the cups are lifted.
const Net = (() => {
  const RELAYS = (window.PERUDO_RELAYS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']);
  const enc = new TextEncoder(), dec = new TextDecoder();
  let links = [], topic = '', key = null, onNote = null, onState = null, run = 0;
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function packet(head, body) {
    const len = []; let n = body.length; do { let d = n % 128; n = n >> 7; if (n) d |= 128; len.push(d); } while (n);
    const p = new Uint8Array(1 + len.length + body.length); p[0] = head; p.set(len, 1); p.set(body, 1 + len.length); return p;
  }
  function link(url, mine) {
    const L = { up: false, ws: null, heard: 0, wait: 1000, timer: 0 };
    L.close = () => { clearTimeout(L.timer); const w = L.ws; L.ws = null; L.up = false; if (w) { w.onopen = w.onclose = w.onmessage = w.onerror = null; try { w.close(); } catch (e) {} } };
    L.retry = () => { L.close(); if (mine !== run) return; onState(); L.timer = setTimeout(L.open, L.wait); L.wait = Math.min(8000, L.wait * 1.7); };
    L.send = p => { if (L.ws && L.ws.readyState === 1) try { L.ws.send(p); } catch (e) {} };
    L.open = () => {
      L.close(); if (mine !== run) return; let w; try { w = new WebSocket(url, 'mqtt'); } catch (e) { return L.retry(); }
      L.ws = w; w.binaryType = 'arraybuffer'; L.heard = Date.now(); let left = new Uint8Array(0);
      w.onopen = () => L.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('prd' + [...crypto.getRandomValues(new Uint8Array(9))].map(x => x.toString(16).padStart(2, '0')).join(''))]));
      w.onclose = w.onerror = L.retry;
      w.onmessage = m => {
        L.heard = Date.now(); const d = new Uint8Array(m.data), b = new Uint8Array(left.length + d.length); b.set(left); b.set(d, left.length); let i = 0;
        while (i + 1 < b.length) {
          let n = 0, mul = 1, j = i + 1, more = true; while (more && j < b.length) { n += (b[j] & 127) * mul; mul *= 128; more = !!(b[j++] & 128); }
          if (more || j + n > b.length) break; handle(b[i], b.subarray(j, j + n)); i = j + n;
        }
        left = b.slice(i);
      };
      const handle = (h, p) => {
        const k = h >> 4;
        if (k === 2) { if (p[1] !== 0) return L.retry(); L.up = true; L.wait = 1000; L.send(packet(0x82, [0, 1, ...str(topic + '/#'), 0])); }
        else if (k === 9) onState(true);
        else if (k === 3) { const tl = p[0] << 8 | p[1], at = 2 + tl + ((h >> 1 & 3) ? 2 : 0), name = dec.decode(p.subarray(2, 2 + tl)); if (p.length > at) read(name.slice(topic.length + 1), p.slice(at), mine, h & 1); }
      };
    };
    return L;
  }
  async function read(sub, data, mine, kept) {
    try { const t = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12)); if (mine === run) onNote(sub, JSON.parse(dec.decode(t)), kept); } catch (e) {}
  }
  setInterval(() => links.forEach(L => { if (!L.ws) return; if (Date.now() - L.heard > 13000) L.retry(); else if (L.up) L.send(packet(0xC0, [])); }), 5000); // a dead line shows up within seconds
  return {
    async open(code, note, state) {
      this.close(); const mine = run; onNote = note; onState = state;
      const raw = await crypto.subtle.importKey('raw', enc.encode('perudo table 4 ' + code), 'PBKDF2', false, ['deriveBits']);
      const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('rosewood'), iterations: 60000, hash: 'SHA-256' }, raw, 384));
      const k = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
      if (mine !== run) return; key = k; topic = 'prd/' + [...bits.slice(32, 44)].map(x => x.toString(16).padStart(2, '0')).join('');
      links = RELAYS.map(u => link(u, mine)); links.forEach(L => L.open());
    },
    close() { run++; links.forEach(L => L.close()); links = []; },
    wake() { // back from the lock screen: reopen dead lines, and double-check live ones
      links.forEach(L => {
        if (!L.up || Date.now() - L.heard > 13000) { L.wait = 1000; return L.open(); }
        const at = Date.now(), w = L.ws; L.send(packet(0xC0, [])); setTimeout(() => { if (L.ws === w && L.heard < at) { L.wait = 1000; L.open(); } }, 2500);
      });
    },
    up: () => links.some(L => L.up), allUp: () => links.length > 0 && links.every(L => L.up),
    async send(sub, obj, keep) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), k = key, t = topic, ls = links; if (!k) return;
      const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj))));
      const p = packet(keep ? 0x31 : 0x30, [...str(t + '/' + sub), ...iv, ...c]); ls.forEach(L => L.up && L.send(p));
    }
  };
})();

const Table = (() => {
  const uid = () => [...crypto.getRandomValues(new Uint8Array(6))].map(x => x.toString(36).padStart(2, '0')).join('');
  let me = store.get('me', null); if (!me) { me = { id: uid(), name: '' }; store.set('me', me); }
  // seat: the table this phone is sitting at. T: shared table. P: each player's own note.
  let seat = store.get('seat', null), T = seat ? store.get('table', null) : null, P = {}, mine = null, changed = () => {}, lastFix = 0, resolve = null;
  const LIFE = 6 * 3600e3;
  if (!T || T.ver !== 4 || Date.now() - T.ts > LIFE) { seat = null; T = null; store.set('seat', null); store.set('table', null); } // last night's table is over
  const local = () => !!seat && !!seat.local; // a game against the bots: same table, nothing sent anywhere
  if (local()) P = store.get('bots', {}) || {};
  else if (seat) { const c = store.get('crew', null); if (c && c.room === T.room && T.keeper === me.id) P = c.notes; } // this phone was playing the bots
  const isBot = id => String(id).startsWith('bot-');
  const fresh = t => t && !t.closed && Date.now() - t.ts < LIFE;
  // Which copy of the table wins? Later round first, then a Dudo call beats a raise made at the same moment.
  const called = t => t.phase === 'open' ? 1 : 0;
  const newer = (a, b) => {
    if (!b) return true;
    if (a.room !== b.room && a.club && a.club === b.club) { // two friends opened the same saved room at once: a running game wins, then the later one
      const live = t => fresh(t) && t.n > 0; if (fresh(a) !== fresh(b)) return fresh(a); if (live(a) !== live(b)) return live(a);
    }
    if (a.room === b.room) { if (a.n !== b.n) return a.n > b.n; if (a.rid === b.rid && called(a) !== called(b)) return called(a) > called(b); }
    return a.v > b.v || (a.v === b.v && a.w > b.w);
  };
  const sendT = () => T && !local() && Net.send('table', T, true);
  function sendMe(extra) {
    if (!seat) return; mine = Object.assign(mine || {}, extra, { id: me.id, name: me.name || 'Guest', cup: me.cup, mark: me.mark, bones: me.bones, bots: 3, rules: 2, dim: document.hidden ? 1 : 0, room: seat.room, joined: seat.joined, ts: Math.max(Date.now(), ((mine && mine.ts) || 0) + 1) });
    P[me.id] = mine; if (!local()) Net.send('p/' + me.id, mine, true);
  }
  function put(patch) { // change the shared table and tell everyone
    const old = T; T = Object.assign({}, T, patch, { v: T && !patch.room ? T.v + 1 : Math.max((T ? T.v : 0) + 1, Date.now()), w: me.id, ts: Date.now() });
    store.set('table', T); sendT(); changed(old);
  }
  const round = patch => put(Object.assign({ phase: 'roll', rid: uid(), n: T.n + 1, bids: [], by: null, cz: null, undone: null }, patch)); // every new round gets a fresh id
  const tag = p => p.id + ':' + p.joined; // removing someone only removes that visit, so they can come back
  // Bots at a table with friends. T.bots says who is seated, T.keeper which phone plays them. To everyone else a bot is just
  // another player's note. Its dice stay on the keeper's phone until a call, so if another phone takes over it has to roll again.
  const crewed = () => !!(T && T.bots && T.bots.length), seatOf = p => ((T && T.bots) || []).some(b => 'bot-' + b.k === p.id && b.j === p.joined);
  const sendBot = p => { p.ts = Math.max(Date.now(), (p.ts || 0) + 1); p.seen = Date.now(); Net.send('p/' + p.id, Object.assign({}, p, { hand: undefined, seen: undefined }), true); };
  const saveCrew = () => store.set('crew', { room: T.room, notes: Object.fromEntries(Object.entries(P).filter(([id]) => isBot(id))) });
  let crewKey = '';
  // Each phone's note says which bots it can play: bots 1 is the first five, 2 knows the six added in 2.7, 3 the three Beginners added in 3.8 (`since` in brain.js).
  // A phone on an older version shows a newer bot as an ordinary player and would never move for it, so it must not be the one playing them.
  const since = k => (Brain.BOTS[k] || {}).since || 1, fit = p => !!p && (p.bots || 0) >= Math.max(1, ...((T && T.bots) || []).map(b => since(b.k)));
  function crew() { // the keeper speaks for the bots
    if (!seat || !T || local() || T.keeper !== me.id) return; crewKey = T.room + JSON.stringify(T.bots || []);
    for (const b of T.bots || []) {
      const o = Brain.BOTS[b.k], id = 'bot-' + b.k, was = P[id]; if (!o) continue;
      P[id] = Object.assign(was && was.room === T.room && was.joined === b.j ? was : { ts: was ? was.ts : 0 }, { id, name: o.name, cup: o.cup, bones: o.bones, mark: o.mark, room: T.room, joined: b.j, left: false }); sendBot(P[id]);
    }
    for (const p of Object.values(P)) if (isBot(p.id) && p.room === T.room && !p.left && !seatOf(p)) { p.left = true; sendBot(p); }
    saveCrew();
  }
  // Past games travel too, so a phone that missed a night catches up from the others.
  let logs = { get: () => [], put: () => false }, sentLog = 0, early = null;
  let logDue = 0;
  function sendLog() { // at most one every 4 seconds, but never skipped
    if (logDue || !seat || !T || local()) return; const wait = sentLog + 4000 - Date.now(); if (wait > 0) { logDue = setTimeout(() => { logDue = 0; sendLog(); }, wait); return; }
    const games = logs.get(); if (games.length) { sentLog = Date.now(); Net.send('log', { club: T.club || '', room: T.room, games }, true); }
  }
  function readLog(d) {
    if (!d || !Array.isArray(d.games)) return; if (!seat || !T) { early = d; return; }
    if (T.club ? d.club === T.club || d.room === T.room : d.room === T.room) if (logs.put(d.games)) setTimeout(sendLog, 500 + Math.random() * 3000); // they’re missing some of ours
  }
  // Table rules (since 2.8). T.ones: bids on ones are allowed. T.same: the same number of dice with a higher face is allowed. Both left out
  // or false are the house rules, which is all a phone on 2.7 or older knows, so those two only ever stand while every phone at the table
  // says `rules: 1` in its note. An older phone sitting down puts the table back on the house rules for bids (T.plain says who, for a note on
  // every phone). T.book only remembers that "House rules" was switched off as a whole; the rules themselves are always the plain fields.
  // Since 3.0 the note says `rules: 2`: that phone also knows Calza (T.calza) and "One-die players can change the face" (T.flip). Those two
  // stand only while every phone says 2, and an older one sitting down switches them off the same way (T.plain2, its own field so that the
  // older phone doesn't show the note about bids).
  // A die won back with Calza: T.ev gets an empty entry for that round, which a phone on any older version reads as "nobody lost", and
  // T.won says who won it ({ game, at: { round's place in T.ev: seat } }). losses() is the list Rules.gameState wants, with those in.
  const behind = lv => here().filter(p => !isBot(p.id) && !(p.rules >= (lv || 1)));
  const losses = t => { t = t || T; const w = t.won && t.won.game === t.game ? t.won.at || {} : {}; return t.ev.flatMap((e, k) => e.length || w[k] == null ? e : [Rules.won(w[k])]); };
  function tidy() { // an older phone is here: switch off what it doesn't know. The first phone on this version does it, once, for both kinds
    if (!seat || !T || local()) return; const old1 = T.ones || T.same ? behind(1) : [], old2 = T.calza || T.flip ? behind(2) : []; if (!old1.length && !old2.length) return;
    const first = here().find(p => !isBot(p.id) && p.rules >= 2 && (p.id === me.id || !api.away(p.id))); if (!first || first.id !== me.id) return;
    put(Object.assign({ book: false }, old1.length ? { ones: false, same: false, plain: { k: uid(), who: old1[0].name } } : {}, old2.length ? { calza: false, flip: false, plain2: { k: uid(), who: old2[0].name } } : {}));
  }
  let heard = new Set(), onSay = () => {}, said = 0;
  function seated() { const d = early; early = null; sentLog = 0; if (d) readLog(d); Net.send('hi', {}, false); sendLog(); changed(T); }
  function note(sub, d, kept) {
    if (sub === 'hi') { if (seat) { sendT(); sendMe(); crew(); sendLog(); } return; }
    if (sub === 'log') return readLog(d);
    if (sub === 'say') { // banter: arrives once per relay, so keep the first copy; never stored by the relays
      if (!seat || !T || !d || d.room !== T.room || d.id === me.id || typeof d.text !== 'string' || typeof d.k !== 'string' || heard.has(d.k)) return; heard.add(d.k); if (heard.size > 300) heard = new Set([...heard].slice(-100));
      const p = P[d.id]; if (!p || p.room !== T.room || T.kicked.includes(tag(p))) return; const text = d.text.trim().slice(0, 120); if (text) onSay({ id: p.id, name: p.name, text }); return;
    }
    if (sub === 'table') {
      if (!d || typeof d.v !== 'number' || !Array.isArray(d.players) || !Array.isArray(d.ev) || !Array.isArray(d.bids)) return;
      if (!seat) { if (resolve) { if (newer(d, T)) T = d; if (fresh(T)) resolve(T); } return; }
      if (!newer(d, T)) { if (newer(T, d) && Date.now() - lastFix > 3000) { lastFix = Date.now(); sendT(); } return; }
      const moved = d.room !== seat.room; if (moved && !(d.club && T.club === d.club)) return drop('That table has closed.');
      if (moved) { seat.room = d.room; store.set('seat', seat); mine = null; }
      const old = T; T = d; store.set('table', T);
      if (T.kicked.includes(tag({ id: me.id, joined: seat.joined }))) return drop('You were removed from the table.');
      if (moved) sendMe(); changed(old); if (seat && T.closed && !going) put({ closed: false }); // someone shut it while this phone was asleep
      if (seat) tidy();
    } else if (sub.startsWith('p/') && d && d.id === sub.slice(2) && d.id !== me.id && typeof d.name === 'string') {
      const was = P[d.id]; if (was && was.ts >= d.ts) return;
      if (isBot(d.id) && seat && T && T.keeper === me.id && was && was.joined === d.joined) { was.ts = d.ts; return sendBot(was); } // the last keeper hasn't heard yet
      P[d.id] = d; d.dimAt = d.dim ? (was && was.dimAt) || Date.now() : 0; d.name = d.name.slice(0, 16); d.seen = kept ? Math.min(Date.now(), d.ts) : Date.now(); // go by our own clock, theirs may be off
      if (seat) { changed(T); tidy(); }
    }
  }
  let lost = '', going = false; // going: on the way out, so don’t reopen the table
  function drop(why) { const old = T; lost = why; seat = null; T = null; P = {}; mine = null; store.set('seat', null); store.set('table', null); Net.close(); changed(old); lost = ''; }
  const state = subscribed => { if (subscribed) { Net.send('hi', {}, false); if (seat) { sendT(); sendMe(); crew(); sentLog = 0; sendLog(); } } if (seat) changed(T); };
  const look = (code, making) => new Promise(done => { // is anyone at this table?
    T = null; P = {}; early = null; let t, since = 0; const began = Date.now(); const ask = setInterval(() => { // keep asking, in case a relay is slow
      if (!since && Date.now() - began > (navigator.onLine === false ? 1500 : 11000)) return end('offline');
      Net.send('hi', {}, false); if (!since) return; const n = Date.now() - since;
      if (n > (Net.allUp() ? making ? 1800 : 4000 : making ? 3000 : 8000)) end(null);
    }, 700);
    const end = v => { clearInterval(ask); clearTimeout(t); resolve = null; done(v); };
    resolve = end; t = setTimeout(() => end(since ? null : 'offline'), 16000);
    Net.open(code, note, s => { if (s) { since = since || Date.now(); Net.send('hi', {}, false); } if (seat) state(s); }).catch(() => end('offline'));
  });
  function sit(code, room, host) { const j = Date.now(); seat = { code, room, joined: j }; mine = null; store.set('seat', seat); }
  const here = () => Object.values(P).filter(p => T && p.room === T.room && !p.left && (!isBot(p.id) || local() || seatOf(p)) && !T.kicked.includes(tag(p)) && (p.id === me.id || Date.now() - p.seen < 10 * 60e3)).sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
  setInterval(() => { if (!seat) return; if (Date.now() - T.ts > LIFE) return drop('That table has finished.'); sendMe(); sendT(); crew(); changed(T); tidy(); }, 10000);
  const back = () => { if (document.hidden && seat && !local()) sendMe(); if (!document.hidden && seat && !local()) { Net.wake(); sendMe(); } };
  addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', back);
  addEventListener('online', () => seat && !local() && Net.wake());
  const unique = ps => { const used = {}; return ps.map(p => { let n = p.name, k = 2; while (used[n.toLowerCase()]) n = p.name.slice(0, 13) + ' ' + k++; used[n.toLowerCase()] = 1; return { id: p.id, name: n }; }); }; // two Bens become Ben and Ben 2
  const setName = n => { me.name = n; store.set('me', me); };
  const blank = (room, rules, club) => ({ ver: 4, n: 0, room, phase: 'lobby', rid: uid(), players: [], ev: [], bids: [], by: null, first: 0, game: null, kicked: [], closed: false, tap: rules.tap, anyone: rules.anyone, strict: rules.strict, duel: !!rules.duel, ones: !!rules.ones, same: !!rules.same, flip: !!rules.flip, calza: !!rules.calza, book: !!rules.book, look: rules.look, club: club || null });
  const api = {
    get on() { return !!seat; }, get t() { return T; }, get code() { return seat && seat.code; }, get me() { return me; }, get local() { return local(); }, get up() { return local() || Net.up(); }, get lost() { return lost; },
    here, note: id => { const p = P[id]; return p && T && p.room === T.room ? p : null; },
    away: id => id !== me.id && !local() && (!P[id] || P[id].left || Date.now() - P[id].seen > 35000 || (!!P[id].dimAt && Date.now() - P[id].dimAt > 35000)), // gone, or still connected but put away
    onChange(f) { changed = f; },
    resume() { if (local()) sendMe(); else if (seat) Net.open(seat.code, note, state); },
    async create(name, rules) {
      setName(name);
      for (let i = 0; i < 6; i++) {
        const code = String(1000 + rand(9000)), got = await look(code, true); if (got === 'cancel') { Net.close(); T = null; return got; } if (got === 'offline') { Net.close(); return 'Can’t connect. Check your signal and try again.'; } if (got) continue;
        const room = uid(); sit(code, room); T = null; put(blank(room, rules)); sendMe(); changed(null); return ''; // T = null: a relay may still hold the last, closed table on this code, and nothing of it (its bots least of all) belongs at a new one
      }
      return 'Couldn’t find a free code. Try again.';
    },
    async join(name, code) {
      setName(name); const got = await look(code, false);
      if (got === 'cancel') { Net.close(); T = null; return got; }
      if (got === 'offline' || !got) { Net.close(); T = null; return got ? 'Can’t connect. Check your signal and try again.' : 'No table with that code right now. Check the number, or open it yourself.'; }
      sit(code, got.room); store.set('table', T); sendMe(); sendT(); changed(null); seated(); return '';
    },
    async enter(name, code, club, rules) { // a saved room: walk in if friends are there, open it if not
      setName(name); const got = await look(code, true);
      if (got === 'cancel') { Net.close(); T = null; return got; }
      if (got === 'offline') { Net.close(); T = null; return 'Can’t connect. Check your signal and try again.'; }
      if (got && club && got.club !== club) { Net.close(); T = null; return `Another table is using ${code} right now. If it’s your friends, type the code and tap Join.`; }
      const room = got ? got.room : uid(); sit(code, room);
      if (got) { store.set('table', T); sendMe(); sendT(); } else { T = null; put(blank(room, rules, club || uid())); sendMe(); }
      changed(null); seated(); return '';
    },
    onSay(f) { onSay = f; },
    say(text) { text = String(text).trim().slice(0, 120); if (!seat || !T || !text || Date.now() - said < 600) return ''; said = Date.now(); Net.send('say', { k: uid(), id: me.id, room: T.room, text }, false); return text; },
    versus(name, bots, rules) { // sit down with the bots
      if (name != null) setName(name); const j = Date.now(); Net.close(); seat = { code: '', room: 'bots', joined: j, local: true }; store.set('seat', seat); mine = null; T = null; P = {};
      bots.slice(0, this.BOTS).forEach((b, k) => { P[b.id] = Object.assign({}, b, { room: 'bots', joined: j + 1 + k, ts: j, seen: 9e15 }); }); store.set('bots', P);
      put(blank('bots', Object.assign({}, rules, { tap: true }))); sendMe(); changed(null); this.deal();
    },
    bot(id, patch) { if (!isBot(id) || !P[id] || !seat || (!local() && T.keeper !== me.id)) return; Object.assign(P[id], patch); if (local()) store.set('bots', P); else { sendBot(P[id]); saveCrew(); } if (seat) changed(T); },
    botCalls(id, calza) { if ((local() || T.keeper === me.id) && T.phase === 'roll' && (!calza || this.calzaOk(T.players.findIndex(p => p.id === id)))) put({ phase: 'open', by: id, cz: calza ? T.rid : null }); },
    botSays(id, text) { if (local() || !T) return; const k = uid(); heard.add(k); Net.send('say', { k, id, room: T.room, text }, false); },
    isBot, get bots() { return ((T && T.bots) || []).map(b => b.k); },
    BOTS: 5, get botRoom() { return Math.max(0, Math.min(this.BOTS, 8 - here().filter(p => !isBot(p.id)).length)); }, // at most five bots, and eight seats in all with people first
    seatBots(keys) { // between games; whoever adds them, their phone plays them. Bots can't hear, so bids go through the app
      keys = [...new Set(keys)].slice(0, this.botRoom); const had = T.bots || [], j = Date.now(), bots = keys.map((k, i) => had.find(b => b.k === k) || { k, j: j + i });
      put(Object.assign({ bots, keeper: me.id }, bots.length && !T.tap ? { tap: true, bids: [] } : {})); crew(); changed(T);
    },
    keeps(calm) { // is it this phone's job to play the bots? calm: how long it has been awake and connected
      if (!seat || !T || local() || calm < 1500) return false;
      if (T.keeper === me.id) { if (crewKey !== T.room + JSON.stringify(T.bots || [])) crew(); if (crewed() && !T.tap && T.phase !== 'open') put({ tap: true, bids: [] }); return crewed(); }
      if (!crewed()) return false; const k = P[T.keeper], gone = !k || k.left || k.room !== T.room || T.kicked.includes(tag(k));
      if (!gone && !fit(k) && calm >= 3000) { const able = here().find(p => !isBot(p.id) && fit(p) && (p.id === me.id || !this.away(p.id))); if (able && able.id === me.id) { put({ keeper: me.id }); crew(); } return false; } // an older phone has the bots and doesn't know one of them: the first phone that does takes them
      if (gone ? calm < 6000 : calm < 15000 || !this.away(T.keeper)) return false; // only step in when sure it's them and not us
      const next = here().find(p => !isBot(p.id) && (p.id === me.id || (p.bots && fit(p) && !this.away(p.id)))); if (next && next.id === me.id) { put({ keeper: me.id }); crew(); } return false;
    },
    again() { if (T.phase !== 'lobby') round({}); }, // same round, fresh dice
    keep() { if (T && !T.club) put({ club: uid() }); },
    history(get, put) { logs = { get, put }; }, sendLog,
    style(patch) { Object.assign(me, patch); store.set('me', me); sendMe(); }, // my cup: travels with my own note, so it never touches the game
    cancel() { if (resolve) resolve('cancel'); },
    dealIn() { if (T.phase === 'roll' && !T.ev.length && !T.bids.length && T.players.length < 8 && !T.players.some(p => p.id === me.id)) put({ players: unique([...T.players, { id: me.id, name: me.name }]) }); },
    // A new game seats the bots afresh: people keep their order round the table, the bots are shuffled in among them.
    mixBots(ps) { const out = ps.filter(p => !isBot(p.id)), bots = ps.filter(p => isBot(p.id)); for (let k = bots.length - 1; k > 0; k--) { const j = rand(k + 1); [bots[k], bots[j]] = [bots[j], bots[k]]; } bots.forEach(b => out.splice(rand(out.length + 1), 0, b)); return out; },
    deal() { const h = here(), people = h.filter(p => !isBot(p.id)).slice(0, 8), spare = h.filter(p => isBot(p.id)).slice(0, Math.min(this.BOTS, 8 - people.length)), ps = this.mixBots(unique(h.filter(p => people.includes(p) || spare.includes(p)).map(p => ({ id: p.id, name: p.name })))); round({ game: Date.now(), players: ps, ev: [], won: null, first: rand(ps.length), undos: [], und: null, die: null }); }, // a new game gives everyone their undo back
    set(patch) { put(patch); },
    get behind() { return !local() && !!seat && !!T && behind().length > 0; }, // someone here is on a version from before the table rules
    lacks(patch) { const lv = patch.calza || patch.flip ? 2 : patch.ones || patch.same ? 1 : 0; return !!lv && !local() && !!seat && !!T && behind(lv).length > 0; }, // someone here is on a version that doesn't know a rule this would switch on
    rules(patch) { if (this.lacks(patch)) return false; put(patch); return true; }, // the newer rules need every phone to know them
    losses, game() { return Rules.gameState(T.players, losses(), 5, { duel: T.duel }); },
    bid(i, q, f) { // the last word: only the player whose turn it is, and only a bid that beats the one before it on this table
      if (T.phase !== 'roll') return false; const g = this.game(), last = T.bids[T.bids.length - 1] || null, now = last ? Rules.nextAlive(g.left, last.i) : g.starter == null ? T.first : g.starter;
      if (i !== now || !g.left[i] || !Rules.canBid(last, { q, f }, { strict: !!T.strict, palifico: g.palifico, total: g.total, ones: !!T.ones, same: !!T.same, free: !!T.flip && g.left[i] === 1 }).ok) return false;
      put({ bids: [...T.bids, { i, q, f }] }); return true;
    },
    rolled(rid) { sendMe({ rid, rolled: true, dice: null }); },
    show(rid, dice) { sendMe({ rid, rolled: true, dice }); },
    dudo() { if (T.phase === 'roll') put({ phase: 'open', by: me.id, cz: null }); },
    // Calza: the call that the last bid is exactly right. Any player with dice except the bidder, whoever's turn it is, at a table that has
    // the rule on; never in a palifico round or with two players left. T.cz holds the round it was called in, so nothing stale can turn a
    // later Dudo call into one. Where bids are out loud the table can't know the bidder, so anyone with dice may call.
    calzaOk(i) { if (!T || !T.calza || T.phase !== 'roll' || i < 0) return false; const g = this.game(), l = T.bids[T.bids.length - 1]; return Rules.canCalza(g) && g.left[i] > 0 && (T.tap ? !!l && l.i !== i : true); },
    get czCall() { return !!T && T.phase !== 'roll' && !!T.cz && T.cz === T.rid; }, // the call on the table is a Calza
    callCalza() { if (!this.calzaOk(T.players.findIndex(p => p.id === me.id))) return false; put({ phase: 'open', by: me.id, cz: T.rid }); return true; },
    gain(i) { if ((T.phase === 'open' || T.phase === 'pick') && this.czCall) round({ ev: [...T.ev, []], won: { game: T.game, at: Object.assign({}, T.won && T.won.game === T.game ? T.won.at : {}, { [T.ev.length]: i }) }, die: null }); }, // exactly right: the caller takes a die back (never above five) and starts the next round
    lose(i, hand) { if (T.phase === 'open' || T.phase === 'pick') { const rid = uid(); round({ rid, ev: [...T.ev, [i]], die: hand ? { rid, e: T.ev.length + 1, by: me.id } : null }); } }, // hand: someone tapped who lost (the app could not work it out), so die says who tapped and they can take a mis-tap back
    // Undo is for a slip of the hand, and only your own: your latest bid (until the next player bids or calls), your Dudo call (the app only
    // offers it until your phone shows the dice) or your own tap on who lost a die, where the app did not work the loser out itself (until the
    // next bid). Nobody can undo what another player or a bot did, and once the dice are counted the round stands. T.und is the last undo: who
    // did it and what it took back, for every phone to show, and the point the table was left at, which can't be stepped back from again.
    // T.undos lists who has used their one undo, each marked with its game, so a deal from a phone on an older version (which leaves
    // the list alone) still hands them back. Phones on 2.6 to 2.8 can still undo someone else's bid or call, or give a die back after
    // a round they ended themselves; this version shows the note and plays on.
    undoable() {
      if (!seat || !T || !Array.isArray(T.players)) return null; const b = T.bids.length, e = T.ev.length, u = T.und, at = { rid: T.rid, b, e }, id = k => (T.players[k] || {}).id;
      if (T.phase === 'open') return T.by === me.id ? Object.assign(at, { kind: 'call', who: me.id }, this.czCall ? { cz: 1 } : {}) : null;
      if (T.phase !== 'roll' || (u && u.rid === T.rid && u.b === b && u.e === e)) return null; // just undone: never a second step back
      if (b) { const l = T.bids[b - 1]; return id(l.i) === me.id ? Object.assign(at, { kind: 'bid', who: me.id, q: l.q, f: l.f }) : null; }
      const d = T.die, last = T.ev[e - 1]; if (d && d.by === me.id && d.rid === T.rid && d.e === e && last && last.length === 1) return Object.assign(at, { kind: 'die', who: id(last[0]) }); // never someone leaving or being removed
      return null;
    },
    get undid() { return !!(T && (T.undos || []).includes(T.game + ':' + me.id)); }, // my one undo for this game is used
    undo(a) { // a: what the button showed. The table has the last word, like bid(): a tap that arrives late does nothing
      const u = this.undoable(); if (!u || !a || a.kind !== u.kind || a.rid !== u.rid || a.b !== u.b || a.e !== u.e || this.undid || !T.players.some(p => p.id === me.id)) return false;
      const undos = [...(T.undos || []).filter(x => String(x).startsWith(T.game + ':')), T.game + ':' + me.id], und = { k: uid(), by: me.id, kind: u.kind, who: u.who, q: u.q, f: u.f, cz: u.cz };
      if (u.kind === 'bid') put({ bids: T.bids.slice(0, -1), undos, und: Object.assign(und, { rid: T.rid, b: u.b - 1, e: u.e }) }); // same dice, the turn goes back to the bidder
      else { const rid = uid(), ev = u.kind === 'die' ? T.ev.slice(0, -1) : T.ev; round({ rid, ev, die: null, undos, und: Object.assign(und, { rid, b: 0, e: ev.length }) }); } // the dice may have been seen, so everyone rolls again; nobody loses, same starter
      return true;
    },
    remove(id) {
      const i = T.players.findIndex(p => p.id === id), g = this.game(), patch = id === me.id ? {} : { kicked: [...T.kicked, P[id] ? tag(P[id]) : id + ':0'] }; if (isBot(id) && T.bots) patch.bots = T.bots.filter(b => 'bot-' + b.k !== id);
      if (T.phase !== 'lobby' && i >= 0 && g.left[i] > 0 && g.winner == null) return round(Object.assign(patch, { ev: [...T.ev, Array(g.left[i]).fill(i)] }));
      if (Object.keys(patch).length) put(patch);
    },
    async leave() {
      if (local()) return drop('');
      going = true;
      if (crewed()) { const stay = here().filter(p => !isBot(p.id) && p.id !== me.id); if (stay.length) for (const b of [...T.bots]) if (!stay.some(p => (p.bots || 0) >= since(b.k))) this.remove('bot-' + b.k); } // nobody left who can play this bot: it leaves with me
      this.remove(me.id); const last = here().filter(p => !isBot(p.id)).length < 2; if (last) put({ closed: true }); sendMe({ left: true, dice: null });
      await new Promise(r => setTimeout(r, 250)); going = false; drop('');
    }
  };
  return api;
})();
