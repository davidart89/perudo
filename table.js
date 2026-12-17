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
  const fresh = t => t && !t.closed && Date.now() - t.ts < LIFE;
  // Which copy of the table wins? Later round first, then a Perudo call beats a raise made at the same moment.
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
    if (!seat) return; mine = Object.assign(mine || {}, extra, { id: me.id, name: me.name || 'Rookie', cup: me.cup, mark: me.mark, bones: me.bones, room: seat.room, joined: seat.joined, ts: Math.max(Date.now(), ((mine && mine.ts) || 0) + 1) });
    P[me.id] = mine; if (!local()) Net.send('p/' + me.id, mine, true);
  }
  function put(patch) { // change the shared table and tell everyone
    const old = T; T = Object.assign({}, T, patch, { v: T && !patch.room ? T.v + 1 : Math.max((T ? T.v : 0) + 1, Date.now()), w: me.id, ts: Date.now() });
    store.set('table', T); sendT(); changed(old);
  }
  const round = patch => put(Object.assign({ phase: 'roll', rid: uid(), n: T.n + 1, bids: [], by: null, undone: null }, patch)); // every new round gets a fresh id
  const tag = p => p.id + ':' + p.joined; // removing someone only removes that visit, so they can come back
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
  let heard = new Set(), onSay = () => {}, said = 0;
  function seated() { const d = early; early = null; sentLog = 0; if (d) readLog(d); Net.send('hi', {}, false); sendLog(); changed(T); }
  function note(sub, d, kept) {
    if (sub === 'hi') { if (seat) { sendT(); sendMe(); sendLog(); } return; }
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
    } else if (sub.startsWith('p/') && d && d.id === sub.slice(2) && d.id !== me.id && typeof d.name === 'string') {
      const was = P[d.id]; if (was && was.ts >= d.ts) return; P[d.id] = d; d.name = d.name.slice(0, 16); d.seen = kept ? Math.min(Date.now(), d.ts) : Date.now(); // go by our own clock, theirs may be off
      if (seat) changed(T);
    }
  }
  let lost = '', going = false; // going: on the way out, so don’t reopen the table
  function drop(why) { const old = T; lost = why; seat = null; T = null; P = {}; mine = null; store.set('seat', null); store.set('table', null); Net.close(); changed(old); lost = ''; }
  const state = subscribed => { if (subscribed) { Net.send('hi', {}, false); if (seat) { sendT(); sendMe(); sentLog = 0; sendLog(); } } if (seat) changed(T); };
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
  const here = () => Object.values(P).filter(p => T && p.room === T.room && !p.left && !T.kicked.includes(tag(p)) && (p.id === me.id || Date.now() - p.seen < 10 * 60e3)).sort((a, b) => a.joined - b.joined || (a.id < b.id ? -1 : 1));
  setInterval(() => { if (!seat) return; if (Date.now() - T.ts > LIFE) return drop('That table has finished.'); sendMe(); sendT(); changed(T); }, 10000);
  const back = () => { if (!document.hidden && seat && !local()) { Net.wake(); sendMe(); } };
  addEventListener('pageshow', back);
  document.addEventListener('visibilitychange', back);
  addEventListener('online', () => seat && !local() && Net.wake());
  const unique = ps => { const used = {}; return ps.map(p => { let n = p.name, k = 2; while (used[n.toLowerCase()]) n = p.name.slice(0, 13) + ' ' + k++; used[n.toLowerCase()] = 1; return { id: p.id, name: n }; }); }; // two Bens become Ben and Ben 2
  const setName = n => { me.name = n; store.set('me', me); };
  const blank = (room, rules, club) => ({ ver: 4, n: 0, room, phase: 'lobby', rid: uid(), players: [], ev: [], bids: [], by: null, first: 0, game: null, kicked: [], closed: false, tap: rules.tap, anyone: rules.anyone, strict: rules.strict, look: rules.look, club: club || null });
  return {
    get on() { return !!seat; }, get t() { return T; }, get code() { return seat && seat.code; }, get me() { return me; }, get local() { return local(); }, get up() { return local() || Net.up(); }, get lost() { return lost; },
    here, note: id => { const p = P[id]; return p && T && p.room === T.room ? p : null; },
    away: id => id !== me.id && !local() && (!P[id] || P[id].left || Date.now() - P[id].seen > 35000),
    onChange(f) { changed = f; },
    resume() { if (local()) sendMe(); else if (seat) Net.open(seat.code, note, state); },
    async create(name, rules) {
      setName(name);
      for (let i = 0; i < 6; i++) {
        const code = String(100 + rand(900)), got = await look(code, true); if (got === 'cancel') { Net.close(); T = null; return got; } if (got === 'offline') { Net.close(); return 'Can’t connect. Check your signal and try again.'; } if (got) continue;
        const room = uid(); sit(code, room); put(blank(room, rules)); sendMe(); changed(null); return '';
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
      if (got) { store.set('table', T); sendMe(); sendT(); } else { put(blank(room, rules, club || uid())); sendMe(); }
      changed(null); seated(); return '';
    },
    onSay(f) { onSay = f; },
    say(text) { text = String(text).trim().slice(0, 120); if (!seat || !T || !text || Date.now() - said < 600) return ''; said = Date.now(); Net.send('say', { k: uid(), id: me.id, room: T.room, text }, false); return text; },
    versus(name, bots, rules) { // sit down with the bots
      if (name) setName(name); const j = Date.now(); Net.close(); seat = { code: '', room: 'bots', joined: j, local: true }; store.set('seat', seat); mine = null; T = null; P = {};
      bots.forEach((b, k) => { P[b.id] = Object.assign({}, b, { room: 'bots', joined: j + 1 + k, ts: j, seen: 9e15 }); }); store.set('bots', P);
      put(blank('bots', Object.assign({}, rules, { tap: true }))); sendMe(); changed(null); this.deal();
    },
    bot(id, patch) { if (!local() || !P[id] || id === me.id) return; Object.assign(P[id], patch); store.set('bots', P); if (seat) changed(T); },
    botCalls(id) { if (local() && T.phase === 'roll') put({ phase: 'open', by: id }); },
    keep() { if (T && !T.club) put({ club: uid() }); },
    history(get, put) { logs = { get, put }; }, sendLog,
    style(patch) { Object.assign(me, patch); store.set('me', me); sendMe(); }, // my cup: travels with my own note, so it never touches the game
    cancel() { if (resolve) resolve('cancel'); },
    dealIn() { if (T.phase === 'roll' && !T.ev.length && !T.bids.length && T.players.length < 8 && !T.players.some(p => p.id === me.id)) put({ players: unique([...T.players, { id: me.id, name: me.name }]) }); },
    deal() { const ps = unique(here().slice(0, 8).map(p => ({ id: p.id, name: p.name }))); round({ game: Date.now(), players: ps, ev: [], first: rand(ps.length) }); },
    set(patch) { put(patch); },
    bid(i, q, f) { if (T.phase === 'roll') put({ bids: [...T.bids, { i, q, f }] }); },
    rolled(rid) { sendMe({ rid, rolled: true, dice: null }); },
    show(rid, dice) { sendMe({ rid, rolled: true, dice }); },
    dudo() { if (T.phase === 'roll') put({ phase: 'open', by: me.id }); },
    lose(i) { if (T.phase === 'open' || T.phase === 'pick') round({ ev: [...T.ev, [i]] }); },
    undo() { if (T.ev.length) round({ phase: 'pick', ev: T.ev.slice(0, -1), undone: [T.ev[T.ev.length - 1], ...(T.undone || [])] }); },
    redo() { if (T.phase === 'pick' && T.undone) round({ ev: [...T.ev, ...T.undone] }); },
    remove(id) {
      const i = T.players.findIndex(p => p.id === id), g = Rules.gameState(T.players, T.ev.flat()), patch = id === me.id ? {} : { kicked: [...T.kicked, P[id] ? tag(P[id]) : id + ':0'] };
      if (T.phase !== 'lobby' && i >= 0 && g.left[i] > 0 && g.winner == null) return round(Object.assign(patch, { ev: [...T.ev, Array(g.left[i]).fill(i)] }));
      if (Object.keys(patch).length) put(patch);
    },
    async leave() {
      if (local()) return drop('');
      going = true;
      this.remove(me.id); const last = here().length < 2; if (last) put({ closed: true }); sendMe({ left: true, dice: null });
      await new Promise(r => setTimeout(r, 250)); going = false; drop('');
    }
  };
})();
