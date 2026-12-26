// Le Wiki : une liste de fiches, une recherche, des filtres. Les fiches viennent de fiches.js, écrit par build-wiki.mjs.
const { langue: LANGUE, autre: AUTRE, mots: MOTS } = window.LANGUE;
const T = (parts, ...values) => { const key = parts.map((p, i) => p + (i < values.length ? `{${i}}` : '')).join(''); return (MOTS[key] ?? key).replace(/\{(\d+)\}/g, (_, i) => values[i]); };
const CATS = {
  armes: [T`Armes`, 'arme:epee'], lames: [T`L’Aurore Éternelle`, 'lame:aurore'], armures: [T`Armures`, 'armure:cryo'], creatures: [T`Bestiaire`, 'monstre:slime'], boss: [LANGUE === 'en' ? 'Bosses' : 'Boss', 'boss:titan'],
  mondes: [T`Mondes`, 'monde:0'], donjons: [T`Donjons`, 'donjon:0'], materiaux: [T`Matériaux`, 'mat:lcryo'], artisanat: [T`Ateliers`, 'station:etabli'], objets: [T`Objets`, 'potion:fiole'],
  peche: [T`Pêche`, 'canne:1'], cuisine: [T`Cuisine`, null], pnj: [T`Personnages`, 'pnj:forge'], regles: [T`Règles`, 'regle:paliers'], cartes: [T`Champi-Cartes`, 'carte:bouger'],
};
const FILTERS = { type: T`Type`, classe: T`Classe`, rarete: T`Rareté`, palier: T`Palier`, biome: T`Biome`, faiblesse: T`Faiblesse`, milieu: T`Milieu` };
const all = window.WIKI, by = new Map(all.map((e) => [e.id, e])), hueOf = Object.fromEntries(window.RARETES), order = window.RARETES.map(([name]) => name);
const $ = (id) => document.getElementById(id), main = $('contenu'), search = $('search');
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/[’']/g, ' ').toLowerCase();

const make = (tag, props = {}, ...kids) => { const { hue, ...rest } = props, node = Object.assign(document.createElement(tag), rest); if (hue) node.style.setProperty('--hue', hue); node.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false)); return node; };
const icon = (e, big) => make('span', { className: big ? 'gem big' : 'gem', hue: e.hue }, make('img', { src: e.icon, alt: '', loading: 'lazy' }));
const to = (id) => `#/fiche/${encodeURIComponent(id)}`;

// --- Recherche : le nom d'abord, puis la sorte, puis le texte et ce que la fiche contient ---
for (const e of all) {
  const inside = e.parts.flatMap((p) => (p.kind === 'secret' ? [] : [p.title, p.text, ...(p.links ?? p.items ?? []).map((l) => l.name ?? by.get(l.id)?.name)]));
  Object.assign(e, { key: plain(e.name), sort: plain(`${e.kind} ${CATS[e.cat][0]} ${Object.values(e.tags).flat().join(' ')}`), body: plain([e.text, ...e.facts.flat(), ...inside].filter(Boolean).join(' ')) });
}
function find(query) {
  const words = plain(query).split(/\s+/).filter(Boolean), found = [];
  for (const e of all) {
    let score = 0;
    for (const word of words) {
      const at = e.key.indexOf(word), hit = at === 0 ? 12 : at > 0 ? (e.key[at - 1] === ' ' ? 9 : 5) : e.sort.includes(word) ? 3 : e.body.includes(word) ? 1 : 0;
      if (!hit) { score = 0; break; }
      score += hit;
    }
    if (score) found.push([score - e.key.length / 100, e]);
  }
  return found.sort((a, b) => b[0] - a[0]).map(([, e]) => e);
}

// --- Les morceaux d'une page ---
const card = (e) => make('a', { className: 'card', href: to(e.id), hue: e.hue }, icon(e), make('span', {}, make('b', { textContent: e.name }), make('small', { textContent: e.kind })));
const chip = (l) => { const e = by.get(l.id), body = [e && icon(e), make('span', { textContent: e?.name ?? l.name }), l.note && make('em', { textContent: l.note })]; return e ? make('a', { className: 'chip', href: to(e.id), hue: e.hue }, body) : make('span', { className: 'chip' }, body); };
const chips = (links) => make('div', { className: 'chips' }, links.map(chip));
const rows = (list) => make('dl', {}, list.map(([k, v]) => make('div', {}, make('dt', { textContent: k }), make('dd', { textContent: v }))));
const table = ({ head, rows: list }) => make('div', { className: 'scroll', tabIndex: 0, role: 'region', ariaLabel: T`Tableau` }, make('table', {}, make('thead', {}, make('tr', {}, head.map((h) => make('th', { scope: 'col', textContent: h })))), make('tbody', {}, list.map((r) => make('tr', {}, r.map((c) => make('td', { textContent: c })))))));
const PARTS = {
  text: (p) => [], links: (p) => [chips(p.links)], stats: (p) => [rows(p.rows)], table: (p) => [table(p)],
  drops: (p) => [make('ul', { className: 'drops' }, p.links.map((l) => make('li', {}, chip({ ...l, note: '' }), make('b', { textContent: l.note }))))],
  recipe: (p) => [chips(p.items), make('p', { className: 'bill' }, p.at && [T`À fabriquer ici : `, make('a', { href: to(p.at), textContent: by.get(p.at).name })], p.price && make('span', { textContent: p.price })), p.note && make('p', { textContent: p.note })],
  stages: (p) => [make('div', { className: 'stages' }, p.stages.map((s) => make('section', {}, make('h3', { textContent: s.name }), make('small', { textContent: s.at ? T`à ${s.at} points de lien` : T`dès que tu la portes` }), rows(s.rows))))],
  secret: (p) => [make('details', {}, make('summary', { textContent: T`Révéler la synergie` }), p.groups.map((g) => make('div', { hue: g.hue }, make('h3', { textContent: g.name }), chips(g.links))))],
};
const block = (p) => make('section', { className: 'block' }, make('h2', { textContent: p.title }), p.text && make('p', { textContent: p.text }), PARTS[p.kind](p));

function sheet(e) {
  document.title = T`${e.name}, Wiki de Noctilume`;
  main.replaceChildren(make('article', { className: 'sheet', hue: e.hue },
    make('p', { className: 'path' }, make('a', { href: `#/${e.cat}`, textContent: CATS[e.cat][0] })),
    make('aside', {}, icon(e, true), e.gallery && make('div', { className: 'gallery' }, e.gallery.map(([name, src]) => make('figure', {}, make('img', { src, alt: '' }), make('figcaption', { textContent: name })))), rows([[T`Type`, e.kind], ...e.facts])),
    make('div', { className: 'body' }, make('h1', { textContent: e.name }), e.text && make('p', { className: 'lead', textContent: e.text }), e.parts.map(block))));
}

const rank = (key) => (a, b) => (key === 'rarete' ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b, LANGUE, { numeric: true }));
function listing(title, entries, cat) {
  const chosen = {}, grid = make('div', { className: 'grid' }), count = make('p', { className: 'count', role: 'status' }), bar = make('div', { className: 'filters' });
  const passes = (e, except) => Object.entries(chosen).every(([k, v]) => k === except || !v || (k === 'cat' ? e.cat === v : [e.tags[k]].flat().includes(v)));
  const pickers = Object.entries(cat ? FILTERS : { cat: 'Catégorie', rarete: FILTERS.rarete, palier: FILTERS.palier, biome: FILTERS.biome }).map(([key, name]) => {
    const values = [...new Set(entries.flatMap((e) => (key === 'cat' ? e.cat : e.tags[key])).filter(Boolean))].sort(rank(key));
    if (values.length < 2) return null;
    const select = make('select', { onchange: () => { chosen[key] = select.value; select.classList.toggle('on', Boolean(select.value)); draw(); } }, make('option', { value: '', textContent: T`Tous` }), values.map((v) => make('option', { value: v, textContent: key === 'cat' ? CATS[v][0] : v })));
    bar.append(make('label', { textContent: name }, select));
    return { key, select };
  }).filter(Boolean);
  const reset = make('button', { type: 'button', textContent: T`Tout afficher`, onclick: () => { for (const { key, select } of pickers) { chosen[key] = select.value = ''; select.classList.remove('on'); } draw(); } });
  bar.append(reset);
  function draw() {
    const shown = entries.filter((e) => passes(e));
    grid.replaceChildren(...shown.map(card));
    count.textContent = shown.length ? T`${shown.length} fiche${shown.length > 1 ? 's' : ''}` : entries.length ? T`Aucune fiche avec ces filtres.` : T`Aucune fiche ne correspond. Essaie un autre mot.`;
    reset.hidden = !Object.values(chosen).some(Boolean);
    // Un choix qui ne donnerait rien est grisé
    for (const { key, select } of pickers) for (const option of select.options) option.disabled = Boolean(option.value) && !entries.some((e) => passes(e, key) && (key === 'cat' ? e.cat === option.value : [e.tags[key]].flat().includes(option.value)));
  }
  draw();
  document.title = T`${title}, Wiki de Noctilume`;
  main.replaceChildren(make('h1', { textContent: title }), pickers.length ? bar : '', count, grid);
}

function home() {
  document.title = T`Wiki de Noctilume`;
  const lead = by.get('lame:aurore');
  main.replaceChildren(make('h1', { className: 'welcome', textContent: T`Tout ce que la grotte cache, chiffres compris` }),
    make('div', { className: 'doors' }, Object.entries(CATS).map(([id, [name, face]]) => { const list = all.filter((e) => e.cat === id), e = by.get(face) ?? list[0]; return make('a', { className: 'door', href: `#/${id}`, hue: e.hue }, icon(e), make('span', {}, make('b', { textContent: name }), make('small', { textContent: T`${list.length} fiches` }))); })),
    make('a', { className: 'star', href: to(lead.id), hue: lead.hue }, icon(lead, true), make('span', {}, make('b', { textContent: lead.name }), make('span', { textContent: lead.text }))),
    make('p', { className: 'more' }, make('a', { href: '#/tout', textContent: T`Parcourir toutes les fiches` })));
}

// --- Chemins ---
const places = new Map(), tongue = $('langue');
let here = null;
function route() {
  const [, page = '', id = ''] = location.hash.split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  if (here !== null) places.set(here, scrollY);
  const back = here !== null && places.get(location.hash);
  here = location.hash;
  tongue.href = AUTRE + here; // l'autre langue, sur la même fiche
  if (page !== 'chercher') search.value = '';
  const e = page === 'fiche' && by.get(id);
  if (e) sheet(e);
  else if (page === 'chercher') { if (document.activeElement !== search) search.value = id; listing(T`Recherche : ${id}`, find(id)); }
  else if (page === 'tout') listing(T`Toutes les fiches`, all);
  else if (CATS[page]) listing(CATS[page][0], all.filter((x) => x.cat === page), page);
  else if (page) main.replaceChildren(make('h1', { textContent: T`Cette page n’existe pas` }), make('p', {}, make('a', { href: '#/', textContent: T`Revenir à l’accueil du Wiki` })));
  else home();
  if (!page) $('cats').scrollLeft = 0;
  for (const a of $('cats').children) { const on = a.hash === `#/${e ? e.cat : page}`; if (on) { a.setAttribute('aria-current', 'page'); $('cats').scrollLeft = a.offsetLeft - ($('cats').clientWidth - a.offsetWidth) / 2; } else a.removeAttribute('aria-current'); }
  scrollTo(0, clicked ? 0 : back || 0);
  clicked = false;
  if (document.activeElement !== search) main.focus({ preventScroll: true });
}
// Un lien mène en haut de la page ; Retour rend l'endroit où l'on était
let clicked = false;
history.scrollRestoration = 'manual';
document.addEventListener('click', (event) => { if (event.target.closest?.('a[href^="#/"]')) clicked = true; }, true);
// « Aller au contenu » ne doit pas passer pour une adresse du Wiki
document.querySelector('.skip').addEventListener('click', (event) => { event.preventDefault(); main.focus(); });

$('cats').append(...Object.entries(CATS).map(([id, [name]]) => make('a', { href: `#/${id}`, textContent: name })));
let before = '#/';
search.addEventListener('input', () => {
  const text = search.value.trim(), hash = text ? `#/chercher/${encodeURIComponent(text)}` : before;
  if (!location.hash.startsWith('#/chercher')) before = location.hash || '#/';
  // Une seule étape d'historique par recherche : le bouton Retour ramène à la page d'avant
  if (location.hash.startsWith('#/chercher')) history.replaceState(null, '', hash); else history.pushState(null, '', hash);
  route();
});
$('find').addEventListener('submit', (event) => { event.preventDefault(); const first = main.querySelector('.card'); if (search.value.trim() && first) { search.blur(); clicked = true; location.hash = first.hash; } });
addEventListener('keydown', (event) => { if (event.key === '/' && document.activeElement !== search && !event.metaKey && !event.ctrlKey) { event.preventDefault(); search.focus(); search.select(); } });
addEventListener('hashchange', route);
route();
