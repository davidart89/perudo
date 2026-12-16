// Cups and tables. Your cup is yours; the table is shared by everyone at it.
const Looks = (() => {
  // ink: how the initials sit in the top of the cup [letter colour, edge highlight]
  const cups = {
    tan: { name: 'Tan', art: 'art/cup.webp', ink: ['#2a1002', '#e9a866'] },
    black: { name: 'Black', art: 'art/cup-black.webp', ink: ['#cf2a1a', '#000'] },
    oxblood: { name: 'Oxblood', art: 'art/cup-oxblood.webp', ink: ['#dfb872', '#2a0505'] },
    copper: { name: 'Copper', art: 'art/cup-copper.webp', ink: ['#1c0600', '#ffdcb8'] },
    wood: { name: 'Carved', art: 'art/cup-wood.webp', ink: ['#1d0d06', '#b98563'] }
  };
  const tables = { rosewood: 'Rosewood', felt: 'Green felt', marble: 'Marble', pub: 'Pub', beach: 'Beach bar' };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const cup = k => has(cups, k) ? k : 'tan', table = k => has(tables, k) ? k : 'rosewood';
  const initials = m => typeof m === 'string' ? m.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) : '';
  // Letters lie flat on the cup's top, seen from the same angle as the artwork (a 400 x 400 drawing).
  function mark(k, m) {
    m = initials(m); if (!m) return ''; const [ink, edge] = cups[cup(k)].ink, size = [0, 62, 50, 38][m.length];
    const t = (dy, c, o) => `<text y="${dy}" fill="${c}" opacity="${o}">${m}</text>`;
    return `<g transform="translate(200 84) scale(1 .66)" font-family="Alegreya,Georgia,serif" font-weight="800" font-size="${size}" text-anchor="middle" dominant-baseline="central" letter-spacing="1" stroke="none">${t(2.2, edge, .55)}${t(0, ink, .9)}</g>`;
  }
  const art = (k, m, cls) => `<svg class="${cls || ''}" viewBox="0 0 400 400" aria-hidden="true"><image href="${cups[cup(k)].art}" width="400" height="400"/>${mark(k, m)}</svg>`;
  return { cups, tables, cup, table, initials, mark, art, small: k => `<img class="mini" src="${cups[cup(k)].art}" alt="">` };
})();
