// Cups, dice and tables. Your cup and dice are yours; the table is shared by everyone at it.
const Looks = (() => {
  // ink: how the initials sit in the top of the cup [letter colour, edge highlight]
  const cups = {
    tan: { name: 'Tan', art: 'art/cup.webp', ink: ['#2a1002', '#e9a866'] },
    black: { name: 'Black', art: 'art/cup-black.webp', ink: ['#cf2a1a', '#000'] },
    oxblood: { name: 'Oxblood', art: 'art/cup-oxblood.webp', ink: ['#dfb872', '#2a0505'] },
    copper: { name: 'Copper', art: 'art/cup-copper.webp', ink: ['#1c0600', '#ffdcb8'] },
    wood: { name: 'Carved', art: 'art/cup-wood.webp', ink: ['#1d0d06', '#b98563'] },
    rawhide: { name: 'Rawhide', art: 'art/cup-rawhide.webp', ink: ['#2a1204', '#e2b27c'] },
    clay: { name: 'Clay', art: 'art/cup-clay.webp', ink: ['#3a1206', '#f0b48c'] },
    jade: { name: 'Jade', art: 'art/cup-jade.webp', ink: ['#f2dc9c', '#06200f'] },
    steel: { name: 'Gunmetal', art: 'art/cup-steel.webp', ink: ['#8fe6ff', '#000'] }
  };
  const tables = { rosewood: 'Rosewood', felt: 'Green felt', marble: 'Marble', pub: 'Pub', beach: 'Beach bar', saloon: 'Saloon', cantina: 'Cantina', teahouse: 'Tea house', neon: 'Neon' };
  const dice = { bone: 'Bone', red: 'Casino', black: 'Black & gold', brass: 'Amber', sea: 'Sea', ivory: 'Ivory', turq: 'Turquoise', lacquer: 'Lacquer', neon: 'Neon' };
  const sets = { // one tap for all three
    classic: { name: 'Classic', cup: 'tan', dice: 'bone', table: 'rosewood' },
    casino: { name: 'Casino', cup: 'black', dice: 'red', table: 'felt' },
    roller: { name: 'High roller', cup: 'oxblood', dice: 'black', table: 'marble' },
    pirate: { name: 'Pirate', cup: 'copper', dice: 'brass', table: 'pub' },
    beach: { name: 'Beach', cup: 'wood', dice: 'sea', table: 'beach' },
    saloon: { name: 'Saloon', cup: 'rawhide', dice: 'ivory', table: 'saloon' },
    cantina: { name: 'Cantina', cup: 'clay', dice: 'turq', table: 'cantina' },
    teahouse: { name: 'Tea house', cup: 'jade', dice: 'lacquer', table: 'teahouse' },
    neon: { name: 'Neon', cup: 'steel', dice: 'neon', table: 'neon' }
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const cup = k => has(cups, k) ? k : 'tan', table = k => has(tables, k) ? k : 'rosewood', bones = k => has(dice, k) ? k : 'bone';
  const die = (k, f, v) => bones(k) === 'bone' ? `art/d${f}${v}.webp` : `art/d-${k}-${f}${v}.webp`;
  const initials = m => typeof m === 'string' ? m.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) : '';
  // Letters lie flat on the cup's top, seen from the same angle as the artwork (a 400 x 400 drawing).
  function mark(k, m) {
    m = initials(m); if (!m) return ''; const [ink, edge] = cups[cup(k)].ink, size = [0, 62, 50, 38][m.length];
    const t = (dy, c, o) => `<text y="${dy}" fill="${c}" opacity="${o}">${m}</text>`;
    return `<g transform="translate(200 84) scale(1 .66)" font-family="Alegreya,Georgia,serif" font-weight="800" font-size="${size}" text-anchor="middle" dominant-baseline="central" letter-spacing="1" stroke="none">${t(2.2, edge, .55)}${t(0, ink, .9)}</g>`;
  }
  const crown = '<image href="art/crown.webp" x="91.3" y="-38.6" width="217.4" height="217.4"/>'; // sits on the rim, around the initials
  const art = (k, m, cls, king) => `<svg class="${cls || ''}" viewBox="0 0 400 400" aria-hidden="true"><image href="${cups[cup(k)].art}" width="400" height="400"/>${mark(k, m)}${king ? crown : ''}</svg>`;
  return { cups, tables, dice, sets, cup, table, bones, die, crown, initials, mark, art, small: k => `<img class="mini" src="${cups[cup(k)].art}" alt="">` };
})();
