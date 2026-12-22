/* Things To Do – TTDI. Static app: data.json is built from the team sheet by build/build_data.py */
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
const mapsUrl = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${p.name} ${p.address || ''} Taman Tun Dr Ismail Kuala Lumpur`);
const place = id => D.places.find(p => p.id === id), event = id => D.events.find(e => e.id === id);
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
  const where = e.km ? `${e.km} km from TTDI` : 'In TTDI';
  return `<a class="card has-heart" href="#/e/${e.id}">
    ${heartBtn(e.id)}
    <div class="row">${dateBlock(e)}<div><h3>${esc(e.title)}</h3></div></div>
    <p class="sub">${esc(whenShort(e))}${e.time && e.type !== 'recurring' ? ' · ' + esc(e.time) : ''}${e.venue ? '<br>' + esc(e.venue) : ''}</p>
    <div class="foot">
      ${e.type === 'menu' ? '<span class="chip">Festive menu</span>' : ''}
      <span class="chip">${where}</span>
      ${e.price ? `<span class="chip">${esc(e.price.length > 26 ? e.price.slice(0, 24) + '…' : e.price)}</span>` : ''}
      ${e.confirmed ? '<span class="chip ok">Confirmed</span>' : '<span class="chip warn">Not yet confirmed</span>'}
    </div></a>`;
}
function placeCard(p) {
  const dist = distTxt(p);
  return `<a class="card has-heart" href="#/p/${p.id}">
    ${heartBtn(p.id)}
    <div class="row"><div class="mono ${p.group}" aria-hidden="true">${esc(p.name.replace(/^(the|restoran|kedai kopi|cafe)\s+/i,'')[0].toUpperCase())}</div>
      <div><h3>${esc(p.name)}</h3><p class="sub">${esc(p.cat)}</p></div></div>
    ${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}
    <div class="foot">
      ${p.rating ? `<span class="chip star">★ <b>${p.rating.toFixed(1)}</b>${p.reviews ? ` (${p.reviews.toLocaleString()})` : ''}</span>` : ''}
      ${dist ? `<span class="chip">${dist}</span>` : ''}
      ${p.new ? '<span class="chip new">New</span>' : ''}
      ${p.nonhalal ? '<span class="chip">Non-halal</span>' : ''}
      ${p.dir ? '<span class="chip">Not yet checked</span>' : ''}
    </div></a>`;
}
const section = (kicker, title, body, more) => `<section class="sec"><div class="wrap"><div class="sec-head"><div><div class="kicker">${kicker}</div><h2>${title}</h2></div>${more ? `<a class="more" href="${more[0]}">${more[1]}</a>` : ''}</div>${body}</div></section>`;
const footer = () => `<footer class="footer"><div class="wrap">
  <img src="assets/ttdi-lockup-ivory-transparent.svg" alt="Things To Do – TTDI" width="163" height="56">
  <p>A free guide to Eat, Drink, Do &amp; Discover in TTDI.</p>
  <p>Run a place or an event in Taman Tun, or spotted something out of date? Message <a href="https://www.instagram.com/ttd.ttdi/" target="_blank" rel="noopener">@ttd.ttdi</a> on Instagram.</p>
  <p class="fine">Details come from public sources and organisers' own pages, with the date each was last checked. Hours, prices and dates change: check before you head out. Map data © OpenStreetMap contributors. Guide updated ${nice(D.built)} ${D.built.slice(0,4)}.</p>
</div></footer>`;

/* ---------- pages ---------- */
function home() {
  const ev = D.events.filter(live), dated = ev.filter(e => e.type !== 'recurring');
  const wk = addDays(TODAY, 7);
  const soon = dated.filter(e => e.start <= wk && e.type !== 'menu' && e.type !== 'nye').sort((a, b) => (a.km || 0) - (b.km || 0) || (b.confirmed ? 1 : 0) - (a.confirmed ? 1 : 0) || a.start.localeCompare(b.start));
  const nye = dated.filter(e => e.type === 'nye'), menus = dated.filter(e => e.type === 'menu'), rec = ev.filter(e => e.type === 'recurring');
  const later = dated.filter(e => e.start > wk && e.type === 'event');
  const top = [...D.places].filter(p => p.rating).sort((a, b) => score(b) - score(a)).slice(0, 9);
  const fresh = D.places.filter(p => p.new).slice(0, 9);
  const d = d8(TODAY);
  const counts = g => D.places.filter(p => p.group === g).length;
  return `<section class="hero"><div class="wrap">
    <div class="kicker">Taman Tun Dr Ismail · ${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}</div>
    <h1>What's on, and where to go.</h1>
    <p class="lede">A free guide to Eat, Drink, Do &amp; Discover in TTDI, kept by neighbours and checked against each organiser's own page.</p>
    <form class="search" role="search" data-search><label class="skip" for="q">Search</label>${ico.search}<input id="q" type="search" placeholder="Search nasi lemak, coffee, pickleball…" autocomplete="off" enterkeyhint="search"></form>
    <div class="hero-stats"><div><b>${D.places.length}</b>places</div><div><b>${ev.length}</b>things on</div><div><b>${rec.length}</b>every week</div></div>
  </div></section>
  ${soon.length ? section('This week', 'On now and coming up', `<div class="scroller">${soon.slice(0, 10).map(eventCard).join('')}</div>`, ['#/events', 'All events']) : ''}
  ${nye.length ? `<section class="band"><div class="wrap"><div class="sec-head"><div><div class="kicker">Thursday 31 December</div><h2>Counting down to ${+TODAY.slice(0,4) + (TODAY.slice(5,7) === '12' ? 1 : 0)}</h2></div><a class="more" href="#/events?t=nye">See all</a></div><div class="scroller">${nye.map(eventCard).join('')}</div></div></section>` : ''}
  ${menus.length ? section('At the table', 'Festive menus in TTDI', `<div class="scroller">${menus.map(eventCard).join('')}</div>`, ['#/events?t=menu', 'All menus']) : ''}
  ${section('Browse', 'Find a place', `<div class="tiles">${Object.entries(GROUPS).map(([g, n]) => `<a class="tile ${g}" href="#/places?g=${g}"><b>${n}</b><span>${counts(g)} places</span></a>`).join('')}</div>`)}
  ${top.length ? section('Well reviewed', 'Where residents keep going back', `<div class="grid">${top.map(placeCard).join('')}</div>`, ['#/places', 'All places']) : ''}
  ${rec.length ? `<section class="band green"><div class="wrap"><div class="sec-head"><div><div class="kicker">Standing dates</div><h2>Every week in TTDI</h2></div><a class="more" href="#/events?t=recurring">See all</a></div><div class="scroller">${rec.map(eventCard).join('')}</div></div></section>` : ''}
  ${fresh.length ? section('Recently opened', 'New in the neighbourhood', `<div class="grid">${fresh.map(placeCard).join('')}</div>`, ['#/places', 'All places']) : ''}
  ${later.length ? section('Later on', 'In the diary', `<div class="grid">${later.map(eventCard).join('')}</div>`) : ''}
  ${footer()}`;
}

function eventsPage() {
  const all = D.events.filter(live), wk = addDays(TODAY, 7);
  const tabs = [['soon', 'This week', e => e.type !== 'recurring' && e.start <= wk], ['all', 'Everything', () => true], ['ttdi', 'In TTDI', e => !e.km],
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
  return `<div class="wrap"><div class="page-head"><div class="kicker">What's on</div><h1>Events in and around TTDI</h1>
    <p>Each listing links straight to its own event page. "Confirmed" means we checked it against the organiser's page.</p></div>
    <div class="filters"><div class="chips" role="group" aria-label="Filter events">${tabs.map(t => `<button class="fchip" data-etype="${t[0]}" aria-pressed="${F.eType === t[0]}">${t[1]}<small>${all.filter(t[2]).length}</small></button>`).join('')}
      <button class="fchip" data-econf aria-pressed="${F.eConfirmed}">Confirmed only</button></div></div>
    ${list.length ? [...groups].map(([k, v]) => `<div class="day">${k}</div><div class="grid">${v.map(eventCard).join('')}</div>`).join('') : `<div class="empty"><h3>Nothing here yet</h3><p>Try another filter.</p></div>`}
  </div>${footer()}`;
}

function placeList() {
  const q = F.q.trim().toLowerCase();
  let list = D.places.filter(p => (F.pGroup === 'all' || p.group === F.pGroup) && (!q || `${p.name} ${p.cat} ${p.desc || ''} ${p.tip || ''} ${p.address || ''}`.toLowerCase().includes(q)));
  const by = {top: (a, b) => score(b) - score(a) || (a.unchecked ? 1 : 0) - (b.unchecked ? 1 : 0) || a.name.localeCompare(b.name),
    near: (a, b) => (a.ll ? km(here || D.centre, a.ll) : 99) - (b.ll ? km(here || D.centre, b.ll) : 99), az: (a, b) => a.name.localeCompare(b.name),
    new: (a, b) => (b.new ? 1 : 0) - (a.new ? 1 : 0) || a.name.localeCompare(b.name)};
  list.sort(by[F.pSort]);
  const evHits = q ? D.events.filter(live).filter(e => `${e.title} ${e.venue || ''} ${(e.details || []).join(' ')}`.toLowerCase().includes(q)) : [];
  return `<p class="count">${list.length} place${list.length === 1 ? '' : 's'}${q ? ` for “${esc(F.q.trim())}”` : ''}${F.pSort === 'near' && !here ? ' · distances from the centre of TTDI until you tap Near me' : ''}</p>
    ${list.length ? `<div class="grid">${list.map(placeCard).join('')}</div>` : `<div class="empty"><h3>No places match</h3><p>Try a shorter search, or another category.</p></div>`}
    ${evHits.length ? `<div class="day">Events matching</div><div class="grid">${evHits.map(eventCard).join('')}</div>` : ''}`;
}
function placesPage() {
  const n = g => D.places.filter(p => g === 'all' || p.group === g).length;
  return `<div class="wrap"><div class="page-head"><div class="kicker">Places</div><h1>Eat, drink, do and discover</h1></div>
    <div class="filters"><div class="chips" role="group" aria-label="Filter places">${[['all', 'All'], ...Object.entries(GROUPS)].map(([g, l]) => `<button class="fchip" data-pgroup="${g}" aria-pressed="${F.pGroup === g}">${l}<small>${n(g)}</small></button>`).join('')}</div>
      <div class="tools"><form class="search" role="search" data-live>${ico.search}<input id="pq" type="search" aria-label="Search places" placeholder="Search places, dishes, streets" value="${esc(F.q)}" autocomplete="off"></form>
        <select class="select" id="psort" aria-label="Sort places"><option value="top">Top rated</option><option value="near">Nearest</option><option value="new">New first</option><option value="az">A to Z</option></select>
        <button class="btn ghost sm" data-near>${ico.near}Near me</button></div></div>
    <div id="plist">${placeList()}</div></div>${footer()}`;
}

function nearList() {
  const q = F.mq.trim().toLowerCase(), o = here || D.centre;
  return D.places.filter(p => p.ll && (F.mGroup === 'all' || p.group === F.mGroup)
      && (!q || `${p.name} ${p.cat} ${p.desc || ''} ${p.tip || ''} ${p.address || ''}`.toLowerCase().includes(q)))
    .map(p => ({p, k: km(o, p.ll)})).filter(x => !F.mRadius || x.k <= F.mRadius).sort((x, y) => x.k - y.k);
}
const kmTxt = k => k < 0.03 ? 'Here' : k < 1 ? `${Math.round(k * 100) * 10} m` : `${+k.toFixed(1)} km`;
function nearResults() {
  const list = nearList();
  return `<p class="count">${list.length} place${list.length === 1 ? '' : 's'} ${here ? 'near you' : 'from the centre of TTDI'}${F.mRadius ? ` within ${kmTxt(F.mRadius)}` : ''}</p>
    ${list.length ? list.map(({p, k}) => `<a class="near-row" href="#/p/${p.id}" data-pin="${p.id}">
        <span class="mono ${p.group}" aria-hidden="true">${esc(p.name.replace(/^(the|restoran|kedai kopi|cafe)\s+/i,'')[0].toUpperCase())}</span>
        <span class="near-txt"><b>${esc(p.name)}</b><small>${esc(p.cat)}${p.rating ? ` · ★ ${p.rating.toFixed(1)}` : ''}</small></span>
        <span class="near-km">${kmTxt(k)}</span></a>`).join('')
      : `<div class="empty"><h3>Nothing that close</h3><p>Widen the distance or try another search.</p></div>`}`;
}
function mapPage() {
  return `<div class="wrap near"><div class="near-side">
      <div class="page-head" style="padding-top:18px"><div class="kicker">Near me</div><h1 style="font-size:34px">What's around you</h1></div>
      <div class="tools" style="margin-top:12px"><form class="search" role="search" data-live>${ico.search}<input id="mq" type="search" aria-label="Search nearby" placeholder="Coffee, nasi lemak, bar, park…" value="${esc(F.mq)}" autocomplete="off"></form></div>
      <div class="chips" role="group" aria-label="Filter by type" style="margin-top:10px">${[['all', 'All'], ...Object.entries(GROUPS)].map(([g, l]) => `<button class="fchip" data-mgroup="${g}" aria-pressed="${F.mGroup === g}">${l}</button>`).join('')}</div>
      <div class="tools"><button class="btn sm" data-near>${ico.near}${here ? 'Update my location' : 'Use my location'}</button>
        <select class="select" id="mradius" aria-label="Distance"><option value="0">Any distance</option><option value="0.3">Within 300 m</option><option value="0.5">Within 500 m</option><option value="1">Within 1 km</option><option value="2">Within 2 km</option></select></div>
      ${here ? '' : `<p class="note" id="nearhint" style="margin-top:10px">Tap "Use my location" and allow access to sort everything by distance from where you are. Your location stays on your device.</p>`}
      <div id="nlist" class="near-list">${nearResults()}</div>
    </div>
    <div class="near-map"><div id="map" role="application" aria-label="Map of places near you"></div>
      <p class="note" style="margin-top:8px">Pins are placed at street level, so they can sit a few doors from the actual shop. Tap Directions on a place for the exact spot.</p></div></div>`;
}
const COLORS = {eat:'#1E3A2F', coffee:'#7A5E38', bars:'#6E2B26', do:'#3F6B57', shop:'#55606B', care:'#8A5A6B', learn:'#4A5F8A', services:'#6B6B5A'};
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
  map = L.map(cur, {zoomControl: true, attributionControl: true}).setView(here || D.centre, 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  map.rend = L.canvas({padding: .5}).addTo(map);
  map.layer = L.layerGroup().addTo(map);
  pins(true);
}
const markers = new Map();
function pins(fit) {
  if (!map) return; map.closePopup(); map.layer.clearLayers(); markers.clear();
  const list = nearList(), pts = [];
  for (const {p} of list) {
    const m = L.circleMarker(p.ll, {renderer: map.rend, radius: 8, color: '#fff', weight: 2, fillColor: COLORS[p.group], fillOpacity: .95}).addTo(map.layer)
      .bindPopup(`<div class="pop"><b>${esc(p.name)}</b><span>${esc(p.cat)}${here ? ' · ' + kmTxt(km(here, p.ll)) : ''}</span><a href="#/p/${p.id}">View details</a> · <a href="${mapsUrl(p)}" target="_blank" rel="noopener">Directions</a></div>`);
    markers.set(p.id, m); pts.push(p.ll);
  }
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

function savedPage() {
  const ps = D.places.filter(p => saved.has(p.id)), es = D.events.filter(e => saved.has(e.id) && live(e));
  return `<div class="wrap"><div class="page-head"><div class="kicker">Saved</div><h1>Your shortlist</h1><p>Saved on this device only. No account needed.</p></div>
    ${ps.length + es.length ? `${es.length ? `<div class="day">Events</div><div class="grid">${es.map(eventCard).join('')}</div>` : ''}${ps.length ? `<div class="day">Places</div><div class="grid">${ps.map(placeCard).join('')}</div>` : ''}`
      : `<div class="empty"><h3>Nothing saved yet</h3><p>Tap the heart on a place or an event to keep it here.</p><p style="margin-top:18px"><a class="btn" href="#/places">Browse places</a></p></div>`}
  </div>${footer()}`;
}

/* ---------- detail sheets ---------- */
const fact = (k, v, small) => v ? `<div><dt>${k}</dt><dd>${v}${small ? `<small>${small}</small>` : ''}</dd></div>` : '';
function placeSheet(p) {
  const evs = D.events.filter(e => e.place === p.id && live(e)), dist = distTxt(p);
  return `<button class="x" data-close aria-label="Close">${ico.x}</button>
    <div class="kicker">${esc(p.cat)}${p.new ? ' · New' : ''}</div><h2 id="sheet-title">${esc(p.name)}</h2>
    ${p.desc ? `<p class="lead">${esc(p.desc)}</p>` : ''}
    ${p.unchecked ? `<div class="warnbox">We have not re-checked this one recently. Confirm it is open before you head out.</div>` : ''}
    ${p.dir ? `<div class="warnbox">Directory listing from OpenStreetMap. We have not visited or checked this one yet, so confirm it is open before you head out.</div>` : ''}
    ${p.tip ? `<div class="tip"><b>Good to know</b>${esc(p.tip)}</div>` : ''}
    <dl class="facts">
      ${fact('Where', p.address ? esc(p.address) : '', dist ? `About ${dist} from you` : '')}
      ${fact('Hours', p.hours ? esc(p.hours) : '', 'As listed. Check before you head out.')}
      ${fact('Rating', p.rating ? `★ ${p.rating.toFixed(1)}${p.reviews ? ` from ${p.reviews.toLocaleString()} Google reviews` : ' on Google'}` : '', p.checked ? `Read ${nice(p.checked)} ${p.checked.slice(0,4)}` : '')}
      ${fact('Website', p.web ? `<a href="${esc(p.web)}" target="_blank" rel="noopener">${esc(p.web.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, ''))}</a>` : '')}
      ${fact('Instagram', p.ig ? `<a href="https://www.instagram.com/${esc(p.ig)}/" target="_blank" rel="noopener">@${esc(p.ig)}</a>` : '')}
    </dl>
    <div class="actions">
      <a class="btn" href="${mapsUrl(p)}" target="_blank" rel="noopener">${ico.pin}Directions</a>
      <button class="btn ghost" data-save="${p.id}" aria-pressed="${saved.has(p.id)}">${ico.heart}<span>${saved.has(p.id) ? 'Saved' : 'Save'}</span></button>
      <button class="btn ghost" data-share="${esc(p.name)}">${ico.share}Share</button>
    </div>
    ${evs.length ? `<div class="rel"><div class="kicker">On here</div>${evs.map(eventCard).join('')}</div>` : ''}
    <p class="note">${p.dir ? 'Listing data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. ' : ''}${p.checked ? `Last checked ${nice(p.checked)} ${p.checked.slice(0,4)}. ` : ''}Prices and hours are as reported and may have changed.${p.src ? ` <a href="${esc(p.src)}" target="_blank" rel="noopener">Source</a>.` : ''} Something wrong? Tell <a href="https://www.instagram.com/ttd.ttdi/" target="_blank" rel="noopener">@ttd.ttdi</a>.</p>`;
}
function eventSheet(e) {
  const p = e.place && place(e.place);
  const when = e.type === 'recurring' ? esc(e.when) : e.start === e.end ? niceLong(e.start) + ' ' + e.start.slice(0,4) : esc(e.when);
  return `<button class="x" data-close aria-label="Close">${ico.x}</button>
    <div class="kicker">${TYPES[e.type]}${e.km ? ` · ${e.km} km from TTDI` : ' · In TTDI'}</div><h2 id="sheet-title">${esc(e.title)}</h2>
    ${e.confirmed ? `<span class="chip ok">Confirmed with the organiser's page${e.checked ? `, ${nice(e.checked)}` : ''}</span>` : `<div class="warnbox">Listed elsewhere but not yet confirmed with the organiser. Check the event page before you go.</div>`}
    <dl class="facts">
      ${fact('When', when, e.time && e.type !== 'recurring' ? esc(e.time) : '')}
      ${fact('Where', e.venue ? esc(e.venue) : '')}
      ${fact('Price', e.price ? esc(e.price) : '')}
      ${fact('Note', e.who ? esc(e.who) : '')}
    </dl>
    ${e.details && e.details.length ? `<ul class="bul">${e.details.map(l => `<li>${esc(l).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">link</a>')}</li>`).join('')}</ul>` : ''}
    <div class="actions">
      <a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">${ico.ext}${e.type === 'menu' ? 'Menu and booking' : 'Event page'}</a>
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
function route() {
  const h = location.hash || '#/', [path, qs] = h.slice(2).split('?'), parts = path.split('/'), q = new URLSearchParams(qs || '');
  if ((parts[0] === 'p' || parts[0] === 'e') && parts[1]) {
    const item = parts[0] === 'p' ? place(parts[1]) : event(parts[1]);
    if (!item) { location.replace('#/'); return; }
    if (!main.dataset.page) render(parts[0] === 'p' ? 'places' : 'events');
    panel.innerHTML = parts[0] === 'p' ? placeSheet(item) : eventSheet(item);
    if (sheet.hidden) lastFocus = document.activeElement;
    sheet.hidden = false; document.body.style.overflow = 'hidden'; panel.scrollTop = 0; $('.x', panel).focus({preventScroll: true});
    document.title = `${item.name || item.title} · Things To Do – TTDI`;
    return;
  }
  const wasOpen = !sheet.hidden;
  sheet.hidden = true; document.body.style.overflow = '';
  const page = ['events', 'places', 'map', 'saved'].includes(parts[0]) ? parts[0] : 'home';
  if (q.get('t')) F.eType = q.get('t');
  if (q.get('g')) F.pGroup = q.get('g');
  if (q.has('q')) F.q = q.get('q');
  base = h;
  if (wasOpen && main.dataset.page === page) { if (page === 'saved') render(page); if (lastFocus && lastFocus.isConnected) lastFocus.focus({preventScroll: true}); return; }
  render(page); window.scrollTo(0, 0);
}
function render(page) {
  if (map) { map.remove(); map = null; }
  main.dataset.page = page;
  main.innerHTML = {home, events: eventsPage, places: placesPage, map: mapPage, saved: savedPage}[page]();
  document.title = {home: 'Things To Do – TTDI', events: "What's on · Things To Do – TTDI", places: 'Places · Things To Do – TTDI', map: 'Map · Things To Do – TTDI', saved: 'Saved · Things To Do – TTDI'}[page];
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
  const t = ev.target.closest('[data-save],[data-close],[data-etype],[data-econf],[data-pgroup],[data-mgroup],[data-near],[data-share],[data-ics]');
  if (!t) return;
  const d = t.dataset;
  if ('save' in d) { ev.preventDefault(); ev.stopPropagation(); saved.has(d.save) ? saved.delete(d.save) : saved.add(d.save); store.set('ttd-saved', [...saved]); refreshHearts(); toast(saved.has(d.save) ? 'Saved' : 'Removed'); }
  else if ('close' in d) closeSheet();
  else if ('etype' in d) { F.eType = d.etype; render('events'); }
  else if ('econf' in d) { F.eConfirmed = !F.eConfirmed; render('events'); }
  else if ('pgroup' in d) { F.pGroup = d.pgroup; render('places'); }
  else if ('mgroup' in d) { F.mGroup = d.mgroup; document.querySelectorAll('[data-mgroup]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mgroup === F.mGroup)); refreshNear(true); }
  else if ('near' in d) locate(() => { if (main.dataset.page === 'map') gotLocation(); else { F.pSort = 'near'; render('places'); } toast('Sorted by distance from you'); });
  else if ('ics' in d) ics(event(d.ics));
  else if ('share' in d) { const data = {title: d.share, text: `${d.share} · Things To Do – TTDI`, url: location.href};
    navigator.share ? navigator.share(data).catch(() => {}) : navigator.clipboard?.writeText(location.href).then(() => toast('Link copied')); }
});
document.addEventListener('submit', ev => { const f = ev.target.closest('form'); if (!f) return; ev.preventDefault();
  if ('search' in f.dataset) { F.q = $('input', f).value; F.pGroup = 'all'; location.hash = '#/places'; } else $('input', f).blur(); });
document.addEventListener('input', ev => { if (ev.target.id === 'pq') { F.q = ev.target.value; $('#plist').innerHTML = placeList(); }
  if (ev.target.id === 'mq') { F.mq = ev.target.value; refreshNear(true); } });
document.addEventListener('change', ev => { if (ev.target.id === 'mradius') { F.mRadius = +ev.target.value; refreshNear(true); }
  if (ev.target.id === 'psort') { F.pSort = ev.target.value; if (F.pSort === 'near' && !here) locate(() => render('places')); $('#plist').innerHTML = placeList(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });
window.addEventListener('hashchange', route);

function gotLocation() {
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
Promise.all([fetch('data.json').then(r => r.json()), fetch('directory.json').then(r => r.ok ? r.json() : []).catch(() => [])])
  .then(([d, dir]) => { D = d; D.checked = d.places.length; D.places = d.places.concat(dir); route(); silentLocate(); })
  .catch(() => { main.innerHTML = '<div class="empty"><h3>The guide could not load</h3><p>Check your connection and refresh.</p></div>'; });
})();
