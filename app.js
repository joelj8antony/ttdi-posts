const BUILD = '20261229015116';
/* Things To Do. Static app: data.json is built from the team sheet by build/build_data.py */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const main = $('#main'), sheet = $('#sheet'), panel = $('.sheet-panel'), toastEl = $('#toast');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GROUPS = {eat:'Eat', coffee:'Coffee & bakes', bars:'Bars', do:'Do', shop:'Markets & shops', care:'Health & beauty', learn:'Schools & classes', services:'Services'};
const TYPES = {christmas:'Christmas', nye:"New Year's Eve", menu:'Festive menus', recurring:'Every week', event:'Events'};
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
// Areas come from areas.json: key -> [short name, long name, region, centre lat, centre lon, places, events]. Each area's places live in a/<key>.json and load when needed.
let AREAS = {ttdi: ['TTDI', 'Taman Tun Dr Ismail', 'KL', 3.1465, 101.6265]};
const REGIONS = {KL: 'Kuala Lumpur', PJ: 'Petaling Jaya', SEL: 'Selangor and Putrajaya'};
const cityOf = a => a === 'cy' ? 'Putrajaya' : {KL: 'Kuala Lumpur', PJ: 'Petaling Jaya Selangor', SEL: 'Selangor'}[(AREAS[a] || [])[2]] || '';
let ALL = null, AREA = 'ttdi';
const isHome = () => AREA === 'ttdi', centreOf = a => [AREAS[a][3], AREAS[a][4]];
const loaded = {ttdi: Promise.resolve(true)};
let LOGOS = {};
function loadArea(a) {
  if (!AREAS[a]) return Promise.resolve(false);
  return loaded[a] || (loaded[a] = fetch(`a/${a}.json?v=${BUILD}`).then(r => { if (!r.ok) throw 0; return r.json(); }).then(x => {
    for (const p of x.places) { p.area = a; if (p.o) { p.dir = 1; delete p.o; } const l = LOGOS[p.id]; if (l) for (const k in l) if (!p[k]) p[k] = l[k]; }
    ALL.places = ALL.places.concat(x.places); PARK.carparks = PARK.carparks.concat((x.parking || []).map(c => ({...c, area: a}))); return true;
  }).catch(() => { delete loaded[a]; return false; }));
}
// which area file an id lives in: moved ids are listed in areas.json, the rest carry the area key in front
const areaOfId = id => (ALL.moved || {})[id] || (/^([A-Z]+)-/.exec(id) || [])[1]?.toLowerCase();
const needFor = ids => Promise.all([...new Set(ids.filter(i => !byId(i)).map(areaOfId))].filter(a => AREAS[a] && a !== 'ttdi').map(loadArea));
// D is what the current area shows. ALL is everything loaded so far, so saved items and shared links work from any area.
function useArea() {
  const own = e => isHome() ? !e.area : e.area === AREA || ALL.also[e.id] === AREA, reg = AREAS[AREA][2], ra = e => e.area || ALL.also[e.id];
  D = {...ALL, centre: centreOf(AREA), places: ALL.places.filter(p => (p.area || 'ttdi') === AREA), events: ALL.events.filter(own),
    around: isHome() ? [] : ALL.events.filter(e => !own(e) && ra(e) && (AREAS[ra(e)] || [])[2] === reg).sort((a, b) => kmA(ra(a)) - kmA(ra(b)))};
}
const kmA = a => km(centreOf(AREA), centreOf(a));
function setArea(a) {
  const was = AREA; AREA = AREAS[a] ? a : 'ttdi'; store.set('ttd-area', AREA); if (was && was !== AREA && typeof pushMove === 'function') setTimeout(pushMove, 0);
  useArea();
  return loadArea(AREA).then(ok => { useArea(); if (!ok) toast('Could not load this area. Check your connection.'); return ok; });
}
const nearestArea = ll => Object.keys(AREAS).map(a => [km(ll, centreOf(a)), a]).sort((x, y) => x[0] - y[0])[0];
// the bar shows the area you are in, the four closest to it, and the full list
const areaBar = () => { if (Object.keys(AREAS).length < 2) return ''; const near = Object.keys(AREAS).filter(a => a !== AREA).sort((a, b) => kmA(a) - kmA(b)).slice(0, 4);
  return `<div class="chips areas" role="group" aria-label="Choose an area"><a class="fchip pick" href="#/areas">${ico.pin}All areas</a>${[AREA, ...near].map(k => `<button class="fchip" data-area="${k}" aria-pressed="${AREA === k}">${AREAS[k][0]}</button>`).join('')}</div>`; };
function areasPage() {
  const by = r => Object.entries(AREAS).filter(([, v]) => v[2] === r).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  return `<div class="wrap"><div class="page-head"><div class="kicker">Areas</div><h1>Where are you today?</h1><p>Pick an area and the whole guide follows: what's on, places, parking and your 6 pm alert.</p></div>
    <div class="tools"><button class="btn sm" data-areahere>${ico.near}Use my location</button></div>
    ${Object.entries(REGIONS).map(([r, n]) => `<div class="day">${n}</div><div class="agrid">${by(r).map(([k, v]) => `<button class="acard" data-area="${k}" data-go aria-pressed="${AREA === k}"><b>${v[0]}</b><small>${v[1] !== v[0] ? v[1] + '<br>' : ''}${(v[5] || 0).toLocaleString()} places${v[6] ? ` · ${v[6]} event${v[6] === 1 ? '' : 's'}` : ''}</small></button>`).join('')}</div>`).join('')}
    <p class="note" style="margin-top:18px">TTDI has been checked by our team. Every other area is a first list from public sources, so check before you head out.</p></div>${footer()}`;
}
const isStreet = p => !!p.street || !p.dir && /food truck|stall|gerai|warung|hawker|night market|pasar malam/i.test(p.cat || '');
const inGroup = (p, g) => g === 'all' || (g === 'street' ? isStreet(p) : p.group === g);
let D = null, saved = new Set(store.get('ttd-saved', [])), here = null, map = null;
const F = {eType:'soon', eConfirmed:false, pGroup:'all', pSort:'top', q:'', mGroup:'all', mq:'', mRadius:0};

/* ---------- dates ---------- */
const klToday = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kuala_Lumpur'}).format(new Date());
const d8 = s => new Date(s + 'T00:00:00');
const addDays = (s, n) => { const d = d8(s); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
const nice = s => { const d = d8(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const niceLong = s => { const d = d8(s); return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const live = e => e.type === 'recurring' || (e.end && e.end >= TODAY);
let TODAY = klToday();

/* ---------- helpers ---------- */
const km = (a, b) => { const R = 6371, t = x => x * Math.PI / 180, dLa = t(b[0]-a[0]), dLo = t(b[1]-a[1]);
  const h = Math.sin(dLa/2)**2 + Math.cos(t(a[0])) * Math.cos(t(b[0])) * Math.sin(dLo/2)**2; return 2 * R * Math.asin(Math.sqrt(h)); };
const distTxt = p => { if (!p.ll || !here) return ''; const k = km(here, p.ll); return k < 1 ? `${Math.round(k*100)*10} m` : `${k.toFixed(1)} km`; };
const score = p => p.rating ? p.rating * Math.log10((p.reviews || 1) + 10) : 0;
const shopName = p => p.name.replace(/\s*\(.*?\)/g, '');
const mapsUrl = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.area ? `${shopName(p)} ${p.address || ''} ${cityOf(p.area)}` : `${p.name} ${p.address || ''} Taman Tun Dr Ismail Kuala Lumpur`);
const MARK = '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 45S9 31.5 9 20a15 15 0 0 1 30 0c0 11.5-15 25-15 25z" fill="currentColor"/><path d="m17 20.5 5 5 9.5-10" fill="none" stroke="var(--mark-tick,#F3EEE3)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const goQ = x => x.title ? `${x.venue || x.title}, Malaysia` : x.area ? `${shopName(x)}, ${x.address || ''} ${cityOf(x.area)}` : `${x.name}, ${x.address || ''} ${x.dir || x.address ? '' : 'Taman Tun Dr Ismail'} Kuala Lumpur`;
const gmaps = x => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(goQ(x));
const waze = x => 'https://waze.com/ul?q=' + encodeURIComponent(goQ(x)) + '&navigate=yes';
const goBtns = x => `<div class="go"><div class="kicker">Get there</div><div class="go-row"><a class="btn" href="${gmaps(x)}" target="_blank" rel="noopener">${ico.pin}Google Maps</a><a class="btn" href="${waze(x)}" target="_blank" rel="noopener">${ico.near}Waze</a></div></div>`;
function mapThumb(ll) {
  if (!ll) return `<div class="mapthumb none" aria-hidden="true">${MARK}</div>`;
  const z = 16, n = 2 ** z, r = ll[0] * Math.PI / 180, x = (ll[1] + 180) / 360 * n, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
  const fx = x % 1, fy = y % 1, x0 = Math.floor(x) - (fx < .5 ? 1 : 0), y0 = Math.floor(y) - (fy < .5 ? 1 : 0), px = (x - x0) / 2, py = (y - y0) / 2;
  const t = (a, b) => `<img src="https://tile.openstreetmap.org/${z}/${x0 + a}/${y0 + b}.png" alt="" loading="lazy" decoding="async">`;
  return `<div class="mapthumb" role="img" aria-label="Map of the location"><div class="mt-in" style="top:${(50 - 200 * py).toFixed(1)}%">${t(0,0)}${t(1,0)}${t(0,1)}${t(1,1)}</div><i class="mt-pin" style="left:${(px * 100).toFixed(1)}%">${MARK}</i><small>© OpenStreetMap</small></div>`;
}
const TYPEW = {christmas: 'Christmas', nye: 'New Year\'s Eve', menu: 'Festive menu', recurring: 'Every week', event: 'Event'};
const ART = {
  run: '<circle cx="24" cy="27" r="13"/><path d="M24 27v-7M24 27l5 3M20 9h8M24 9v5M35 15l2.5-2.5"/>',
  dance: '<path d="M17 34V13l17-4v21"/><circle cx="13" cy="34" r="4"/><circle cx="30" cy="30" r="4"/><path d="M17 19l17-4"/>',
  food: '<path d="M8 33h32M11 33a13 13 0 0 1 26 0M24 20v-3"/><circle cx="24" cy="15" r="2"/><path d="M6 38h36"/>',
  coffee: '<path d="M10 20h22v9a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9zM32 23h3a4 4 0 0 1 0 8h-3.500M16 14c-1.500-2 1.500-3 0-6M23 14c-1.500-2 1.500-3 0-6"/>',
  tree: '<path d="M24 7l7 10h-4l7 9h-5l7 9H12l7-9h-5l7-9h-4zM24 35v6"/><path d="M24 3v2M22.800 4h2.400"/>',
  nye: '<path d="M24 24V8M24 24l11-11M24 24h16M24 24l11 11M24 24v16M24 24L13 35M24 24H8M24 24L13 13"/><circle cx="24" cy="24" r="3"/>',
  yoga: '<path d="M24 38c-7-3-9-10-9-16 4 1 7 4 9 8 2-4 5-7 9-8 0 6-2 13-9 16zM24 30c-1-6 0-12 0-20 0 8 1 14 0 20zM15 34c-5 0-8-2-10-5 4-2 7-2 10-1M33 34c5 0 8-2 10-5-4-2-7-2-10-1"/>',
  games: '<rect x="9" y="9" width="30" height="30" rx="6"/><circle cx="17" cy="17" r="1.800"/><circle cx="31" cy="17" r="1.800"/><circle cx="24" cy="24" r="1.800"/><circle cx="17" cy="31" r="1.800"/><circle cx="31" cy="31" r="1.800"/>',
  make: '<path d="M10 38l3-10L32 9l7 7-19 19zM28 13l7 7M13 28l7 7"/>',
  mic: '<rect x="18" y="6" width="12" height="22" rx="6"/><path d="M11 23a13 13 0 0 0 26 0M24 36v6M17 42h14"/>',
  art: '<rect x="7" y="10" width="34" height="28" rx="2"/><path d="M7 32l10-10 8 8 5-5 11 9"/><circle cx="32" cy="18" r="3"/>',
  bar: '<path d="M9 9h30L24 26zM24 26v13M16 39h16M14 15h20"/>',
  shop: '<path d="M9 17h30l-3 23H12zM17 17v-3a7 7 0 0 1 14 0v3"/>',
  park: '<path d="M24 41V27M24 27c-9 0-13-6-11-12 1-5 6-8 11-8s10 3 11 8c2 6-2 12-11 12zM24 33l6-5M10 41h28"/>',
  care: '<path d="M24 40S8 30 8 18.500A8.500 8.500 0 0 1 24 15a8.500 8.500 0 0 1 16 3.500C40 30 24 40 24 40z"/>',
  learn: '<path d="M6 13c6-2 12-2 18 2 6-4 12-4 18-2v24c-6-2-12-2-18 2-6-4-12-4-18-2zM24 15v24"/>',
  tool: '<path d="M31 8a8 8 0 0 0-9 11L8 33l7 7 14-14a8 8 0 0 0 11-9l-6 6-5-5z"/>',
  star: '<path d="M24 6l5 12 13 1-10 9 3 13-11-7-11 7 3-13L6 19l13-1z"/>'
};
for (const k in ART) ART[k] = ART[k].replace(/(\d)\.(\d)00/g, '$1.$2');
Object.assign(ART, {
  noodle: '<path d="M7 24h34a17 17 0 0 1-34 0zM16 24c0-6 3-8 3-14M24 24c0-6 3-8 3-14M32 24c0-5 2-7 2-11M18 41h12"/>',
  rice: '<path d="M7 25h34a17 17 0 0 1-34 0zM12 25a12 9 0 0 1 24 0M18 41h12M20 19l1 1M27 18l1 1M24 21l1 1"/>',
  satay: '<path d="M8 40L40 8M14 30l4 4a4 4 0 0 0 5-5l-4-4a4 4 0 0 0-5 5zM24 20l4 4a4 4 0 0 0 5-5l-4-4a4 4 0 0 0-5 5z"/>',
  burger: '<path d="M8 21a16 11 0 0 1 32 0zM7 27h34M9 33h30a0 0 0 0 1 0 0 6 6 0 0 1-6 6H15a6 6 0 0 1-6-6zM17 15l1 1M24 13l1 1M31 15l1 1"/>',
  bread: '<path d="M8 22a8 8 0 0 1 8-9h16a8 8 0 0 1 8 9c0 3-2 4-3 5v11H11V27c-1-1-3-2-3-5zM18 20v5M24 19v6M30 20v5"/>',
  cake: '<path d="M9 40V26a4 4 0 0 1 4-4h22a4 4 0 0 1 4 4v14zM9 31c5 4 10-4 15 0s10-4 15 0M24 22v-6M24 12c-2-2 0-4 0-6 2 2 2 4 0 6zM6 40h36"/>',
  drink: '<path d="M13 15h22l-3 26H16zM11 15h26M30 15l4-9M15 25h18"/>',
  fish: '<path d="M6 24c6-9 18-11 27-4l8-6v20l-8-6c-9 7-21 5-27-4z"/><circle cx="15" cy="22" r="1.5"/>',
  pizza: '<path d="M24 42L8 12a32 32 0 0 1 32 0zM11 17a27 27 0 0 1 26 0"/><circle cx="21" cy="24" r="2"/><circle cx="28" cy="21" r="2"/><circle cx="24" cy="31" r="2"/>',
  fruit: '<path d="M24 14c-8-4-15 2-15 11 0 9 7 16 15 14 8 2 15-5 15-14 0-9-7-15-15-11zM24 14c0-4 2-7 5-8M24 14c-1-3-3-4-6-4"/>',
  chicken: '<path d="M30 8a11 11 0 0 1 6 19c-4 4-10 3-13 6l-7 7-4-1-1-4 7-7c3-3 2-9 6-13a11 11 0 0 1 6-7zM12 36l-4 4"/>',
  truck: '<path d="M5 14h22v20H5zM27 21h9l7 7v6H27zM5 34h38"/><circle cx="14" cy="36" r="4"/><circle cx="34" cy="36" r="4"/>',
  stall: '<path d="M6 20l4-10h28l4 10zM6 20a4.500 4.500 0 0 0 9 0 4.500 4.500 0 0 0 9 0 4.500 4.500 0 0 0 9 0 4.500 4.500 0 0 0 9 0M10 24v16h28V24M10 32h28"/>'
});
for (const k in ART) ART[k] = ART[k].replace(/(\d)\.(\d)00/g, '$1.$2');
const art = (k, cls = '') => `<svg class="art ${cls}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ART[k] || ART.star}</svg>`;
const TOPIC = [[/\brun|plog|trail|marathon|\bkm\b/i, 'run'], [/danc|berdansa|salsa|bachata|swing|party night|mixtape|dj\b/i, 'dance'], [/yoga|pilates|wellness|bloom|barre/i, 'yoga'], [/board game|bgtg|gaming/i, 'games'],
  [/workshop|craft|embroider|tatreez|sewing|pottery|paint/i, 'make'], [/speaking|talk|comedy|lecture|intake|expo|seminar/i, 'mic'], [/auction|art\b|gallery|exhibit|musical|theatre/i, 'art'],
  [/cookie|bake|coffee|cafe|kopi/i, 'coffee'], [/countdown|new year|nye/i, 'nye'], [/wine|bar\b|cocktail|whisky/i, 'bar'], [/menu|dinner|lunch|platter|buffet|nasi|restaurant|feast/i, 'food'], [/christmas|santa|xmas/i, 'tree'], [/market|bazaar|pasar/i, 'shop']];
const topic = e => (TOPIC.find(([r]) => r.test(e.title)) || TOPIC.find(([r]) => r.test(e.title + ' ' + (e.details || []).join(' '))) || [0, {christmas: 'tree', nye: 'nye', menu: 'food', recurring: 'star'}[e.type] || 'star'])[1];
const PAL = ['p-green', 'p-ox', 'p-tan', 'p-ivory', 'p-moss', 'p-clay'];
const hash = t => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const cover = e => { const k = topic(e), h = hash(e.id);
  return `<div class="mapthumb cover ${PAL[h % PAL.length]} s${h % 3}"><i class="cv-b1"></i><i class="cv-b2"></i><i class="cv-b3"></i>${art(k, 'cv-art')}${e.logo ? `<span class="cv-logo"><img src="${esc(e.logo)}" alt="" loading="lazy"></span>` : ''}<span class="cv-k">${TYPEW[e.type] || 'Event'}</span><span class="cv-v">${esc((e.venue || '').split(',')[0])}</span></div>`; };
const GART = {eat: 'food', coffee: 'coffee', bars: 'bar', do: 'park', shop: 'shop', care: 'care', learn: 'learn', services: 'tool'};
const PTOPIC = [[/dance|salsa|music|record|vinyl/i, 'dance'], [/yoga|pilates|gym|fitness/i, 'yoga'], [/gallery|art\b|studio/i, 'art'], [/gaming|board game/i, 'games'], [/workshop|craft|creative/i, 'make'], [/run|trail|court|sport|tennis|pickle|badminton/i, 'run']];
const FTOPIC = [[/pizza/i, 'pizza'], [/burger/i, 'burger'], [/sat[ae]y|lok.?lok|yakitori|kebab|skewer/i, 'satay'], [/nasi|rice|biryani|briyani|banana leaf|economy/i, 'rice'],
  [/mee|mi\b|noodle|laksa|kuey|kway|pan mee|ramen|udon|pho|pasta|wan ?tan|hokkien|bihun|mihun/i, 'noodle'], [/ayam|chicken|wings/i, 'chicken'], [/ikan|fish|seafood|sushi|sashimi|crab|prawn|udang/i, 'fish'],
  [/roti|bread|bak(e|ery)|bun\b|croissant|sourdough|toast|bagel|pau\b/i, 'bread'], [/cake|kuih|dessert|cendol|ice cream|gelato|ais kacang|waffle|donut|pastr|apam|putu/i, 'cake'],
  [/durian|fruit|rojak buah|juice|kelapa|coconut/i, 'fruit'], [/teh|tea\b|boba|bubble|smoothie|air balang|drinks?\b|sirap|soya/i, 'drink'], [/food truck|truck/i, 'truck'], [/stall|gerai|warung|pasar|hawker/i, 'stall']];
const ptopic = p => { const t = p.name + ' ' + p.cat, g = p.group;
  const f = PTOPIC.find(([r]) => r.test(t)) || (g === 'eat' || g === 'coffee' && !/cafe|coffee|kopi/i.test(t) ? FTOPIC.find(([r]) => r.test(t)) || FTOPIC.find(([r]) => r.test(p.desc || '')) : null);
  return f ? f[1] : GART[g] || 'star'; };
const elogo = e => e.logo && e.img ? `<span class="elogo"><img src="${esc(e.logo)}" alt="" loading="lazy" decoding="async"></span>` : '';
const pic = (e, full) => e.img ? `<div class="mapthumb poster${full ? ' full' : ''}"><img src="${esc(e.img)}" alt="Organiser's poster for ${esc(e.title)}" loading="lazy" decoding="async"></div>` : cover(e);
const badge = (p, cls = '') => p.logo ? `<div class="mono logo ${cls}"><img src="${esc(p.logo)}" alt="" loading="lazy" decoding="async"></div>` : `<div class="mono ico ${p.group} ${cls}" style="--c:${COLORS[p.group] || '#1E3A2F'}" aria-hidden="true">${art(ptopic(p))}</div>`;
const place = id => ALL.places.find(p => p.id === id), event = id => ALL.events.find(e => e.id === id);
const toast = t => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('on'), 1800); };
const ico = {
  heart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.6 13a4.7 4.7 0 0 1 6.6-6.6l.8.8.8-.8A4.7 4.7 0 0 1 19.4 13z"/></svg>',
  search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  x:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  pin:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>',
  ext:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M11 6H6v12h12v-5"/></svg>',
  share:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.5 12 4l4 3.5M6 12v7h12v-7"/></svg>',
  cal:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14v14H5zM5 10h14M9 3.5v4M15 3.5v4"/></svg>',
  near:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4 4 11l7 2 2 7z"/></svg>'
};
const heartBtn = id => `<button class="heart" data-save="${id}" aria-pressed="${saved.has(id)}" aria-label="${saved.has(id) ? 'Remove from saved' : 'Save'}">${ico.heart}</button>`;

/* ---------- cards ---------- */
function dateBlock(e) {
  if (e.type === 'recurring') return `<div class="date rec">${esc((e.time || e.when).split(/[\s;]/)[0].slice(0,3).toUpperCase())}<small>weekly</small></div>`;
  const on = e.start <= TODAY, d = d8(on ? TODAY : e.start);
  return `<div class="date">${d.getDate()}<small>${on && e.end > TODAY ? 'now' : MON[d.getMonth()]}</small></div>`;
}
function whenShort(e) {
  if (e.type === 'recurring') return e.when;
  if (!e.start) return e.when;
  if (e.start === e.end) return niceLong(e.start);
  if (e.start <= TODAY) return `Until ${nice(e.end)}`;
  return `${nice(e.start)} – ${nice(e.end)}`;
}
function eventCard(e) {
  const ea = e.area || !isHome() && ALL.also[e.id], where = ea ? `In ${AREAS[ea][0]}` : e.km ? `${e.km} km from TTDI` : 'In TTDI';
  return `<a class="card ecard has-heart" href="#/e/${e.id}">
    <div class="pic">${pic(e)}${elogo(e)}${dateBlock(e)}</div>
    ${heartBtn(e.id)}
    <h3>${esc(e.title)}</h3>
    <p class="sub">${esc(whenShort(e))}${e.time && e.type !== 'recurring' ? ' · ' + esc(e.time) : ''}${e.venue ? '<br>' + esc(e.venue) : ''}</p>
    <div class="foot">
      <span class="chip">${where}</span>
      ${e.price ? `<span class="chip">${esc(e.price.length > 22 ? e.price.slice(0, 20) + '…' : e.price)}</span>` : ''}
      ${e.confirmed ? '' : '<span class="chip warn">Not yet confirmed</span>'}
    </div></a>`;
}
function placeCard(p) {
  const dist = distTxt(p);
  return `<a class="card has-heart" href="#/p/${p.id}">
    ${heartBtn(p.id)}
    <div class="row">${badge(p)}
      <div><h3>${esc(p.name)}</h3><p class="sub">${esc(p.cat)}</p></div></div>
    ${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}
    <div class="foot">
      ${p.rating ? `<span class="chip star">★ <b>${p.rating.toFixed(1)}</b>${p.reviews ? ` (${p.reviews.toLocaleString()})` : ''}</span>` : ''}
      ${dist ? `<span class="chip">${dist}</span>` : ''}
      ${p.price ? `<span class="chip">${esc(p.price.length > 30 ? p.price.slice(0, 28) + '…' : p.price)}</span>` : ''}
      ${p.new ? '<span class="chip new">New</span>' : ''}
      ${p.area && p.address ? `<span class="chip">${esc(p.address.length > 38 ? p.address.slice(0, 36) + '…' : p.address)}</span>` : ''}
      ${p.area && (!p.year || p.year < 2024) ? `<span class="chip warn">${p.year ? `Last seen ${p.year}` : 'Date unknown'}</span>` : ''}
      ${p.nonhalal ? '<span class="chip">Non-halal</span>' : ''}
      ${p.dir ? '<span class="chip">Not yet checked</span>' : ''}
    </div></a>`;
}
const section = (kicker, title, body, more) => `<section class="sec"><div class="wrap"><div class="sec-head"><div><div class="kicker">${kicker}</div><h2>${title}</h2></div>${more ? `<a class="more" href="${more[0]}">${more[1]}</a>` : ''}</div>${body}</div></section>`;
const footer = () => `<footer class="footer"><div class="wrap">
  <div class="brand foot-brand">${MARK}<span class="wordmark">Things to do<i>.</i></span></div>
  <p>A free guide to what's on and where to go near you. Covering Kuala Lumpur, Petaling Jaya and the rest of the Klang Valley, from Rawang to Klang and Putrajaya.</p>
  <p>Run a place or an event, or spotted something out of date? Message <a href="https://www.instagram.com/ttd.ttdi/" target="_blank" rel="noopener">@ttd.ttdi</a> on Instagram.</p>
  <p class="fine">Details come from public sources and organisers' own pages, with the date each was last checked. Hours, prices and dates change: check before you head out. Map data © OpenStreetMap contributors. Guide updated ${nice(D.built)} ${D.built.slice(0,4)}.</p>
</div></footer>`;

/* ---------- pages ---------- */
const SUGG = ['Best nasi lemak near me', 'Plan a date under RM100', "What's on tonight?", 'Something free this weekend', 'Where to take the kids', 'Quiet cafe to work from'];
/* ---------- points and what's new (kept on this device only) ---------- */
const RULES = {open: [5, 'Opened the guide today', 1], save: [2, 'Saved something', 10], ask: [1, 'Asked the guide', 5], share: [3, 'Shared a place or event', 3], feedback: [10, 'Sent feedback', 1], visit: [20, 'Checked in at a place', 10], confirm: [3, 'Told us a place is still open, or not', 5], add: [10, 'Suggested a place we missed', 3]};
const LEVELS = [[0, 'Newcomer'], [50, 'Regular'], [150, 'Local'], [400, 'Insider'], [1000, 'Neighbourhood legend']];
const PT = Object.assign({total: 0, log: [], once: {}, visits: {}}, store.get('ttd-pts', {}));
const level = () => { const i = LEVELS.findLastIndex(l => PT.total >= l[0]); return {name: LEVELS[i][1], from: LEVELS[i][0], next: LEVELS[i + 1]}; };
const drawPts = () => { const el = $('#ptsn'); if (el) el.textContent = PT.total; };
// earn(kind, id): id makes it once-only for that item; each kind also has a daily cap
function earn(kind, id, label) {
  const [pts, text, cap] = RULES[kind], day = klToday(), key = id ? kind + ':' + id + (kind === 'visit' ? ':' + day : '') : null;
  if (key && PT.once[key]) return 0;
  if (PT.log.filter(l => l.k === kind && l.d === day).length >= cap) return 0;
  if (key) PT.once[key] = 1;
  const before = level().name;
  if (kind === 'open') { PT.streak = PT.last === addDays(day, -1) ? (PT.streak || 0) + 1 : 1; PT.last = day; PT.best = Math.max(PT.best || 0, PT.streak); }
  PT.total += pts; PT.log.unshift({k: kind, d: day, p: pts, t: label || text}); PT.log = PT.log.slice(0, 60);
  store.set('ttd-pts', PT); drawPts();
  const now = level().name;
  setTimeout(() => toast(now !== before ? `+${pts} points. You are now a ${now}.` : `+${pts} points`), kind === 'open' ? 900 : 0);
  return pts;
}
function checkIn(id) {
  const p = place(id); if (!p || !p.ll) return;
  locate(() => { const d = km(here, p.ll);
    if (d > 0.2) return toast(`Check in when you are at ${shopName(p)}. You are about ${kmTxt(d)} away.`);
    if (PT.once['visit:' + id + ':' + klToday()]) return toast('Already checked in here today');
    if (!earn('visit', id, 'Checked in at ' + shopName(p))) return toast('That is the most check-ins for one day');
    PT.visits[id] = klToday(); store.set('ttd-pts', PT); beh('check-in', `${id} ${p.name}`); if (!sheet.hidden) panel.innerHTML = placeSheet(p); });
}
// what's new: events that were not in the guide the last time this device looked
let NEWS = [];
function findNews() {
  const seen = store.get('ttd-seen', null), ids = ALL.events.filter(live).map(e => e.id);
  if (!seen) { store.set('ttd-seen', ids); return; }
  const fresh = store.get('ttd-fresh', []).concat(ids.filter(i => !seen.includes(i)));
  store.set('ttd-seen', ids); store.set('ttd-fresh', [...new Set(fresh)].slice(-40));
  drawBell();
}
const soonSaved = () => { const t1 = addDays(TODAY, 1); return ALL.events.filter(e => saved.has(e.id) && live(e) && e.type !== 'recurring' && e.start <= t1); };
const freshEvents = () => store.get('ttd-fresh', []).map(event).filter(e => e && live(e));
function drawBell() { const n = freshEvents().length + soonSaved().length, el = $('#belln'); if (el) { el.textContent = n; el.hidden = !n; } }
/* ---------- phone notifications ---------- */
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const key64 = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const post = (path, body) => fetch(AI_URL + path, {method: 'POST', headers: {'Content-Type': 'text/plain'}, body: JSON.stringify(body)}).then(r => r.ok);
function pushCard() {
  const on = store.get('ttd-push', false) && canPush && Notification.permission === 'granted';
  let body;
  if (on) body = `<p>Notifications are on. At most one a day: new events, and a weekend round-up on Fridays.</p><button class="btn ghost" data-pushoff>Turn off</button>`;
  else if (isIOS && !installed()) body = `<p>On iPhone, notifications work once the guide is on your Home Screen. Tap the Share button, choose "Add to Home Screen", open it from there, then come back to this page.</p>`;
  else if (!canPush) body = `<p>This browser does not support notifications. The bell on this page still shows what is new.</p>`;
  else if (Notification.permission === 'denied') body = `<p>Notifications are blocked for this site. Allow them in your browser or phone settings, then come back here.</p>`;
  else body = `<p>Get a short alert at 6 pm when something is on tonight in ${AREAS[AREA][0]}, or when new events are added. It follows the area you are browsing. At most one a day. No account needed.</p><button class="btn" data-pushon>${ico.bell || ''}Turn on notifications</button>`;
  return `<div class="pushbox" id="pushbox"><b>Notifications on this phone</b>${body}</div>`;
}
const redrawPush = () => { const el = $('#pushbox'); if (el) el.outerHTML = pushCard(); };
const pushArea = () => { try { caches.open('ttd-prefs').then(c => c.put('area', new Response(AREA))); } catch {} };
// a subscriber who switches area gets that area's notifications from then on
async function pushMove() { if (!store.get('ttd-push', false) || !canPush) return; pushArea();
  try { const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription(); if (sub) post('/subscribe', {endpoint: sub.endpoint, area: AREA}); } catch {} }
async function pushOn() {
  try {
    const j = await fetch(AI_URL + '/vapid').then(r => r.json()).catch(() => ({}));
    if (!j.key) return toast('Notifications are not switched on yet. Try again later.');
    if (await Notification.requestPermission() !== 'granted') return redrawPush();
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe().catch(() => {});
    const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: key64(j.key)});
    pushArea(); if (!await post('/subscribe', {endpoint: sub.endpoint, area: AREA})) { await sub.unsubscribe().catch(() => {}); return toast('Could not turn notifications on. Try again later.'); }
    store.set('ttd-push', true); toast('Notifications are on'); redrawPush();
  } catch { toast('Could not turn notifications on on this device'); }
}
async function pushOff() {
  try { const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
    if (sub) { await post('/unsubscribe', {endpoint: sub.endpoint}).catch(() => {}); await sub.unsubscribe(); } } catch {}
  store.set('ttd-push', false); toast('Notifications are off'); redrawPush();
}
function newsPage() {
  const f = freshEvents(), s = soonSaved();
  const html = `<div class="wrap"><div class="page-head"><div class="kicker">What's new</div><h1>Since you last looked</h1><p>New events added to the guide, and saved events that are about to start.</p></div>
    ${pushCard()}
    ${s.length ? `<div class="day">Starting today or tomorrow, from your saved list</div><div class="grid">${s.map(eventCard).join('')}</div>` : ''}
    ${f.length ? `<div class="day">New in the guide</div><div class="grid">${f.map(eventCard).join('')}</div>` : ''}
    ${f.length + s.length ? '' : `<div class="empty"><h3>You are up to date</h3><p>New events show here the next time you open the guide. Save an event and we will remind you here the day before.</p><p style="margin-top:18px"><a class="btn" href="#/events">See what's on</a></p></div>`}
  </div>${footer()}`;
  setTimeout(() => { store.set('ttd-fresh', []); drawBell(); }, 1500);
  return html;
}
/* ---------- Me: one page for everything that is this person's ---------- */
const LIKES = {Food: [['eat'], ['food']], Coffee: [['coffee'], ['coffee']], Bars: [['bars'], ['bar', 'mic', 'nye']], Family: [['learn'], ['games', 'make', 'learn']], Outdoors: [['do'], ['run', 'tree', 'park']],
  Arts: [[], ['art', 'mic', 'dance', 'make']], Markets: [['shop'], ['shop']], Fitness: [[], ['run', 'yoga', 'dance']]};
const WHO = ['I live here', 'I work here', 'Visiting'], AGE = ['Under 25', '25 to 39', '40 to 59', '60 and over'];
const prefs = () => Object.assign({likes: [], who: '', age: ''}, store.get('ttd-prefs', {}));
const beh = (k, v) => { const l = store.get('ttd-beh', []); l.push({k, v: String(v).slice(0, 120), at: new Date().toISOString()}); store.set('ttd-beh', l.slice(-150)); };
function flushBeh() {
  const l = store.get('ttd-beh', []), fresh = l.filter(x => !x.sent); if (fresh.length < 1 || !SEND || flushBeh.busy) return;
  flushBeh.busy = true; const ids = new Set(fresh.map(x => x.at)), p = prefs();
  send(`Activity: ${fresh.length} action${fresh.length > 1 ? 's' : ''} (${AREAS[AREA][0]})`, {actions: fresh.map(x => `${x.k} | ${x.v}`).join('\n'), interests: p.likes.join(', ') || 'not set', who: p.who || 'not set', age: p.age || 'not set',
    area: AREAS[AREA][1], points: PT.total, streak: PT.streak || 0, screen: innerWidth < 900 ? 'phone' : 'desktop', when: new Date().toISOString()})
    .then(ok => { flushBeh.busy = false; if (!ok) return; const n = store.get('ttd-beh', []); n.forEach(x => { if (ids.has(x.at)) x.sent = 1; }); store.set('ttd-beh', n.slice(-150)); });
}
function forYou() {
  const p = prefs(); if (!p.likes.length) return {ev: [], pl: []};
  const groups = new Set(p.likes.flatMap(k => LIKES[k][0])), topics = new Set(p.likes.flatMap(k => LIKES[k][1])), wk = addDays(TODAY, 10);
  return {ev: D.events.filter(e => live(e) && e.type !== 'menu' && (e.type === 'recurring' || e.start <= wk) && topics.has(topic(e))).slice(0, 8),
    pl: D.places.filter(x => !x.dir && (groups.has(x.group) || topics.has(ptopic(x)))).sort((a, b) => score(b) - score(a) || (b.logo ? 1 : 0) - (a.logo ? 1 : 0)).slice(0, 6)};
}
const STAMPS = [['coffee', 'Coffee round', 5], ['eat', 'Makan trail', 5], ['bars', 'Night out', 3], ['do', 'Out and about', 3], ['shop', 'Local shops', 3]];
function stampCards() {
  const vis = Object.keys(PT.visits).map(place).filter(Boolean);
  return `<div class="stamps">${STAMPS.map(([g, name, n]) => { const got = vis.filter(p => p.group === g).slice(0, n);
    if (got.length >= n && !PT.once['card:' + g]) { PT.once['card:' + g] = 1; PT.total += 50; PT.log.unshift({k: 'card', d: klToday(), p: 50, t: 'Finished the ' + name + ' card'}); store.set('ttd-pts', PT); drawPts(); }
    return `<div class="stampcard${got.length >= n ? ' full' : ''}" style="--c:${COLORS[g]}"><b>${name}</b><small>${got.length >= n ? 'Complete. 50 bonus points.' : `Check in at ${n} ${GROUPS[g].toLowerCase()} places`}</small>
      <div class="slots">${Array.from({length: n}, (_, i) => got[i] ? `<a class="slot on" href="#/p/${got[i].id}" title="${esc(got[i].name)}">${art(ptopic(got[i]))}</a>` : `<span class="slot">${i + 1}</span>`).join('')}</div></div>`; }).join('')}</div>`;
}
function mePage() {
  const lv = level(), span = lv.next ? lv.next[0] - lv.from : 1, pct = lv.next ? Math.round((PT.total - lv.from) / span * 100) : 100, p = prefs();
  const ps = ALL.places.filter(x => saved.has(x.id)), es = ALL.events.filter(e => saved.has(e.id) && live(e)), links = store.get('ttd-links', []), mine = store.get('ttd-mine', []);
  const chip = (attr, v, on) => `<button class="chip pick" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(v)}</button>`;
  return `<div class="wrap"><div class="page-head"><div class="kicker">Me</div><h1>Your page</h1><p>Everything here is yours and stays on this device. No account needed.</p></div>
    <div class="lvl"><div class="lvl-top"><div><b>${PT.total} point${PT.total === 1 ? '' : 's'}</b><span>${lv.name}</span></div><div class="streak"><b>${PT.streak || 0}</b><span>day streak</span></div></div>
      <div class="bar"><i style="width:${pct}%"></i></div><small>${lv.next ? `${lv.next[0] - PT.total} more to reach ${lv.next[1]}` : 'Top level reached'}${(PT.best || 0) > 1 ? ` · best streak ${PT.best} days` : ''}</small></div>
    <div class="day">What you like</div>
    <div class="chips wrapchips">${Object.keys(LIKES).map(k => chip('data-like', k, p.likes.includes(k))).join('')}</div>
    <div class="chips wrapchips">${WHO.map(k => chip('data-who', k, p.who === k)).join('')}</div>
    <div class="chips wrapchips">${AGE.map(k => chip('data-age', k, p.age === k)).join('')}</div>
    <p class="note">Optional. Your picks put matching places and events first on the Today page and help the guide answer you better.</p>
    <div class="day">Stamp cards</div>${stampCards()}
    <p class="note">Open a place while you are there and tap "Check in" to collect a stamp.</p>
    <div class="day">Saved</div>
    ${ps.length + es.length ? `${es.length ? `<div class="grid">${es.map(eventCard).join('')}</div>` : ''}${ps.length ? `<div class="grid">${ps.map(placeCard).join('')}</div>` : ''}
      <p style="margin:14px 0 0"><button class="btn ghost" data-sharelist>${ico.share}Send my shortlist to a friend</button></p>`
      : `<div class="empty small"><p>Tap the heart on a place or an event to keep it here.</p><p style="margin-top:12px"><a class="btn" href="#/places">Browse places</a></p></div>`}
    <div class="day">Links you want to keep</div>
    <p class="note" style="margin-top:0">Saw somewhere on Instagram, TikTok or Maps? Paste the link here so your finds live in one place.</p>
    <form class="linkform" data-linkform><input name="u" type="url" inputmode="url" required placeholder="Paste a link" maxlength="400" aria-label="Link"><input name="n" type="text" placeholder="Note (optional)" maxlength="80" aria-label="Note"><button class="btn">Keep</button></form>
    ${links.length ? `<ul class="earn links">${links.map((l, i) => `<li><span><a href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.n || l.h)}</a> <small>${esc(l.h)}</small></span><button class="cb-btn" data-linkdel="${i}" aria-label="Remove">${ico.x}</button></li>`).join('')}</ul>` : ''}
    <div class="day">Add a place we missed</div>
    <form class="addform" data-addform><input name="name" required maxlength="80" placeholder="Name of the place" aria-label="Name of the place"><input name="where" maxlength="120" placeholder="Where is it? Street or building" aria-label="Where is it"><textarea name="why" rows="2" maxlength="400" placeholder="What is good about it?" aria-label="What is good about it"></textarea><button class="btn">Send to the team +10</button></form>
    ${mine.length ? `<p class="note">You have suggested: ${mine.map(esc).join(', ')}. We check each one before it goes in the guide.</p>` : ''}
    <div class="day">Rewards</div>
    <div class="warnbox">Rewards are not open yet. We are speaking to local shops first, and a reward will only be listed here once the shop has agreed to it. Keep collecting.</div>
    <details class="more"><summary>How to earn points</summary><ul class="earn">${Object.values(RULES).map(([pt, t, c]) => `<li><b>+${pt}</b><span>${t}${c > 1 ? ` <small>up to ${c} a day</small>` : ' <small>once a day</small>'}</span></li>`).join('')}<li><b>+50</b><span>Finish a stamp card</span></li></ul></details>
    ${PT.log.length ? `<details class="more"><summary>Recent activity</summary><ul class="earn log">${PT.log.slice(0, 12).map(l => `<li><b>+${l.p}</b><span>${esc(l.t)} <small>${nice(l.d)}</small></span></li>`).join('')}</ul></details>` : ''}
    <p class="note">Privacy: your points, saved items, links and notes stay on this device. To improve the guide we count, without your name or any account, which places get saved and checked in, the interests chosen, and the website a kept link comes from (never the link itself). Clearing your browser data clears this page.</p>
  </div>${footer()}`;
}
function listPage() {
  const ids = (new URLSearchParams((location.hash.split('?')[1] || '')).get('ids') || '').split(',').slice(0, 40), items = ids.map(byId).filter(Boolean);
  return `<div class="wrap"><div class="page-head"><div class="kicker">Shared with you</div><h1>A shortlist from a friend</h1><p>${items.length} pick${items.length === 1 ? '' : 's'} from Things To Do.</p></div>
    ${items.length ? `<div class="grid">${items.map(x => x.title ? eventCard(x) : placeCard(x)).join('')}</div><p style="margin:16px 0 0"><button class="btn" data-saveall="${esc(items.map(x => x.id).join(','))}">${ico.heart}Save all to my page</button></p>`
      : `<div class="empty"><h3>This shortlist is empty</h3><p>The items may have ended.</p></div>`}</div>${footer()}`;
}
function home() {
  const ev = D.events.filter(live), wk = addDays(TODAY, 7);
  const soon = ev.filter(e => e.type !== 'recurring' && e.start <= wk && e.type !== 'menu').sort((a, b) => (a.km || 0) - (b.km || 0) || (b.confirmed ? 1 : 0) - (a.confirmed ? 1 : 0) || a.start.localeCompare(b.start));
  const top = D.places.filter(p => p.rating).sort((a, b) => score(b) - score(a)).slice(0, 6);
  const d = d8(TODAY), main5 = isHome() ? ['eat', 'coffee', 'bars', 'do', 'shop'] : ['street', 'eat', 'coffee', 'bars', 'shop'].filter(g => D.places.some(p => inGroup(p, g)));
  const cheap = isHome() ? [] : D.places.filter(p => isStreet(p) && p.price && p.year >= 2024 && !/to confirm/.test(p.address || '')).sort((a, b) => ((/\d+(\.\d+)?/.exec(a.price) || [99])[0] - (/\d+(\.\d+)?/.exec(b.price) || [99])[0])).slice(0, 9);
  const counts = g => D.places.filter(p => inGroup(p, g)).length;
  return `<section class="hero"><div class="wrap">
    <div class="kicker">${AREAS[AREA][1]} · ${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}</div>
    <h1>What do you feel like doing?</h1>
    <form class="search" data-askhome><label class="skip" for="q">Ask the guide</label>${ico.search}<input id="q" type="search" placeholder="Best nasi lemak near me" autocomplete="off" enterkeyhint="search"></form>
    <div class="hero-sugg">${SUGG.slice(1, 4).map(t => `<button data-ask="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    ${areaBar()}
  </div></section>
  ${store.get('ttd-picked', 0) || Object.keys(AREAS).length < 2 ? '' : `<div class="wrap"><a class="nudge" href="#/areas"><b>Not in ${AREAS[AREA][0]}?</b><span>We cover ${Object.keys(AREAS).length} areas across KL, PJ and Selangor. Pick yours.</span></a></div>`}
  ${isHome() ? '' : `<div class="wrap"><div class="warnbox area-note">A first list for ${AREAS[AREA][1]}, gathered from public sources. We have not visited these yet, so check before you head out.</div></div>`}
  ${(fy => fy.ev.length + fy.pl.length ? section('For you', 'Picked for what you like', `${fy.ev.length ? `<div class="scroller">${fy.ev.map(eventCard).join('')}</div>` : ''}${fy.pl.length ? `<div class="grid" style="margin-top:14px">${fy.pl.map(placeCard).join('')}</div>` : ''}`, ['#/me', 'Change']) : prefs().likes.length ? '' : `<div class="wrap"><a class="nudge" href="#/me"><b>Tell us what you like</b><span>Pick a few interests and this page will put them first.</span></a></div>`)(forYou())}
  ${cheap.length ? section('Cheap and local', 'From the stalls and trucks', `<div class="grid">${cheap.map(placeCard).join('')}</div>`, ['#/places?g=street', `All ${counts('street')}`]) : ''}
  ${soon.length ? section('This week', "What's on", `<div class="scroller">${soon.slice(0, 8).map(eventCard).join('')}</div>`, ['#/events', `All ${ev.length}`]) : ''}
  ${soon.length < 3 && D.around.length ? section('Nearby', 'Also on around here', `<div class="scroller">${D.around.filter(e => live(e) && e.type !== 'recurring' && e.type !== 'menu' && e.start <= wk).slice(0, 8).map(eventCard).join('')}</div>`, ['#/events', 'See more']) : ''}
  ${section('Browse', 'Find a place', `<div class="tiles">${main5.map(g => `<a class="tile ${g}" href="#/places?g=${g}"><b>${g === 'street' ? 'Stalls & street food' : GROUPS[g]}</b><span>${counts(g)} place${counts(g) === 1 ? '' : 's'}</span></a>`).join('')}${isHome() || D.places.some(p => p.ll) ? '<a class="tile all" href="#/map"><b>Near me</b><span>Everything on the map</span></a>' : '<a class="tile all" href="#/places?g=all"><b>Everything</b><span>' + D.places.length + ' places</span></a>'}</div>`)}
  ${top.length ? section('Well reviewed', 'Where residents keep going back', `<div class="grid">${top.map(placeCard).join('')}</div>`, ['#/places', 'All places']) : ''}
  ${feedback()}
  ${footer()}`;
}

function eventsPage() {
  const all = D.events.filter(live), wk = addDays(TODAY, 7);
  const tabs = [['soon', 'This week', e => e.type !== 'recurring' && e.start <= wk], ['all', 'Everything', () => true], ['ttdi', 'In TTDI', e => isHome() && !e.km],
    ['christmas', 'Christmas', e => e.type === 'christmas'], ['nye', "New Year's Eve", e => e.type === 'nye'], ['menu', 'Festive menus', e => e.type === 'menu'],
    ['recurring', 'Every week', e => e.type === 'recurring'], ['free', 'Free', e => /free/i.test(e.price || '')]].filter(t => all.some(t[2]) || t[0] === 'all');
  if (!tabs.some(t => t[0] === F.eType)) F.eType = 'all';
  let list = all.filter(tabs.find(t => t[0] === F.eType)[2]);
  if (F.eConfirmed) list = list.filter(e => e.confirmed);
  list.sort((a, b) => (a.start > TODAY || b.start > TODAY ? 0 : (a.km || 0) - (b.km || 0)));
  const groups = new Map();
  for (const e of list) {
    const k = e.type === 'recurring' ? 'Every week' : e.start <= TODAY ? 'On now' : niceLong(e.start);
    (groups.get(k) || groups.set(k, []).get(k)).push(e);
  }
  return `<div class="wrap"><div class="page-head"><div class="kicker">What's on</div><h1>Events in and around ${AREAS[AREA][0]}</h1>
    <p>Each listing links straight to its own event page. "Confirmed" means we checked it against the organiser's page.</p>${areaBar()}</div>
    <div class="filters"><div class="chips" role="group" aria-label="Filter events">${tabs.map(t => `<button class="fchip" data-etype="${t[0]}" aria-pressed="${F.eType === t[0]}">${t[1]}<small>${all.filter(t[2]).length}</small></button>`).join('')}
      <button class="fchip" data-econf aria-pressed="${F.eConfirmed}">Confirmed only</button></div></div>
    ${list.length ? [...groups].map(([k, v]) => `<div class="day">${k}</div><div class="grid">${v.map(eventCard).join('')}</div>`).join('') : `<div class="empty"><h3>Nothing here yet</h3><p>Try another filter.</p></div>`}
    ${(l => l.length ? `<div class="day">Elsewhere in ${REGIONS[AREAS[AREA][2]]}</div><div class="grid">${l.map(eventCard).join('')}</div>` : '')(D.around.filter(e => live(e) && tabs.find(t => t[0] === F.eType)[2](e) && (!F.eConfirmed || e.confirmed)).slice(0, 12))}
  </div>${footer()}`;
}

function placeList() {
  const q = F.q.trim().toLowerCase();
  let list = D.places.filter(p => inGroup(p, F.pGroup) && (!q || `${p.name} ${p.cat} ${p.desc || ''} ${p.tip || ''} ${p.address || ''}`.toLowerCase().includes(q)));
  const by = {top: (a, b) => score(b) - score(a) || (a.dir ? 1 : 0) - (b.dir ? 1 : 0) || (a.unchecked ? 1 : 0) - (b.unchecked ? 1 : 0) || (b.street || 0) - (a.street || 0) || (b.hours ? 1 : 0) - (a.hours ? 1 : 0) || a.name.localeCompare(b.name),
    near: (a, b) => (a.ll ? km(here || D.centre, a.ll) : 99) - (b.ll ? km(here || D.centre, b.ll) : 99), az: (a, b) => a.name.localeCompare(b.name),
    new: (a, b) => (b.new ? 1 : 0) - (a.new ? 1 : 0) || a.name.localeCompare(b.name)};
  list.sort(by[F.pSort]);
  const evHits = q ? D.events.filter(live).filter(e => `${e.title} ${e.venue || ''} ${(e.details || []).join(' ')}`.toLowerCase().includes(q)) : [];
  return `<p class="count">${list.length} place${list.length === 1 ? '' : 's'}${q ? ` for “${esc(F.q.trim())}”` : ''}${F.pSort === 'near' && !here ? ` · distances from the centre of ${AREAS[AREA][0]} until you tap Near me` : ''}</p>
    ${list.length ? `<div class="grid">${list.slice(0, F.pMax || 60).map(placeCard).join('')}</div>${list.length > (F.pMax || 60) ? `<p style="text-align:center;margin:20px 0"><button class="btn ghost" data-morep>Show more</button></p>` : ''}` : `<div class="empty"><h3>No places match</h3><p>Try a shorter search, or another category.</p></div>`}
    ${evHits.length ? `<div class="day">Events matching</div><div class="grid">${evHits.map(eventCard).join('')}</div>` : ''}`;
}
function placesPage() {
  const n = g => D.places.filter(p => inGroup(p, g)).length;
  return `<div class="wrap"><div class="page-head"><div class="kicker">Places</div><h1>Eat, drink, do and discover</h1>${areaBar()}</div>
    <div class="filters"><div class="chips" role="group" aria-label="Filter places">${[['all', 'All'], ['street', 'Stalls & street food'], ...Object.entries(GROUPS)].filter(([g]) => isHome() && g !== 'street' || n(g)).map(([g, l]) => `<button class="fchip" data-pgroup="${g}" aria-pressed="${F.pGroup === g}">${l}<small>${n(g)}</small></button>`).join('')}</div>
      <div class="tools"><form class="search" role="search" data-live>${ico.search}<input id="pq" type="search" aria-label="Search places" placeholder="Search places, dishes, streets" value="${esc(F.q)}" autocomplete="off"></form>
        <select class="select" id="psort" aria-label="Sort places"><option value="top">Top rated</option><option value="near">Nearest</option><option value="new">New first</option><option value="az">A to Z</option></select>
        <button class="btn ghost sm" data-near>${ico.near}Near me</button></div></div>
    <div id="plist">${placeList()}</div></div>${footer()}`;
}

function nearList() {
  const q = F.mq.trim().toLowerCase(), o = here || D.centre;
  return ALL.places.filter(p => p.ll && (F.mGroup === 'all' || p.group === F.mGroup)
      && (!q || `${p.name} ${p.cat} ${p.desc || ''} ${p.tip || ''} ${p.address || ''}`.toLowerCase().includes(q)))
    .map(p => ({p, k: km(o, p.ll)})).filter(x => !F.mRadius || x.k <= F.mRadius).sort((x, y) => x.k - y.k);
}
const kmTxt = k => k < 0.03 ? 'Here' : k < 1 ? `${Math.round(k * 100) * 10} m` : `${+k.toFixed(1)} km`;
/* ---------- parking ---------- */
let PARK = {carparks: [], street: []};
const streetRule = () => PARK.street.find(x => (x.areas || []).includes(AREA));
const parkGo = c => `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`;
const parkNear = (ll, n = 3, max = 0.7) => !ll ? [] : PARK.carparks.filter(c => c.lat && c.lon).map(c => ({c, k: km(ll, [c.lat, c.lon])})).filter(x => x.k <= max).sort((a, b) => a.k - b.k).slice(0, n);
const parkRow = (c, k) => `<li><span class="pk">P</span><span class="pk-txt"><b>${esc(c.name)}</b><small>${esc(c.rate_text || 'Rate not listed yet. Check the board at the entrance.')}${c.rate_text ? ` <i>(${c.rate_date ? esc(c.rate_date) + '; ' : ''}check before you go)</i>` : ''}${c.rate_text && /^https:/.test(c.rate_source || '') ? ` <a class="pk-src" href="${esc(c.rate_source)}" target="_blank" rel="noopener">Source</a>` : ''}</small></span>
  <a class="pk-go" href="${c.lat ? parkGo(c) : gmaps({name: c.name, address: AREAS[c.area][1]})}" target="_blank" rel="noopener" aria-label="Directions to ${esc(c.name)}">${k != null ? kmTxt(k) : 'Map'}</a></li>`;
const streetBox = () => { const r = streetRule(); return r ? `<p class="pk-street"><b>Street bays (${esc(r.council)}):</b> ${esc(r.rate_text)}${r.hours_text ? ' ' + esc(r.hours_text) : ''}${r.how_to_pay ? ' Pay with ' + esc(r.how_to_pay) + '.' : ''}${/^https:/.test(r.source || '') ? ` <a class="pk-src" href="${esc(r.source)}" target="_blank" rel="noopener">Source</a>${r.source_date ? ` <i>(${esc(r.source_date)})</i>` : ''}` : ''}</p>` : ''; };
function parkBox(x) {
  if (!PARK.carparks.length && !PARK.street.length) return '';
  const near = parkNear(x.ll), any = PARK.carparks.some(c => c.area === AREA);
  if (!near.length && !streetRule() && !any) return '';
  return `<div class="go park"><div class="kicker">Parking</div>${near.length ? `<ul class="pk-list">${near.map(({c, k}) => parkRow(c, k)).join('')}</ul>` : ''}${streetBox()}
    <p class="note" style="margin-top:6px">${near.length ? 'Distances are in a straight line from this place. ' : ''}Rates change: check the board before you park.${any ? ` <a href="#/parking">All parking in ${AREAS[AREA][0]}</a>` : ''}</p></div>`;
}
function parkingPage() {
  const list = PARK.carparks.filter(c => c.area === AREA).map(c => ({c, k: here && c.lat ? km(here, [c.lat, c.lon]) : null})).sort((a, b) => here ? (a.k ?? 99) - (b.k ?? 99) : (b.c.rate_text ? 1 : 0) - (a.c.rate_text ? 1 : 0) || a.c.name.localeCompare(b.c.name));
  const rated = list.filter(x => x.c.rate_text).length;
  return `<div class="wrap"><div class="page-head"><div class="kicker">Parking</div><h1>Where to park in ${AREAS[AREA][0]}</h1>${areaBar()}
    <p>${list.length} car park${list.length === 1 ? '' : 's'}${rated ? `, ${rated} with the rate from the operator's own page` : ''}. ${here ? 'Nearest first.' : ''}</p></div>
    ${streetBox()}
    ${here ? '' : `<p style="margin:12px 0"><button class="btn sm" data-near>${ico.near}Use my location</button></p>`}
    ${list.length ? `<ul class="pk-list big">${list.map(({c, k}) => parkRow(c, k)).join('')}</ul>` : `<div class="empty"><h3>No car parks listed here yet</h3></div>`}
    <p class="note">Car park locations: © OpenStreetMap contributors. Rates are copied from each operator's or council's own page with the date we read it, and are left blank where we could not confirm one. Check the board before you park.</p>
  </div>${footer()}`;
}
function parkAnswer(q) {
  if (!/\bparking\b|\bwhere (can|do|to) (i |we )?park\b|\bcar ?park\b/.test(q) || !(PARK.carparks.length + PARK.street.length)) return null;
  const named = D.places.find(p => p.ll && p.name.length > 3 && q.includes(p.name.toLowerCase().split(' (')[0])), from = named ? named.ll : here;
  const near = parkNear(from, 3, 1), r = streetRule(), lines = near.map(({c, k}) => `${c.name} (${kmTxt(k)}): ${c.rate_text || 'rate not listed yet'}`);
  const text = [near.length ? `Nearest car parks to ${named ? named.name : 'you'}:\n${lines.join('\n')}` : from ? 'We have no car park listed within 1 km of there.' : `Share your location, or name a place, and I can find the nearest car park. All car parks for ${AREAS[AREA][0]} are on the Parking page.`,
    r ? `Street bays (${r.council}): ${r.rate_text}` : '', 'Rates change, so check the board before you park.'].filter(Boolean).join('\n');
  return {text, items: named ? [named] : [], intent: 'parking', plain: true, more: ['#/parking', 'All parking']};
}
function nearResults() {
  const list = nearList();
  return `<p class="count">${list.length} place${list.length === 1 ? '' : 's'} ${here ? 'near you' : `from the centre of ${AREAS[AREA][0]}`}${F.mRadius ? ` within ${kmTxt(F.mRadius)}` : ''}</p>
    ${list.length ? list.slice(0, 80).map(({p, k}) => `<a class="near-row" href="#/p/${p.id}" data-pin="${p.id}">
        ${badge(p)}
        <span class="near-txt"><b>${esc(p.name)}</b><small>${esc(p.cat)}${p.rating ? ` · ★ ${p.rating.toFixed(1)}` : ''}</small></span>
        <span class="near-km">${kmTxt(k)}</span></a>`).join('')
      : `<div class="empty"><h3>Nothing that close</h3><p>Widen the distance or try another search.</p></div>`}`;
}
function mapPage() {
  return `<div class="wrap near"><div class="near-side">
      <div class="page-head" style="padding-top:18px"><div class="kicker">Near me</div><h1 style="font-size:34px">What's around you</h1>${areaBar()}</div>
      <div class="tools" style="margin-top:12px"><form class="search" role="search" data-live>${ico.search}<input id="mq" type="search" aria-label="Search nearby" placeholder="Coffee, nasi lemak, bar, park…" value="${esc(F.mq)}" autocomplete="off"></form></div>
      <div class="chips" role="group" aria-label="Filter by type" style="margin-top:10px">${[['all', 'All'], ...Object.entries(GROUPS)].map(([g, l]) => `<button class="fchip" data-mgroup="${g}" aria-pressed="${F.mGroup === g}">${g === 'all' ? '' : `<i class="dot" style="background:${COLORS[g]}"></i>`}${l}</button>`).join('')}</div>
      ${PARK.carparks.some(c => c.area === AREA) ? `<div class="tools" style="margin-top:8px"><button class="fchip" data-mpark aria-pressed="${!!F.mPark}"><i class="dot" style="background:#2456A6"></i>Show parking</button><a class="more" href="#/parking" style="margin-left:auto">Parking list</a></div>` : ''}
      <div class="tools"><button class="btn sm" data-near>${ico.near}${here ? 'Update my location' : 'Use my location'}</button>
        <select class="select" id="mradius" aria-label="Distance"><option value="0">Any distance</option><option value="0.3">Within 300 m</option><option value="0.5">Within 500 m</option><option value="1">Within 1 km</option><option value="2">Within 2 km</option></select></div>
      ${here ? '' : `<p class="note" id="nearhint" style="margin-top:10px">Tap "Use my location" and allow access to sort everything by distance from where you are. Your location stays on your device.</p>`}
      <div id="nlist" class="near-list">${nearResults()}</div>
    </div>
    <div class="near-map"><div class="mapbox"><div id="map" role="application" aria-label="Map of places near you"></div>
      <button class="map-open" data-mapfull aria-label="Open the full map">${ico.near}<span>Open full map</span></button>
      <button class="map-close cb-btn" data-mapfull aria-label="Close the full map"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <p class="note" style="margin-top:8px">Pins are placed at street level, so they can sit a few doors from the actual shop. Tap Directions on a place for the exact spot.</p></div></div>`;
}
const COLORS = {eat:'#C8501E', coffee:'#7A4A1E', bars:'#6E2B26', do:'#1E7A4A', shop:'#2F5FA8', care:'#B0458A', learn:'#6A4FB0', services:'#4A5560'};
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((ok, no) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.append(c);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.onload = ok; s.onerror = no; document.head.append(s);
  });
}
async function drawMap() {
  const el = $('#map'); if (!el) return;
  try { await loadLeaflet(); } catch { el.innerHTML = '<div class="empty"><h3>Map could not load</h3><p>Check your connection and try again.</p></div>'; return; }
  const cur = $('#map'); if (!cur || map) return;
  map = L.map(cur, {zoomControl: true, attributionControl: true, dragging: innerWidth >= 900 || document.body.classList.contains('mapfull'), scrollWheelZoom: innerWidth >= 900}).setView(here || D.centre, 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  map.rend = L.canvas({padding: .5}).addTo(map);
  map.layer = L.layerGroup().addTo(map);
  pins(true);
}
const markers = new Map();
function pins(fit) {
  if (!map) return; map.closePopup(); map.layer.clearLayers(); markers.clear();
  const list = nearList().slice(0, 400), pts = [];
  for (const {p} of list) {
    const m = L.circleMarker(p.ll, {renderer: map.rend, radius: 9, color: '#fff', weight: 2.5, fillColor: COLORS[p.group], fillOpacity: 1}).addTo(map.layer)
      .bindPopup(`<div class="pop"><b>${esc(p.name)}</b><span>${esc(p.cat)}${here ? ' · ' + kmTxt(km(here, p.ll)) : ''}</span><a href="#/p/${p.id}">View details</a> · <a href="${mapsUrl(p)}" target="_blank" rel="noopener">Directions</a></div>`);
    markers.set(p.id, m); pts.push(p.ll);
  }
  if (F.mPark) for (const c of PARK.carparks) if (c.lat) L.marker([c.lat, c.lon], {icon: L.divIcon({className: 'pkpin', html: 'P', iconSize: [22, 22]})}).addTo(map.layer)
    .bindPopup(`<div class="pop"><b>${esc(c.name)}</b><span>${esc(c.rate_text || 'Rate not listed yet')}</span><a href="${parkGo(c)}" target="_blank" rel="noopener">Directions</a></div>`);
  if (here) {
    if (F.mRadius) L.circle(here, {renderer: map.rend, interactive: false, radius: F.mRadius * 1000, color: '#2F6FED', weight: 1, fillOpacity: .06}).addTo(map.layer);
    L.circleMarker(here, {renderer: map.rend, radius: 8, color: '#fff', weight: 3, fillColor: '#2F6FED', fillOpacity: 1}).addTo(map.layer).bindPopup('You are here');
  }
  if (fit) {
    const near = (here ? list.slice(0, 12).map(x => x.p.ll).concat([here]) : pts);
    if (near.length > 1) map.fitBounds(near, {padding: [36, 36], maxZoom: 17, animate: false}); else if (near.length) map.setView(near[0], 16, {animate: false});
  }
}
function refreshNear(fit) { const n = $('#nlist'); if (n) n.innerHTML = nearResults(); pins(fit); }

/* ---------- ask ---------- */
// Where questions are sent so the team can see what people ask. Leave url empty to keep them on this device only.
const SEND = 'https://formsubmit.co/ajax/75b72d9d32ed1348b7c8db0c0732c30d';
const send = (subject, fields) => !SEND ? Promise.resolve(false) : fetch(SEND, {method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json', Accept: 'application/json'},
  body: JSON.stringify({_subject: subject, _template: 'table', _captcha: 'false', ...fields})}).then(r => r.json()).then(j => String(j.success) === 'true').catch(() => false);
let chat = store.get('ttd-chat', []);
const STOP = new Set(('a an the is are was be do does can could i we you me my our your it its of for to in at on and or with some any please where what whats which who how there that this have has get find want need looking look show tell give ' +
  'best top good great nice popular famous recommend recommended favourite favorite near nearby nearest closest around here place places spot spots shop shops ttdi taman tun dr ismail kl now today tonight like feel go going something anything somewhere take bring from shop').split(' '));
const GROUP_WORDS = {coffee: 'coffee cafe cafes kopi latte', bars: 'bar bars drinks drink', eat: 'eat food makan dinner lunch breakfast brunch supper restaurant restaurants meal',
  do: 'kids kid children family activity activities', shop: 'shopping'};
const KIDS = /\b(kids?|child|children|family|families|toddler)\b/;
const groupOf = w => Object.keys(GROUP_WORDS).find(g => GROUP_WORDS[g].split(' ').includes(w));
const words = q => q.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ').trim().split(' ').filter(Boolean);
const priceOf = e => !e.price ? null : /^free|free entry|free admission/i.test(e.price) ? 0 : (m => m ? +m[1] : null)(/RM\s*(\d+)/i.exec(e.price));
const isWeekly = (e, day) => e.type === 'recurring' && new RegExp(DOW[d8(day).getDay()].slice(0, 3), 'i').test(e.when + ' ' + (e.time || ''));
function windowOf(q) {
  const dow = d8(TODAY).getDay();
  if (/\btomorrow\b/.test(q)) { const t = addDays(TODAY, 1); return [t, t, 'tomorrow']; }
  if (/\b(tonight|today|now)\b/.test(q)) return [TODAY, TODAY, 'today'];
  if (/weekend/.test(q)) { const sat = dow === 0 ? TODAY : addDays(TODAY, 6 - dow), sun = dow === 0 ? TODAY : addDays(sat, 1); return [dow === 6 ? TODAY : sat, sun, 'this weekend']; }
  return [TODAY, addDays(TODAY, 7), 'in the next week'];
}
const inWindow = (e, [a, b]) => e.type === 'recurring' ? [...Array(8).keys()].map(i => addDays(a, i)).filter(x => x <= b).some(x => isWeekly(e, x)) : e.start <= b && e.end >= a;
const mini = x => x.title
  ? `<a class="mini" href="#/e/${x.id}"><div class="mini-pic">${pic(x)}</div><div><b>${esc(x.title)}</b><span>${esc(whenShort(x))}${x.time && x.type !== 'recurring' ? ' · ' + esc(x.time) : ''}${x.venue ? ' · ' + esc(x.venue) : ''}${x.price ? ' · ' + esc(x.price.slice(0, 40)) : ''}${x.confirmed ? '' : ' · not yet confirmed'}</span></div></a>`
  : `<a class="mini" href="#/p/${x.id}">${badge(x)}<div><b>${esc(x.name)}</b><span>${esc(x.cat)}${x.rating ? ` · ★ ${x.rating.toFixed(1)}` : ''}${here && x.ll ? ' · ' + kmTxt(km(here, x.ll)) : ''}${x.dir || x.unchecked ? ' · not yet checked' : ''}</span></div></a>`;

function findPlaces(q, ws) {
  const near = /near me|nearby|nearest|closest|around me|near here|dekat/.test(q), best = /\b(best|top|good|great|popular|famous)\b/.test(q);
  const groups = [...new Set(ws.map(groupOf).filter(Boolean))], toks = ws.filter(w => !STOP.has(w) && !groupOf(w) && w.length > 1);
  if (!toks.length && !groups.length) return null;
  const hay = p => [p.name.toLowerCase(), (p.cat || '').toLowerCase(), ((p.desc || '') + ' ' + (p.tip || '')).toLowerCase()];
  const scoreOf = p => { const [n, c, d] = hay(p); let s = 0, hit = 0;
    for (const t of toks) { const v = n.includes(t) ? 3 : c.includes(t) ? 2 : d.includes(t) ? 1 : 0; s += v; if (v) hit++; }
    return {s, hit}; };
  let pool = D.places.map(p => ({p, ...scoreOf(p)}));
  let partial = false;
  if (toks.length) { let all = pool.filter(x => x.hit === toks.length); if (!all.length) { all = pool.filter(x => x.hit); partial = all.length > 0 && toks.length > 1; } pool = all;
    if (groups.length && pool.some(x => groups.includes(x.p.group))) pool = pool.filter(x => groups.includes(x.p.group)); }
  else if (KIDS.test(q)) { const k = pool.filter(x => /kid|child|famil|playground|park\b|play/i.test(hay(x.p).join(' '))); pool = k.length ? k : pool.filter(x => x.p.group === 'do'); }
  else pool = pool.filter(x => groups.includes(x.p.group));
  if (!pool.length) return null;
  if (near && !here) return {need: true};
  const dist = x => x.p.ll && here ? km(here, x.p.ll) : 99;
  const tier = x => (x.s >= 2 * Math.max(toks.length, 1) ? 0 : 1);
  pool.sort((a, b) => b.hit - a.hit || (a.p.dir ? 1 : 0) - (b.p.dir ? 1 : 0) || tier(a) - tier(b) || (near ? dist(a) - dist(b) : 0) || b.s - a.s || score(b.p) - score(a.p));
  const list = pool.slice(0, 5).map(x => x.p), rated = list.some(p => p.rating), what = toks.join(' ') || (KIDS.test(q) ? 'children and families' : GROUPS[groups[0]].toLowerCase());
  let text = !isHome() ? `Here is what we list for ${what} in ${AREAS[AREA][0]}. None of it has been checked in person yet:` : near ? `Closest to you for ${what}:` : best && rated ? `For ${what}, these are the ones we list, best reviewed first:` : `Here is what we list for ${what}:`;
  if (best && !rated) text += ' We have not ranked these yet, so this is not a best-of list.';
  if (partial) text += ' Nothing matched every word, so these are the closest matches.';
  return {text, items: list, more: pool.length > 5 ? ['#/places?q=' + encodeURIComponent(toks.join(' ')), `See all ${pool.length}`] : null, intent: near ? 'places-near' : 'places'};
}
function findEvents(q, ws, force) {
  const timey = /whats on|what is on|happening|\bevents?\b|tonight|today|tomorrow|weekend|this week|christmas|xmas|new year|nye|countdown/.test(q.replace(/['’]/g, ''));
  if (!timey && !force) return null;
  const win = windowOf(q), free = /\bfree\b/.test(q), kids = /\b(kids?|child|children|family|families)\b/.test(q);
  const skip = new Set('whats on happening event events tonight today tomorrow weekend week this free kids kid child children family families things do take bring'.split(' '));
  const toks = ws.filter(w => !STOP.has(w) && !skip.has(w) && w.length > 2);
  let list = D.events.filter(live).filter(e => inWindow(e, win));
  if (free) list = list.filter(e => priceOf(e) === 0);
  if (kids) list = list.filter(e => /kid|child|famil|santa|all ages/i.test(e.title + ' ' + (e.who || '') + ' ' + (e.details || []).join(' ')));
  if (toks.length) { const m = list.filter(e => toks.some(t => (e.title + ' ' + e.venue + ' ' + (e.details || []).join(' ')).toLowerCase().includes(t))); if (m.length) list = m; else if (!timey) return null; }
  if (!list.length) return timey ? {text: `We have nothing listed ${free ? 'that is free ' : ''}${kids ? 'for children ' : ''}${win[2]}. Try the full list.`, more: ['#/events', "All of what's on"], intent: 'events-none'} : null;
  const oneDay = win[0] === win[1], rank = e => !oneDay ? 0 : e.start === win[0] && e.end === win[0] ? 0 : e.type === 'recurring' ? 1 : e.type === 'menu' ? 3 : 2; // asked about one day: events dated that day first, long-running menus last
  list.sort((a, b) => rank(a) - rank(b) || (a.km || 0) - (b.km || 0) || (b.confirmed ? 1 : 0) - (a.confirmed ? 1 : 0) || (a.start || '').localeCompare(b.start || ''));
  return {text: `${free ? 'Free' : kids ? 'For the children' : 'On'} ${win[2]}${isHome() ? ', nearest to TTDI first' : ` in ${AREAS[AREA][0]}`}:`, items: list.slice(0, 5), more: list.length > 5 ? ['#/events', `See all ${list.length}`] : null, intent: 'events'};
}
function plan(q) {
  const m = /(?:rm|myr)\s*(\d{2,5})|(\d{2,5})\s*(?:ringgit|rm|bucks)/.exec(q), budget = m ? +(m[1] || m[2]) : null;
  const wants = /\b(plan|date|itinerary|day out|night out|evening out|customi[sz]e|budget|outing)\b/.test(q);
  if (!wants || (!budget && !/\b(plan|date|itinerary|outing|day out|night out)\b/.test(q))) return null;
  const two = !/\b(solo|alone|myself|just me)\b/.test(q), n = two ? 2 : 1, win = windowOf(q);
  const dull = /\b(run|running|trail|lsd|time trial|intake|public speaking|kids|auction|viewing|cookies)\b/i;
  const cands = D.events.filter(live).filter(e => e.type !== 'menu' && e.type !== 'recurring' && !dull.test(e.title) && inWindow(e, win)).map(e => ({e, c: priceOf(e)})).filter(x => x.c === null || budget === null || x.c * n <= budget)
    .sort((a, b) => (a.e.km || 0) - (b.e.km || 0) || (a.c === null ? 1 : 0) - (b.c === null ? 1 : 0) || (b.e.confirmed ? 1 : 0) - (a.e.confirmed ? 1 : 0) || (a.e.start || '').localeCompare(b.e.start || ''));
  const pickEv = cands[0], spent = pickEv ? (pickEv.c || 0) * n : 0, left = budget === null ? null : budget - spent;
  const light = left !== null && left < 30 * n, grp = light ? 'coffee' : 'eat';
  const from = pickEv && pickEv.e.ll || D.centre, rated = D.places.filter(p => p.group === grp && p.rating && p.ll && !p.dir && !p.unchecked).sort((a, b) => score(b) - score(a)).slice(0, 10)
    .sort((a, b) => km(from, a.ll) - km(from, b.ll));
  const food = rated[0], walk = D.places.find(p => p.group === 'do' && /park|rimba|kiara/i.test(p.name + p.cat) && !p.dir);
  const items = [], lines = [`A plan for ${two ? 'two' : 'one'}${budget ? ` on RM${budget}` : ''}${win[2] === 'in the next week' ? '' : ', ' + win[2]}:`];
  if (pickEv) { items.push(pickEv.e); lines.push(`1. ${pickEv.e.title}. ${whenShort(pickEv.e)} at ${pickEv.e.venue}. ${pickEv.c ? `RM${pickEv.c} each as listed, so about RM${spent}${two ? ' for two' : ''}.` : pickEv.c === 0 ? 'Free.' : 'No price is listed, so check the event page.'}${pickEv.e.confirmed ? '' : ' Not yet confirmed with the organiser, so check the event page.'}`); }
  else if (walk) { items.push(walk); lines.push(`1. ${walk.name}. Free. We found no priced event that fits ${win[2]}.`); }
  if (food) { items.push(food); lines.push(`${items.length}. ${light ? 'Coffee or dessert' : 'A meal'} at ${food.name}. We have not checked menu prices, so look at the menu first.${left !== null ? (pickEv && pickEv.c === null ? ` That leaves RM${left} less whatever the first stop costs.` : ` You would have about RM${left} left for it.`) : ''}`); }
  if (!items.length) return null;
  return {text: lines.join('\n'), items, intent: 'plan', note: 'Prices are as listed by the organiser and can change.'};
}
// Halal questions never go to the AI, and only listings that say so themselves are shown.
const saysHalal = p => !p.nonhalal && /\bhalal\b|muslim[- ]friendly/i.test(p.desc || '') && !/non-halal|pork-free/i.test(p.desc || '');
function halalAnswer(q, ws) {
  if (!/\b(halal|muslim)\b/.test(q) || /non[- ]?halal/.test(q)) return null;
  const toks = ws.filter(w => !STOP.has(w) && !groupOf(w) && !/^(halal|muslim|friendly|food)$/.test(w) && w.length > 1), all = D.places.filter(saysHalal);
  const hit = toks.length ? all.filter(p => toks.every(t => `${p.name} ${p.cat} ${p.desc}`.toLowerCase().includes(t))) : all, items = (hit.length ? hit : all).slice(0, 5), here1 = AREAS[AREA][0];
  const lead = !items.length ? `None of our ${here1} listings say whether they are halal.` : toks.length && !hit.length ? `None of our ${here1} listings say they serve halal ${toks.join(' ')}. These are described as halal or Muslim-friendly for other food.` : `These ${here1} listings are described as halal or Muslim-friendly.`;
  return {text: `${lead} We have not verified halal status, so please ask the seller or look for the JAKIM certificate.`, items, intent: 'halal', unknown: !items.length, plain: true};
}
function answer(q0) {
  const q = q0.toLowerCase().trim(), ws = words(q);
  if (/^(hi|hello|hey|helo|hai|yo|salam|assalamualaikum)\b/.test(q) && ws.length < 4 || /\b(help|what can you do)\b/.test(q))
    return {text: 'Ask the way you would ask a neighbour. For example: "best nasi lemak near me", "what\'s on this weekend", or "plan a date under RM100".', intent: 'help'};
  const pk = parkAnswer(q); if (pk) return pk;
  const named = ws.length <= 6 && D.places.find(p => !p.dir && p.name.length > 3 && q.includes(p.name.toLowerCase().split(' (')[0]));
  if (named && /\b(open|hours|close|closing|time)\b/.test(q)) return named.hours ? {text: `${named.name}: ${named.hours}. As listed, so check before you head out.`, items: [named], intent: 'hours'}
    : {text: `We have not checked the opening hours for ${named.name} yet.`, items: [named], unknown: true, intent: 'hours-unknown'};
  return halalAnswer(q, ws) || plan(q) || findEvents(q, ws) || findPlaces(q, ws) || findEvents(q, ws, true) || {unknown: true, intent: 'unknown',
    text: 'I do not have an answer for that yet. I have noted the question for the team so we can add it.'};
}
function logAsk(q, r) {
  if (r.need) return;
  const log = store.get('ttd-asklog', []); log.push({q, intent: r.intent, known: !r.unknown, n: (r.items || []).length, at: new Date().toISOString()}); store.set('ttd-asklog', log.slice(-200));
}
function flushLog() {
  const log = store.get('ttd-asklog', []), fresh = log.filter(x => !x.sent); if (!fresh.length || !SEND) return;
  if (flushLog.busy) return; flushLog.busy = true; const ids = new Set(fresh.map(x => x.at));
  send(`Ask log: ${fresh.length} question${fresh.length > 1 ? 's' : ''}${fresh.some(x => !x.known) ? ' (some unanswered)' : ''}`,
    {questions: fresh.map(x => `${x.known ? 'answered' : 'UNANSWERED'} | ${x.intent} | ${x.q}`).join('\n'), unanswered: fresh.filter(x => !x.known).map(x => x.q).join('\n') || 'none', screen: innerWidth < 900 ? 'phone' : 'desktop', when: new Date().toISOString()})
    .then(ok => { flushLog.busy = false; if (!ok) return; const l = store.get('ttd-asklog', []); l.forEach(x => { if (ids.has(x.at)) x.sent = 1; }); store.set('ttd-asklog', l); });
}
const chatbox = $('#chatbox');
function openChat() { if (!chatbox.hidden) return; chatbox.hidden = false; $('#fab').hidden = true; drawChat(); if (innerWidth >= 900) $('#aq').focus(); }
function closeChat() { chatbox.hidden = true; $('#fab').hidden = false; flushLog(); }
const AI_URL = 'https://ttd-ask.thingstodottdi.workers.dev';   // the Ask worker's address (worker/ask-worker.js). Empty = built-in answers only.
const aiItem = x => x.title ? {name: x.title, kind: 'event', where: x.venue, when: [x.when, x.time].filter(Boolean).join(', '), price: x.price, note: [x.start && x.start === x.end ? (x.start === TODAY ? 'one day only: today' : 'one day only') : x.type === 'menu' ? 'a menu that runs for several days' : '', x.confirmed ? '' : 'not confirmed with the organiser'].filter(Boolean).join('; ')}
  : {name: x.name, kind: x.cat, where: x.address, rating: x.rating ? `${x.rating} from ${x.reviews || 'some'} reviews` : '', dist: here && x.ll ? kmTxt(km(here, x.ll)) : '', price: x.price, note: [x.nonhalal ? 'Non-halal.' : '', x.unchecked ? 'not checked in person yet.' : '', x.desc, x.hours ? 'hours as listed: ' + x.hours : ''].filter(Boolean).join(' ')};
// wider search for the AI: listings whose text matches the question (and the one before it, for follow-ups)
function widen(q) {
  const prev = [...chat].reverse().filter(m => m.me).map(m => m.me)[1] || '';
  const toks = [...new Set(words((q + (words(q).length < 5 ? ' ' + prev : '')).toLowerCase()).filter(w => w.length > 2 && !STOP.has(w)))].slice(0, 8);
  if (!toks.length) return [];
  const score = x => { const t = `${x.name || x.title} ${x.cat || x.type || ''} ${x.desc || x.details || ''} ${x.address || x.venue || ''}`.toLowerCase(); return toks.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0); };
  return D.places.concat(D.events.filter(live)).map(x => [score(x), x]).filter(a => a[0]).sort((a, b) => b[0] - a[0] || (b[1].rating || 0) - (a[1].rating || 0)).slice(0, 10).map(a => a[1]);
}
const aiContext = () => { const d = new Date(), t = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Kuala_Lumpur', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true}).format(d);
  return {area: AREAS[AREA][1], now: t + ' (Kuala Lumpur time)', likes: (store.get('ttd-prefs', {}).likes || []).join(', '), located: !!here,
    about: `The guide covers ${Object.values(AREAS).map(a => a[0]).join(', ')}. TTDI listings were checked by the team; the other areas are first lists from public sources, not yet visited. In this area it has ${D.places.length} places and ${D.events.filter(live).length} events. Tabs: Today, What's on, Places, Near me (map; parking where known), Me (saved items, points, stamps, interests). People earn points by opening the guide, saving, asking, sharing, sending feedback and checking in at a place; rewards are not open yet. Parking: the guide lists car parks per area on the Parking page and under each place. ${(r => r ? `Street bays here (${r.council}): ${r.rate_text} ${r.hours_text || ''}` : '')(streetRule())}`}; };
function aiReply(q, r, m, wide) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
  fetch(AI_URL, {method: 'POST', headers: {'Content-Type': 'text/plain'}, signal: ctl.signal,
    body: JSON.stringify({q, intent: r.intent, draft: r.unknown && wide.length ? '' : r.text, items: [...new Set((r.items || []).slice(0, 8).concat(wide))].slice(0, 12).map(aiItem), ctx: aiContext(),
      history: chat.slice(0, -2).slice(-4).map(x => x.me ? 'Person: ' + x.me : 'Guide: ' + String(x.bot || '').slice(0, 200))})})
    .then(x => x.ok ? x.json() : {}).then(j => { if (!j.text) return; m.bot = j.text; m.ai = 1;
      if (!(m.ids || []).length) { const low = j.text.toLowerCase(); m.ids = wide.filter(x => low.includes(shopName(x.name ? x : {name: x.title}).toLowerCase())).slice(0, 3).map(x => x.id); if (m.ids.length) m.unknown = false; } }).catch(() => {})
    .finally(() => { clearTimeout(t); delete m.wait; store.set('ttd-chat', chat.slice(-30)); if (!chatbox.hidden) drawChat(true); });
}
function ask(q, retry) {
  q = String(q).slice(0, 200).trim(); if (!q) return;
  openChat();
  const r = answer(q);
  if (!retry) chat.push({me: q});
  const m = r.need ? {bot: 'Share your location and I will sort by distance.', loc: q}
    : {bot: r.text, ids: (r.items || []).map(x => x.id), more: r.more, note: r.note, unknown: r.unknown};
  chat.push(m);
  if (AI_URL && !r.need && !r.plain && r.intent !== 'help') { m.wait = 1; aiReply(q, r, m, (r.items || []).length < 3 ? widen(q) : []); }
  if (!retry && !r.need) earn('ask');
  logAsk(q, r); store.set('ttd-chat', chat.slice(-30).map(x => x.wait ? {...x, wait: undefined} : x)); drawChat(true);
}
const byId = id => event(id) || place(id);
function drawChat(scroll) {
  const c = $('#chat');
  c.innerHTML = chat.map(m => m.me ? `<div class="msg me">${esc(m.me)}</div>`
    : `<div class="msg bot">${m.wait ? '<p class="typing" aria-label="Thinking"><i></i><i></i><i></i></p>' : `<p>${esc(m.bot).replace(/\n/g, '<br>')}</p>`}${(m.ids || []).map(byId).filter(Boolean).map(mini).join('')}
      ${m.loc ? `<button class="btn sm" data-askloc="${esc(m.loc)}">${ico.near}Use my location</button>` : ''}
      ${m.more ? `<a class="more" href="${esc(m.more[0])}">${esc(m.more[1])}</a>` : ''}
      ${m.note ? `<small>${esc(m.note)}</small>` : ''}</div>`).join('');
  const sg = $('#asksugg'); sg.innerHTML = SUGG.map(t => `<button class="fchip" data-ask="${esc(t)}">${esc(t)}</button>`).join(''); sg.hidden = chat.length > 0;
  $('.cb-intro').hidden = chat.length > 0;
  const body = $('.cb-body');
  if (scroll) { const me = c.querySelectorAll('.msg.me'), last = me[me.length - 1]; body.scrollTo({top: last ? last.offsetTop - 8 : body.scrollHeight, behavior: 'smooth'}); } else body.scrollTop = body.scrollHeight;
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) $('[data-mic]').hidden = false;
function listen(btn) {
  const r = new SR(); r.lang = 'en-MY'; r.interimResults = false; btn.classList.add('on'); toast('Listening…');
  r.onresult = e => { const t = e.results[0][0].transcript; if (t) ask(t); };
  r.onerror = () => toast('Could not hear that. Try typing it.'); r.onend = () => btn.classList.remove('on'); r.start();
}
function sendFeedback(f) {
  const t = $('textarea', f).value.trim(), c = $('#fbc', f).value.trim(), b = $('button', f); if (!t) return;
  b.disabled = true; b.textContent = 'Sending…';
  send('App feedback', {feedback: t, contact: c || 'not given', page: location.href, screen: innerWidth < 900 ? 'phone' : 'desktop', when: new Date().toISOString()}).then(ok => {
    if (ok) f.innerHTML = '<p class="fb-done">Thank you. Your feedback has gone to the team.</p>'; if (ok) earn('feedback');
    else { b.disabled = false; b.textContent = 'Send feedback'; toast('That did not send. Please try again, or message @ttd.ttdi on Instagram.'); } });
}
const feedback = () => `<section class="sec"><div class="wrap"><div class="fbbox"><div class="kicker">Feedback</div><h2>What should we fix or add?</h2>
  <form data-fb><label class="skip" for="fbt">Your feedback</label><textarea id="fbt" required maxlength="1500" rows="4" placeholder="A place we missed, something that is wrong, an idea…"></textarea>
  <label class="skip" for="fbc">Contact (optional)</label><input id="fbc" type="text" maxlength="120" placeholder="Email or Instagram, only if you want a reply (optional)">
  <button class="btn">Send feedback</button><p class="fine">Goes to the Things To Do team by email.</p></form></div></div></section>`;

/* ---------- detail sheets ---------- */
const fact = (k, v, small) => v ? `<div><dt>${k}</dt><dd>${v}${small ? `<small>${small}</small>` : ''}</dd></div>` : '';
function placeSheet(p) {
  const evs = ALL.events.filter(e => e.place === p.id && live(e)), dist = distTxt(p);
  return `<button class="x" data-close aria-label="Close">${ico.x}</button>
    ${p.logo ? badge(p, 'big') : `<div class="pbanner" style="--c:${COLORS[p.group] || '#1E3A2F'}"><i class="cv-b1"></i><i class="cv-b2"></i>${art(ptopic(p), 'cv-art')}</div>`}<div class="kicker">${esc(p.cat)}${p.new ? ' · New' : ''}</div><h2 id="sheet-title">${esc(p.name)}</h2>
    ${p.desc ? `<p class="lead">${esc(p.desc)}</p>` : ''}
    ${p.unchecked ? `<div class="warnbox">${p.area ? `From ${esc(p.by || 'a public source')}${p.year ? `, ${p.year}` : ''}. We have not checked it ourselves.` : 'We have not re-checked this one recently.'} Confirm it is open before you head out.</div>` : ''}
    ${p.dir ? `<div class="warnbox">Directory listing from OpenStreetMap. We have not visited or checked this one yet, so confirm it is open before you head out.</div>` : ''}
    ${p.tip ? `<div class="tip"><b>Good to know</b>${esc(p.tip)}</div>` : ''}
    <dl class="facts">
      ${fact('Where', p.address ? esc(p.address) : '', dist ? `About ${dist} from you` : '')}
      ${fact('Hours', p.hours ? esc(p.hours) : '', 'As listed. Check before you head out.')}
      ${fact('Price', p.price ? esc(p.price) : '', 'As reported')}
      ${fact('Rating', p.rating ? `★ ${p.rating.toFixed(1)}${p.reviews ? ` from ${p.reviews.toLocaleString()} Google reviews` : ' on Google'}` : '', p.checked ? `Read ${nice(p.checked)} ${p.checked.slice(0,4)}` : '')}
      ${fact('Website', p.web ? `<a href="${esc(p.web)}" target="_blank" rel="noopener">${esc(p.web.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, ''))}</a>` : '')}
      ${fact('Instagram', p.ig ? `<a href="https://www.instagram.com/${esc(p.ig)}/" target="_blank" rel="noopener">@${esc(p.ig)}</a>` : '')}
    </dl>
    ${p.ll ? `<a class="piclink" href="${gmaps(p)}" target="_blank" rel="noopener" aria-label="Open in Google Maps">${mapThumb(p.ll)}</a>` : ''}
    ${goBtns(p)}
    ${parkBox(p)}
    <div class="actions">
      ${p.menu ? `<a class="btn" href="${esc(p.menu)}" target="_blank" rel="noopener">${ico.ext}See the menu</a>` : ''}
      ${p.ll ? (PT.visits[p.id] === klToday() ? `<span class="btn ghost done">Checked in today</span>` : `<button class="btn ghost" data-checkin="${p.id}">${ico.near}Check in +20</button>`) : ''}
      <button class="btn ghost" data-save="${p.id}" aria-pressed="${saved.has(p.id)}">${ico.heart}<span>${saved.has(p.id) ? 'Saved' : 'Save'}</span></button>
      <button class="btn ghost" data-share="${esc(p.name)}">${ico.share}Share</button>
    </div>
    <div class="still"><small>Been here lately?</small><button class="chip pick" data-still="${p.id}" data-ok="1">Still open</button><button class="chip pick" data-still="${p.id}" data-ok="0">Closed or moved</button></div>
    ${evs.length ? `<div class="rel"><div class="kicker">On here</div>${evs.map(eventCard).join('')}</div>` : ''}
    <p class="note">${p.dir ? 'Listing data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. ' : ''}${p.checked ? `Last checked ${nice(p.checked)} ${p.checked.slice(0,4)}. ` : ''}Prices and hours are as reported and may have changed.${p.src ? ` <a href="${esc(p.src)}" target="_blank" rel="noopener">Source</a>.` : ''} Something wrong? Tell <a href="https://www.instagram.com/ttd.ttdi/" target="_blank" rel="noopener">@ttd.ttdi</a>.</p>`;
}
function eventSheet(e) {
  const p = e.place && place(e.place);
  const when = e.type === 'recurring' ? esc(e.when) : e.start === e.end ? niceLong(e.start) + ' ' + e.start.slice(0,4) : esc(e.when);
  return `<button class="x" data-close aria-label="Close">${ico.x}</button>
    <div class="kicker">${TYPES[e.type]}${e.area ? ` · In ${AREAS[e.area][0]}` : e.km ? ` · ${e.km} km from TTDI` : ' · In TTDI'}</div><h2 id="sheet-title">${esc(e.title)}</h2>
    ${e.img ? `<a class="piclink" href="${esc(e.link)}" target="_blank" rel="noopener" aria-label="Open the event page">${pic(e, 1)}</a><p class="fine">Poster from the organiser's event page.</p>` : ''}
    ${e.ll ? `<a class="piclink" href="${gmaps(e)}" target="_blank" rel="noopener" aria-label="Open in Google Maps">${mapThumb(e.ll)}</a>` : ''}
    ${e.confirmed ? `<span class="chip ok">Confirmed with the organiser's page${e.checked ? `, ${nice(e.checked)}` : ''}</span>` : `<div class="warnbox">Listed elsewhere but not yet confirmed with the organiser. Check the event page before you go.</div>`}
    <dl class="facts">
      ${fact('When', when, e.time && e.type !== 'recurring' ? esc(e.time) : '')}
      ${fact('Where', e.venue ? esc(e.venue) : '')}
      ${fact('Price', e.price ? esc(e.price) : '')}
      ${fact('Note', e.who ? esc(e.who) : '')}
    </dl>
    ${e.venue ? goBtns(e) : ''}
    ${e.venue ? parkBox(e.ll ? e : (place(e.place) || e)) : ''}
    ${e.details && e.details.length ? `<ul class="bul">${e.details.map(l => `<li>${esc(l).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">link</a>')}</li>`).join('')}</ul>` : ''}
    <div class="actions">
      <a class="btn ghost" href="${esc(e.link)}" target="_blank" rel="noopener">${ico.ext}${e.type === 'menu' ? 'Menu and booking' : 'Event page'}</a>
      <button class="btn ghost" data-save="${e.id}" aria-pressed="${saved.has(e.id)}">${ico.heart}<span>${saved.has(e.id) ? 'Saved' : 'Save'}</span></button>
      ${e.start && e.type !== 'recurring' ? `<button class="btn ghost" data-ics="${e.id}">${ico.cal}Add to calendar</button>` : ''}
      <button class="btn ghost" data-share="${esc(e.title)}">${ico.share}Share</button>
    </div>
    ${p ? `<div class="rel"><div class="kicker">The place</div>${placeCard(p)}</div>` : ''}
    <p class="note">Times and prices can change: check before you head out. Something wrong? Tell <a href="https://www.instagram.com/ttd.ttdi/" target="_blank" rel="noopener">@ttd.ttdi</a>.</p>`;
}
function ics(e) {
  const f = s => s.replace(/-/g, ''), x = s => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TTD TTDI//EN', 'BEGIN:VEVENT', `UID:${e.id}@ttd-ttdi`, `DTSTAMP:${f(TODAY)}T000000Z`,
    `DTSTART;VALUE=DATE:${f(e.start < TODAY ? TODAY : e.start)}`, `DTEND;VALUE=DATE:${f(addDays(e.end, 1))}`, `SUMMARY:${x(e.title)}`,
    `LOCATION:${x(e.venue)}`, `DESCRIPTION:${x([e.time, e.price, e.link].filter(Boolean).join(' | '))}`, `URL:${e.link}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], {type: 'text/calendar'})); a.download = e.id + '.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- router ---------- */
let base = '#/', lastFocus = null;
const tried = new Set();
function goArea(a) { F.pGroup = 'all'; F.q = ''; F.eType = 'soon'; F.eConfirmed = false; F.pMax = 0; const pr = setArea(a); render(main.dataset.page || 'home'); return pr.then(ok => { if (ok && AREA === a) render(main.dataset.page || 'home'); return ok; }); }
function route() {
  const h = location.hash || '#/', [path, qs] = h.slice(2).split('?'), parts = path.split('/'), q = new URLSearchParams(qs || '');
  if ((parts[0] === 'p' || parts[0] === 'e') && parts[1]) {
    const item = parts[0] === 'p' ? place(parts[1]) : event(parts[1]);
    if (!item) { const a = areaOfId(parts[1]); if (parts[0] === 'p' && AREAS[a] && a !== 'ttdi' && !tried.has(parts[1])) { tried.add(parts[1]); if (!main.dataset.page) render('home'); loadArea(a).then(route); return; } location.replace('#/'); return; }
    if (!main.dataset.page) render(parts[0] === 'p' ? 'places' : 'events');
    panel.innerHTML = parts[0] === 'p' ? placeSheet(item) : eventSheet(item);
    if (sheet.hidden) lastFocus = document.activeElement;
    sheet.hidden = false; document.body.style.overflow = 'hidden'; panel.scrollTop = 0; $('.x', panel).focus({preventScroll: true});
    document.title = `${item.name || item.title} · Things To Do`;
    return;
  }
  if (parts[0] === 'in') { const a = AREAS[parts[1]] ? parts[1] : 'ttdi'; F.pGroup = 'all'; history.replaceState(null, '', '#/'); store.set('ttd-picked', 1); setArea(a).then(() => { if (AREA === a) route(); }); return route(); }
  const wasOpen = !sheet.hidden;
  sheet.hidden = true; document.body.style.overflow = '';
  if (parts[0] === 'saved') { location.replace('#/me'); return; }
  const page = ['events', 'places', 'map', 'news', 'me', 'list', 'parking', 'areas'].includes(parts[0]) ? parts[0] : 'home';
  if (q.get('a') && AREAS[q.get('a')] && q.get('a') !== AREA) { const a = q.get('a'); F.pGroup = 'all'; setArea(a).then(() => { if (AREA === a) render(main.dataset.page); }); }
  if (q.get('t')) F.eType = q.get('t');
  if (q.get('g')) F.pGroup = q.get('g');
  if (q.has('q') && page === 'places') F.q = q.get('q');
  base = h;
  if (parts[0] === 'ask') { history.replaceState(null, '', '#/'); const aq = q.get('q'); setTimeout(() => aq ? ask(aq) : openChat(), 0); }
  if (wasOpen && main.dataset.page === page) { if (page === 'me') render(page); if (lastFocus && lastFocus.isConnected) lastFocus.focus({preventScroll: true}); return; }
  render(page); window.scrollTo(0, 0);
}
function render(page) {
  if (map) { map.remove(); map = null; }
  main.dataset.page = page;
  main.innerHTML = {home, events: eventsPage, places: placesPage, map: mapPage, news: newsPage, me: mePage, list: listPage, parking: parkingPage, areas: areasPage}[page]();
  document.title = {home: 'Things To Do', events: "What's on · Things To Do", places: 'Places · Things To Do', map: 'Map · Things To Do', saved: 'Saved · Things To Do', news: "What's new · Things To Do", me: 'Me · Things To Do', list: 'A shortlist · Things To Do', parking: 'Parking · Things To Do', areas: 'Areas · Things To Do', ask: 'Ask · Things To Do'}[page];
  document.querySelectorAll('.nav a').forEach(a => a.dataset.tab === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'places') $('#psort').value = F.pSort;
  if (page === 'map') { $('#mradius').value = String(F.mRadius); drawMap(); }
}
const closeSheet = () => { if (history.length > 1 && base !== location.hash) location.hash = base; else location.hash = '#/'; };
const refreshHearts = () => document.querySelectorAll('[data-save]').forEach(b => { const on = saved.has(b.dataset.save); b.setAttribute('aria-pressed', on); const s = $('span', b); if (s) s.textContent = on ? 'Saved' : 'Save'; });
function locate(then) {
  if (!navigator.geolocation) return toast('Location is not available on this device');
  toast('Finding you…');
  navigator.geolocation.getCurrentPosition(pos => { here = [pos.coords.latitude, pos.coords.longitude]; then(); }, () => toast('Location is off. Allow it in your browser to search near you.'), {enableHighAccuracy: true, timeout: 10000, maximumAge: 60000});
}

/* ---------- events ---------- */
document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-save],[data-like],[data-who],[data-age],[data-sharelist],[data-saveall],[data-linkdel],[data-still],[data-mpark],[data-checkin],[data-pushon],[data-pushoff],[data-close],[data-ask],[data-askloc],[data-askclear],[data-chatopen],[data-chatclose],[data-mic],[data-mapfull],.mini,[data-areahere],[data-morep],[data-area],[data-etype],[data-econf],[data-pgroup],[data-mgroup],[data-near],[data-share],[data-ics]');
  if (!t) return;
  if (t.classList.contains('mini')) { closeChat(); return; }
  const d = t.dataset;
  if ('save' in d) { ev.preventDefault(); ev.stopPropagation(); saved.has(d.save) ? saved.delete(d.save) : saved.add(d.save); store.set('ttd-saved', [...saved]); refreshHearts(); toast(saved.has(d.save) ? 'Saved' : 'Removed'); if (saved.has(d.save)) { earn('save', d.save); const it = byId(d.save); beh('save', `${d.save} ${it ? it.name || it.title : ''}`); } drawBell(); }
  else if ('checkin' in d) checkIn(d.checkin);
  else if ('pushon' in d) pushOn();
  else if ('like' in d || 'who' in d || 'age' in d) { const p = prefs(); if ('like' in d) p.likes = p.likes.includes(d.like) ? p.likes.filter(x => x !== d.like) : p.likes.concat(d.like); else if ('who' in d) p.who = p.who === d.who ? '' : d.who; else p.age = p.age === d.age ? '' : d.age;
    store.set('ttd-prefs', p); beh('prefs', `${p.likes.join(',')} / ${p.who} / ${p.age}`); t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); if (!('like' in d)) render('me'); }
  else if ('sharelist' in d) { const ids = [...saved].filter(byId).slice(0, 40), url = location.origin + location.pathname + '#/list?ids=' + ids.join(','), data = {title: 'My shortlist', text: `My shortlist on Things To Do (${ids.length} picks)`, url};
    beh('share-list', ids.length); navigator.share ? navigator.share(data).then(() => earn('share')).catch(() => {}) : navigator.clipboard?.writeText(url).then(() => { toast('Link copied'); earn('share'); }); }
  else if ('saveall' in d) { d.saveall.split(',').forEach(i => { if (byId(i)) saved.add(i); }); store.set('ttd-saved', [...saved]); beh('saved-shared-list', d.saveall.split(',').length); toast('Saved to your page'); location.hash = '#/me'; }
  else if ('linkdel' in d) { const l = store.get('ttd-links', []); l.splice(+d.linkdel, 1); store.set('ttd-links', l); render('me'); }
  else if ('still' in d) { const pl = place(d.still); beh(d.ok === '1' ? 'still-open' : 'closed-or-moved', `${d.still} ${pl ? pl.name : ''}`); earn('confirm', d.still); const b = t.closest('.still'); if (b) b.innerHTML = '<small>Thank you. That helps keep the guide right.</small>'; }
  else if ('pushoff' in d) pushOff();
  else if ('close' in d) closeSheet();
  else if ('ask' in d) ask(d.ask);
  else if ('askloc' in d) locate(() => ask(d.askloc, true));
  else if ('askclear' in d) { flushLog(); chat.length = 0; store.set('ttd-chat', []); drawChat(); toast('New chat'); }
  else if ('chatopen' in d) openChat();
  else if ('chatclose' in d) closeChat();
  else if ('mic' in d) listen(t);
  else if ('areahere' in d) locate(() => { const [k, a] = nearestArea(here); if (k > 15) return toast('We do not cover where you are yet'); store.set('ttd-picked', 1); goArea(a); location.hash = '#/'; toast(AREAS[a][1]); });
  else if ('morep' in d) { F.pMax = (F.pMax || 60) + 120; $('#plist').innerHTML = placeList(); }
  else if ('area' in d) { store.set('ttd-picked', 1); goArea(d.area); if ('go' in d) location.hash = '#/'; toast(AREAS[AREA][1]); }
  else if ('etype' in d) { F.eType = d.etype; render('events'); }
  else if ('econf' in d) { F.eConfirmed = !F.eConfirmed; render('events'); }
  else if ('pgroup' in d) { F.pGroup = d.pgroup; render('places'); }
  else if ('mpark' in d) { F.mPark = !F.mPark; t.setAttribute('aria-pressed', F.mPark); pins(false); }
  else if ('mgroup' in d) { F.mGroup = d.mgroup; document.querySelectorAll('[data-mgroup]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mgroup === F.mGroup)); refreshNear(true); }
  else if ('mapfull' in d) { const f = document.body.classList.toggle('mapfull'); if (map) { map.dragging[f || innerWidth >= 900 ? 'enable' : 'disable'](); setTimeout(() => map.invalidateSize(), 60); } }
  else if ('near' in d) locate(() => { if (main.dataset.page === 'map') gotLocation(); else { F.pSort = 'near'; render('places'); } toast('Sorted by distance from you'); });
  else if ('ics' in d) ics(event(d.ics));
  else if ('share' in d) { const data = {title: d.share, text: `${d.share} · Things To Do`, url: location.href};
    navigator.share ? navigator.share(data).then(() => earn('share')).catch(() => {}) : navigator.clipboard?.writeText(location.href).then(() => { toast('Link copied'); earn('share'); }); }
});
document.addEventListener('submit', ev => { const f = ev.target.closest('form'); if (!f) return; ev.preventDefault();
  if ('askhome' in f.dataset) { const i = $('input', f), v = i.value.trim(); i.value = ''; i.blur(); v ? ask(v) : openChat(); }
  else if ('fb' in f.dataset) sendFeedback(f);
  else if ('askform' in f.dataset) { const i = $('input', f), v = i.value.trim(); if (v) { i.value = ''; ask(v); } }
  else if ('search' in f.dataset) { F.q = $('input', f).value; F.pGroup = 'all'; location.hash = '#/places'; } else $('input', f).blur(); });
document.addEventListener('input', ev => { if (ev.target.id === 'pq') { F.q = ev.target.value; $('#plist').innerHTML = placeList(); }
  if (ev.target.id === 'mq') { F.mq = ev.target.value; refreshNear(true); } });
document.addEventListener('change', ev => { if (ev.target.id === 'mradius') { F.mRadius = +ev.target.value; refreshNear(true); }
  if (ev.target.id === 'psort') { F.pSort = ev.target.value; if (F.pSort === 'near' && !here) locate(() => render('places')); $('#plist').innerHTML = placeList(); } });
document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; if (!sheet.hidden) closeSheet(); else if (!chatbox.hidden) closeChat(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flushLog(); flushBeh(); } });
document.addEventListener('submit', ev => { const f = ev.target;
  if (f.matches('[data-linkform]')) { ev.preventDefault(); let u; try { u = new URL(f.u.value.trim()); } catch { return toast('That does not look like a link'); } if (!/^https?:$/.test(u.protocol)) return toast('That does not look like a link');
    const l = store.get('ttd-links', []); l.unshift({u: u.href, h: u.hostname.replace(/^www\./, ''), n: f.n.value.trim()}); store.set('ttd-links', l.slice(0, 60)); beh('kept-link', u.hostname.replace(/^www\./, '')); render('me'); toast('Kept'); }
  else if (f.matches('[data-addform]')) { ev.preventDefault(); const name = f.name.value.trim(); if (!name) return; const b = $('button', f); b.disabled = true;
    send('Place suggested: ' + name.slice(0, 60), {place: name, where: f.where.value.trim(), why: f.why.value.trim(), area: AREAS[AREA][1], when: new Date().toISOString()}).then(ok => { b.disabled = false;
      if (!ok) return toast('Could not send. Try again later.'); const m = store.get('ttd-mine', []); m.push(name.slice(0, 60)); store.set('ttd-mine', m.slice(-20)); earn('add', name.toLowerCase()); render('me'); toast('Thank you. Sent to the team.'); }); } });
window.addEventListener('hashchange', route);

function nearLoad() { if (!here) return; const l = Object.keys(AREAS).map(a => [km(here, centreOf(a)), a]).sort((x, y) => x[0] - y[0]).slice(0, 3).filter(x => x[0] < 15); Promise.all(l.map(x => loadArea(x[1]))).then(() => { useArea(); if (main.dataset.page === 'map') refreshNear(true); }); }
function gotLocation() {
  nearLoad();
  if (main.dataset.page === 'map') { const b = $('[data-near]'); if (b) b.lastChild.textContent = 'Update my location'; $('#nearhint')?.remove(); refreshNear(true); }
  else if (sheet.hidden && main.dataset.page !== 'map') render(main.dataset.page || 'home');
}
function silentLocate() {
  if (!navigator.geolocation || !navigator.permissions) return;
  navigator.permissions.query({name: 'geolocation'}).then(st => { if (st.state !== 'granted') return;
    navigator.geolocation.getCurrentPosition(pos => { here = [pos.coords.latitude, pos.coords.longitude]; gotLocation(); }, () => {}, {maximumAge: 120000, timeout: 8000}); }).catch(() => {});
}
// hovering or focusing a result opens its pin
document.addEventListener('mouseover', ev => { const r = ev.target.closest('[data-pin]'); if (r && map && markers.has(r.dataset.pin)) markers.get(r.dataset.pin).openPopup(); });
const getJ = (f, d) => fetch(f, {cache: 'no-cache'}).then(r => r.ok ? r.json() : d).catch(() => d);
Promise.all([fetch('data.json', {cache: 'no-cache'}).then(r => r.json()), getJ('directory.json', []), getJ('areas.json', null), getJ('logos.json', {}), getJ('parking.json', null)])
  .then(async ([d, dir, ar, lg, pk]) => { if (pk) PARK = {carparks: pk.carparks || [], street: pk.street || []}; const x = ar || {events: [], also: {}, moved: {}}; LOGOS = lg;
    if (x.areas) AREAS = x.areas;
    ALL = {...d, checked: d.places.length, also: x.also || {}, moved: x.moved || {}, places: d.places.concat(dir), events: d.events.concat(x.events)};
    for (const p of ALL.places) { const l = lg[p.id]; if (l) for (const k in l) if (!p[k]) p[k] = l[k]; }
    const first = store.get('ttd-area', 'ttdi'), pr = setArea(first); if (!isHome()) await pr;
    const listed = (/ids=([^&]+)/.exec(location.hash) || [])[1]; if (listed) await needFor(listed.split(',').slice(0, 40));
    route(); silentLocate(); drawPts(); findNews(); drawBell(); earn('open');
    const chatIds = store.get('ttd-chat', []).flatMap(m => m.ids || []); needFor([...saved, ...chatIds]).then(l => { if (l.length && main.dataset.page === 'me') render('me'); }); })
  .catch(() => { main.innerHTML = '<div class="empty"><h3>The guide could not load</h3><p>Check your connection and refresh.</p></div>'; });
})();

/* self-update: a home-screen copy can hold on to old files; if the published version differs, reload once from a fresh address */
fetch('version.json', {cache: 'no-store'}).then(r => r.json()).then(j => {
  if (!j.v || j.v === BUILD || sessionStorage.getItem('ttd-upd') === j.v) return;
  sessionStorage.setItem('ttd-upd', j.v); location.replace(location.pathname + '?v=' + j.v + location.hash);
}).catch(() => {});
