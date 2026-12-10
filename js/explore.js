'use strict';
/* ====== חקירת ישויות: מפה, ענן מילים, ורשת מקומות ======
   מפה: Leaflet (נטען רק כשפותחים את המפה) על אריחי CARTO/OpenStreetMap; מקומות עם קואורדינטות מוויקידאטה.
   ענן מילים: פריסה ספירלית ב-SVG, גודל = מספר כתבות.
   רשת מקומות: H.placeNet (משמש בכרטיס 12 בתמונה ההיסטורית הרחבה).
   כל הספירות כאן הן אזכור ישיר בכתבה (בלי תתי-ישויות), בתוך המסננים של עיתונים ושנים. */

const XP = { papers: null, y0: null, y1: null, measure: 'arts', kinds: 'all', ctype: 'all', cn: 120, sel: null };
const XP_SETTLE = new Set(['city', 'town', 'village', 'locality', 'quarter', 'street', 'colony', 'place', 'neighborhood', 'suburb', 'port', 'settlement']);
const XP_AREA = new Set(['country', 'region', 'governorate', 'state', 'province', 'empire', 'continent', 'district']);
const XP_TCOL = { top: '#183445', ev: '#a07a12', ppl: '#b4532a', pl: '#1b6ca8', org: '#2f7d5b', grp: '#8e44ad' };

function xpInit() {
  if (!XP.papers) XP.papers = new Set(H.paperKeys);
  if (XP.y0 == null) { XP.y0 = +H.years[0]; XP.y1 = +H.years[H.years.length - 1]; }
}
function xpArts() {
  xpInit();
  return H.A.filter(a => XP.papers.has(a.p) && +a.d.slice(0, 4) >= XP.y0 && +a.d.slice(0, 4) <= XP.y1);
}
/* ספירת אזכורים ישירים לפי סוג ישות */
function xpCount(type, arts) {
  const m = new Map();
  for (const a of arts) for (const k of a['k_' + type]) { let c = m.get(k); if (!c) m.set(k, c = { key: k, n: 0, papers: {} }); c.n++; c.papers[a.p] = (c.papers[a.p] || 0) + 1; }
  return m;
}
/* מסננים משותפים למפה ולענן: עיתונים ושנים */
function xpFilters(onChange) {
  xpInit();
  const papers = h('div', { class: 'xpp' }, H.paperKeys.map(p => h('label', { class: 'xpchk' },
    h('input', { type: 'checkbox', checked: XP.papers.has(p), onchange: e => { e.target.checked ? XP.papers.add(p) : XP.papers.delete(p); onChange(); } }),
    h('i', { class: 'dot', style: { background: H.pcol(p) } }), H.pname(p))));
  const ysel = (v, set) => h('select', { class: 'xpsel', onchange: e => { set(+e.target.value); onChange(); } }, H.years.map(y => h('option', { value: y, selected: +y === v }, y)));
  const years = h('div', { class: 'xpy' }, h('span', { class: 'small muted' }, L('שנים', 'Years')),
    ysel(XP.y0, v => { XP.y0 = Math.min(v, XP.y1); }), '–', ysel(XP.y1, v => { XP.y1 = Math.max(v, XP.y0); }));
  return h('div', { class: 'xpfilters' }, papers, years);
}

/* ---------- מפה ---------- */
let leafletP = null;
function loadLeaflet() {
  if (leafletP) return leafletP;
  leafletP = new Promise((res, rej) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.crossOrigin = '';
    css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
    document.head.append(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.crossOrigin = '';
    s.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
    s.onload = () => res(window.L); s.onerror = () => { leafletP = null; rej(new Error('leaflet')); };
    document.head.append(s);
  });
  return leafletP;
}
function xpKindOk(info) {
  if (XP.kinds === 'all') return true;
  const k = (info.k || '').toLowerCase();
  return XP.kinds === 'settle' ? !XP_AREA.has(k) : XP_AREA.has(k);
}
/* מרכזיות ברשת: בכמה מקומות שונים המקום נזכר יחד באותה כתבה */
function xpDegree(arts) {
  const nb = new Map();
  for (const a of arts) {
    const ks = a.k_pl;
    for (const x of ks) { let s = nb.get(x); if (!s) nb.set(x, s = new Set()); for (const y of ks) if (y !== x) s.add(y); }
  }
  return nb;
}
H.xpMap = function (host) {
  host.innerHTML = '';
  const measures = [['arts', L('מספר כתבות', 'Number of articles')], ['deg', L('מרכזיות ברשת המקומות', 'Centrality in the place network')]];
  const kinds = [['all', L('כל המקומות', 'All places')], ['settle', L('ערים, עיירות ואתרים', 'Cities, towns and sites')], ['area', L('מדינות ואזורים', 'Countries and regions')]];
  const mk = (opts, cur, set) => h('div', { class: 'seg xpseg' }, opts.map(([k, l]) => h('button', { class: cur === k ? 'on' : '', onclick: () => { set(k); H.xpMap(host); } }, l)));
  host.append(xpFilters(() => H.xpMap(host)),
    h('div', { class: 'xprow' }, h('span', { class: 'small muted' }, L('גודל העיגול:', 'Circle size:')), mk(measures, XP.measure, k => XP.measure = k),
      mk(kinds, XP.kinds, k => XP.kinds = k)),
    h('p', { class: 'small muted xpnote' }, XP.measure === 'arts'
      ? L('גודל העיגול = מספר הכתבות שבהן המקום מוזכר ישירות (בתוך העיתונים והשנים שנבחרו).', 'Circle size = number of articles that mention the place directly (within the selected newspapers and years).')
      : L('גודל העיגול = בכמה מקומות שונים המקום נזכר יחד באותן כתבות: מקום "מרכזי" מחבר בין הרבה מקומות אחרים.', 'Circle size = how many different places are mentioned together with it in the same articles: a "central" place connects many other places.')));
  const arts = xpArts(), cnt = xpCount('pl', arts), deg = XP.measure === 'deg' ? xpDegree(arts) : null;
  const pts = [], noGeo = [];
  for (const c of cnt.values()) {
    const info = H.ents.pl[c.key]; if (!info || !xpKindOk(info)) continue;
    c.v = deg ? (deg.get(c.key) || new Set()).size : c.n;
    if (info.lat == null || info.lon == null) { noGeo.push(c); continue; }
    pts.push(Object.assign(c, { info, lat: info.lat, lon: info.lon }));
  }
  pts.sort((a, b) => b.v - a.v);
  const mapBox = h('div', { class: 'xpmap' }, h('div', { class: 'loading' }, L('טוען מפה…', 'Loading map…')));
  const side = h('div', { class: 'xpside' });
  host.append(h('div', { class: 'xpmaplay' }, mapBox, side));
  const coll = new Set(searchPlacesX());
  const vmax = Math.max(1, ...pts.map(p => p.v));
  const radius = v => 3 + 26 * Math.sqrt(v / vmax);
  const placeArts = key => arts.filter(a => a.k_pl.includes(key));
  let markers = new Map(), map = null;
  const showInfo = p => {
    XP.sel = p.key;
    side.querySelectorAll('.xpli').forEach(li => li.classList.toggle('on', li.dataset.k === p.key));
    const box = $('.xpinfo', side); box.innerHTML = '';
    const pa = placeArts(p.key);
    box.append(h('h4', {}, H.label(p.key)),
      h('div', { class: 'small muted' }, [p.info.k, ...(p.info.up || []).slice(0, 1).map(H.label)].filter(Boolean).join(' · ')),
      h('div', { class: 'kv xpkv' }, h('div', {}, h('b', {}, nf(p.n)), L('כתבות', 'articles')), deg || XP.measure === 'deg' ? h('div', {}, h('b', {}, nf(p.v)), L('מקומות נלווים', 'co-mentioned places')) : null),
      h('div', { class: 'stk', style: { margin: '6px 0' } }, H.paperKeys.map(k => p.papers[k] ? h('i', { style: { width: (p.papers[k] / p.n * 100) + '%', background: H.pcol(k) }, title: H.pname(k) + ': ' + p.papers[k] }) : null)),
      h('div', { class: 'chips' },
        h('button', { class: 'btn sm pri', onclick: () => H.openList({ title: H.label(p.key), arts: pa, filter: { ents: [{ type: 'pl', key: p.key }] } }) }, L(`${nf(pa.length)} הכתבות`, `The ${nf(pa.length)} articles`)),
        h('button', { class: 'btn sm', onclick: () => H.showEntity('pl', p.key) }, L('כרטיס הישות', 'Entity card'))));
  };
  side.append(h('div', { class: 'xpinfo' }, h('p', { class: 'small muted' }, L('לחצו על עיגול במפה או על מקום ברשימה.', 'Click a circle on the map or a place in the list.'))),
    h('div', { class: 'xph' }, L(`המקומות הבולטים (${nf(pts.length)} על המפה)`, `Leading places (${nf(pts.length)} on the map)`)),
    h('ol', { class: 'xplist' }, pts.slice(0, 25).map(p => h('li', { class: 'xpli', 'data-k': p.key, tabindex: 0,
      onclick: () => { if (map) { map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 5), { duration: .6 }); const m = markers.get(p.key); m && m.openTooltip(); } showInfo(p); },
      onkeydown: e => { if (e.key === 'Enter') e.target.click(); } }, h('span', {}, H.label(p.key)), h('b', {}, nf(p.v))))),
    noGeo.length ? h('p', { class: 'small muted' }, L(`${nf(noGeo.length)} מקומות נוספים אין להם קואורדינטות ואינם מוצגים.`, `${nf(noGeo.length)} further places have no coordinates and are not shown.`)) : null);
  loadLeaflet().then(LF => {
    mapBox.innerHTML = '';
    map = LF.map(mapBox, { worldCopyJump: true, zoomSnap: .5, scrollWheelZoom: true });
    LF.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 12,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Wikidata'
    }).addTo(map);
    for (const p of pts.slice().reverse()) { // הגדולים אחרונים? לא: הקטנים מעל הגדולים, כדי שאפשר יהיה ללחוץ עליהם
      const m = LF.circleMarker([p.lat, p.lon], { radius: radius(p.v), color: coll.has(p.key) ? '#d35400' : '#fff', weight: coll.has(p.key) ? 2.5 : 1, fillColor: '#1b6ca8', fillOpacity: .55 });
      m.bindTooltip(`<b>${esc(H.label(p.key))}</b><br>${nf(p.n)} ${L('כתבות', 'articles')}${XP.measure === 'deg' ? ' · ' + nf(p.v) + ' ' + L('מקומות נלווים', 'co-mentioned places') : ''}`, { direction: 'top', opacity: .95 });
      m.on('click', () => showInfo(p));
      markers.set(p.key, m);
    }
    // הסדר: הגדולים קודם (מתחת), הקטנים אחר כך (מעל)
    [...pts].sort((a, b) => b.v - a.v).forEach(p => markers.get(p.key).addTo(map));
    const ll = pts.filter(p => !XP_AREA.has((p.info.k || '').toLowerCase())).map(p => [p.lat, p.lon]);
    if (ll.length) map.fitBounds(LF.latLngBounds(ll).pad(.08), { maxZoom: 6 }); else map.setView([45, 25], 3);
    if (XP.sel) { const p = pts.find(x => x.key === XP.sel); if (p) showInfo(p); }
  }).catch(() => { mapBox.innerHTML = ''; mapBox.append(h('p', { class: 'muted', style: { padding: '16px' } }, L('לא ניתן לטעון את ספריית המפות (נדרש חיבור לאינטרנט).', 'The map library could not be loaded (an internet connection is required).'))); });
};
function searchPlacesX() { return (H.cfg.collection_places || []).filter(k => H.entity('pl', k)); }

/* ---------- ענן מילים ---------- */
H.xpCloud = function (host) {
  host.innerHTML = '';
  const types = [['all', L('כל הסוגים', 'All types')], ...Object.entries(H.TYPES)];
  const tseg = h('div', { class: 'seg xpseg xptypes' }, types.map(([k, l]) => h('button', { class: XP.ctype === k ? 'on' : '', onclick: () => { XP.ctype = k; H.xpCloud(host); } }, l)));
  const nsel = h('select', { class: 'xpsel', 'aria-label': L('מספר מילים', 'Number of words'), onchange: e => { XP.cn = +e.target.value; H.xpCloud(host); } }, [60, 120, 200].map(n => h('option', { value: n, selected: XP.cn === n }, L(`${n} מילים`, `${n} words`))));
  host.append(xpFilters(() => H.xpCloud(host)), h('div', { class: 'xprow' }, tseg, nsel),
    h('p', { class: 'small muted xpnote' }, (XP.ctype === 'all'
      ? L('גודל = מספר הכתבות שבהן הישות מוזכרת ישירות; צבע = סוג הישות.', 'Size = number of articles that mention the entity directly; colour = entity type.')
      : L('גודל = מספר הכתבות שבהן הישות מוזכרת ישירות; צבע = העיתון שבו היא מוזכרת הכי הרבה.', 'Size = number of articles that mention the entity directly; colour = the newspaper that mentions it most.'))
      + L(' לחיצה על מילה פותחת את כרטיס הישות.', ' Click a word to open the entity card.')));
  const arts = xpArts();
  let words = [];
  for (const t of (XP.ctype === 'all' ? Object.keys(H.TYPES) : [XP.ctype])) for (const c of xpCount(t, arts).values()) if (H.ents[t][c.key]) words.push(Object.assign(c, { type: t, label: H.label(c.key) }));
  words.sort((a, b) => b.n - a.n); words = words.slice(0, XP.cn);
  const box = h('div', { class: 'xpcloud' }); host.append(box);
  if (!words.length) { box.append(h('p', { class: 'muted' }, L('אין נתונים בבחירה הזו.', 'No data for this selection.'))); return; }
  if (XP.ctype !== 'all') host.append(h('div', { class: 'legend' }, H.paperKeys.filter(p => XP.papers.has(p)).map(p => h('span', {}, h('i', { class: 'dot', style: { background: H.pcol(p) } }), H.pname(p)))));
  else host.append(h('div', { class: 'legend' }, Object.keys(H.TYPES).map(t => h('span', {}, h('i', { class: 'dot', style: { background: XP_TCOL[t] } }), H.TYPES[t]))));
  const nmax = words[0].n, nmin = words[words.length - 1].n;
  const fs = n => 12 + 42 * (nmax === nmin ? 1 : Math.sqrt((n - nmin) / (nmax - nmin)));
  const ctx = document.createElement('canvas').getContext('2d');
  const fam = getComputedStyle(document.body).fontFamily;
  const W = Math.max(320, box.clientWidth || 900), Hh = Math.round(Math.max(360, Math.min(620, W * .55)));
  const placed = [];
  const hit = r => placed.some(q => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y);
  for (const w of words) {
    const size = fs(w.n); ctx.font = `600 ${size}px ${fam}`;
    const tw = ctx.measureText(w.label).width + 6, th = size * 1.08;
    let ok = null;
    for (let i = 0; i < 4000; i++) {
      const a = i * .21, rr = 2.2 * a;
      const x = W / 2 + rr * Math.cos(a) * (W / Hh) - tw / 2, y = Hh / 2 + rr * Math.sin(a) - th / 2;
      const r = { x, y, w: tw, h: th };
      if (x < 2 || y < 2 || x + tw > W - 2 || y + th > Hh - 2) { if (rr > W) break; continue; }
      if (!hit(r)) { ok = r; break; }
    }
    if (!ok) continue;
    placed.push(Object.assign(ok, { w0: w, size }));
  }
  const svg = S('svg', { viewBox: `0 0 ${W} ${Hh}`, width: '100%', role: 'img', 'aria-label': L('ענן מילים', 'Word cloud') });
  svg.style.height = 'auto'; svg.style.direction = 'ltr';
  const domP = w => H.paperKeys.filter(p => XP.papers.has(p)).sort((a, b) => (w.papers[b] || 0) - (w.papers[a] || 0))[0];
  for (const r of placed) {
    const w = r.w0, col = XP.ctype === 'all' ? XP_TCOL[w.type] : H.pcol(domP(w));
    const t = S('text', { x: r.x + r.w / 2, y: r.y + r.h * .8, 'text-anchor': 'middle', 'font-size': r.size.toFixed(1), 'font-weight': 600, fill: col, class: 'xpword', tabindex: 0, direction: /[֐-׿]/.test(w.label) ? 'rtl' : 'ltr', 'unicode-bidi': 'plaintext' }, w.label);
    const go = () => { $('#tip').style.display = 'none'; H.showEntity(w.type, w.key); };
    t.addEventListener('click', go);
    t.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    H.tip(t, () => `<b>${esc(w.label)}</b> · ${esc(H.TYPE1[w.type])}<br>${nf(w.n)} ${L('כתבות', 'articles')}<br>` + H.paperKeys.filter(p => w.papers[p]).map(p => `${esc(H.pname(p))}: ${nf(w.papers[p])}`).join(' · '));
    svg.append(t);
  }
  box.append(svg);
  if (placed.length < words.length) host.append(h('p', { class: 'small muted' }, L(`${words.length - placed.length} מילים קטנות לא נכנסו לענן.`, `${words.length - placed.length} small words did not fit in the cloud.`)));
};

/* ---------- רשת מקומות (כרטיס 12) ---------- */
const NET = { n: 40, min: null, focus: null };
const NET_COLS = ['#1b6ca8', '#b4532a', '#2f7d5b', '#8e44ad', '#a07a12', '#c0392b', '#16a085', '#5d6d7e'];
function countryOf(key) {
  const info = H.ents.pl[key] || {};
  if ((info.k || '').toLowerCase() === 'country') return key;
  for (const x of H.anc(key)) if (H.typeOf(x) === 'pl' && ((H.ents.pl[x] || {}).k || '').toLowerCase() === 'country') return x;
  return null;
}
H.placeNet = function (host, o = {}) {
  host.innerHTML = '';
  const top = [...H.idx.pl.values()].sort((a, b) => b.count - a.count).slice(0, NET.n);
  const set = new Set(top.map(e => e.key)), w = new Map();
  for (const a of H.A) { const ks = a.k_pl.filter(k => set.has(k)); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const key = [ks[i], ks[j]].sort().join('|'); w.set(key, (w.get(key) || 0) + 1); } }
  const allW = [...w.values()].sort((a, b) => b - a);
  if (NET.min == null) NET.min = Math.max(2, allW[Math.min(allW.length - 1, Math.round(NET.n * 2.5))] || 2); // ברירת מחדל: כ-2.5 קשרים למקום
  const links = [...w.entries()].filter(([, n]) => n >= NET.min).map(([k, n]) => { const [a, b] = k.split('|'); return { a, b, w: n }; });
  const used = new Set(links.flatMap(l => [l.a, l.b]));
  // צבע לפי מדינה (8 המדינות הנפוצות ברשת; השאר אפור)
  const cOf = new Map(top.map(e => [e.key, countryOf(e.key)]));
  const cCount = new Map(); for (const e of top) if (used.has(e.key)) { const c = cOf.get(e.key); if (c) cCount.set(c, (cCount.get(c) || 0) + e.count); }
  const cTop = [...cCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, NET_COLS.length).map(([c]) => c);
  const colOf = k => { const i = cTop.indexOf(cOf.get(k)); return i < 0 ? '#9aa9b2' : NET_COLS[i]; };
  const coll = new Set(searchPlacesX());
  const nodes = top.filter(e => used.has(e.key)).map(e => ({ key: e.key, label: e.h, count: e.count, color: colOf(e.key), ring: coll.has(e.key) }));
  // בקרות
  const nsel = h('select', { class: 'xpsel', 'aria-label': L('מספר מקומות', 'Number of places'), onchange: e => { NET.n = +e.target.value; NET.min = null; NET.focus = null; H.placeNet(host, o); } }, [25, 40, 60].map(n => h('option', { value: n, selected: NET.n === n }, L(`${n} המקומות המוזכרים ביותר`, `The ${n} most mentioned places`))));
  const maxW = Math.max(3, Math.min(60, allW[0] || 3));
  const sl = h('input', { type: 'range', min: 2, max: maxW, value: Math.min(NET.min, maxW), 'aria-label': L('סף קשר', 'Link threshold'), style: { width: '180px' } });
  const lab = h('span', { class: 'small' }, L(`קו = לפחות ${NET.min} כתבות משותפות (${nf(links.length)} קווים)`, `Line = at least ${NET.min} shared articles (${nf(links.length)} lines)`));
  sl.addEventListener('change', () => { NET.min = +sl.value; NET.focus = null; H.placeNet(host, o); });
  sl.addEventListener('input', () => { lab.textContent = L(`קו = לפחות ${sl.value} כתבות משותפות`, `Line = at least ${sl.value} shared articles`); });
  const reset = h('button', { class: 'btn sm', onclick: () => { vb = [0, 0, W, Hh]; applyVB(); } }, L('איפוס תקריב', 'Reset zoom'));
  host.append(h('div', { class: 'xprow' }, nsel, sl, lab, reset));
  const legend = h('div', { class: 'legend' }, cTop.map((c, i) => h('span', {}, h('i', { class: 'dot', style: { background: NET_COLS[i] } }), H.label(c))), h('span', {}, h('i', { class: 'dot', style: { background: '#9aa9b2' } }), L('אחר', 'Other')),
    coll.size ? h('span', {}, h('i', { class: 'dot', style: { background: '#fff', boxShadow: '0 0 0 2px #d35400' } }), L('מקומות האיסוף', 'Collection places')) : null);
  const lay = h('div', { class: 'netlay' }); const chart = h('div', { class: 'netchart' }); const panel = h('div', { class: 'netpanel' });
  lay.append(chart, panel); host.append(lay, legend);
  const W = Math.max(480, chart.clientWidth || (host.clientWidth || 900) - 270), Hh = o.height || 560;
  // פריסה: כוחות דחייה/משיכה + מניעת חפיפה של עיגולים ותוויות
  const n = nodes.length, idx = new Map(nodes.map((d, i) => [d.key, i]));
  const cmax = Math.max(1, ...nodes.map(d => d.count));
  nodes.forEach((d, i) => { const a = i / n * 2 * Math.PI; d.x = W / 2 + Math.cos(a) * W * .32; d.y = Hh / 2 + Math.sin(a) * Hh * .32; d.vx = d.vy = 0; d.r = 5 + 20 * Math.sqrt(d.count / cmax); d.fs = 11 + 4 * Math.sqrt(d.count / cmax); d.lw = d.label.length * d.fs * .55; });
  const LK = links.map(l => ({ ...l, i: idx.get(l.a), j: idx.get(l.b) })).filter(l => l.i != null && l.j != null);
  const wmax = Math.max(1, ...LK.map(l => l.w));
  for (let it = 0; it < 500; it++) {
    const cool = 1 - it / 500;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = nodes[i], B = nodes[j]; let dx = A.x - B.x, dy = A.y - B.y; const d2 = dx * dx + dy * dy + .01, d = Math.sqrt(d2);
      let f = 3200 / d2 * cool;
      const minD = A.r + B.r + 14; if (d < minD) f += (minD - d) * .5;
      if (Math.abs(dy) < 18 && Math.abs(dx) < (A.lw + B.lw) / 2 + 6) f += .8; // תוויות על אותו גובה
      dx /= d; dy /= d; A.vx += dx * f; A.vy += dy * f; B.vx -= dx * f; B.vy -= dy * f;
    }
    for (const l of LK) {
      const A = nodes[l.i], B = nodes[l.j]; const dx = B.x - A.x, dy = B.y - A.y; const d = Math.sqrt(dx * dx + dy * dy) + .01;
      const target = 60 + 150 * (1 - Math.sqrt(l.w / wmax)); const f = (d - target) * .01 * (.6 + Math.sqrt(l.w / wmax));
      A.vx += dx / d * f; A.vy += dy / d * f; B.vx -= dx / d * f; B.vy -= dy / d * f;
    }
    for (const d of nodes) {
      d.vx += (W / 2 - d.x) * .005; d.vy += (Hh / 2 - d.y) * .008;
      d.x += Math.max(-10, Math.min(10, d.vx)); d.y += Math.max(-10, Math.min(10, d.vy)); d.vx *= .8; d.vy *= .8;
      d.x = Math.max(d.lw / 2 + 4, Math.min(W - d.lw / 2 - 4, d.x)); d.y = Math.max(d.r + 20, Math.min(Hh - d.r - 6, d.y));
    }
  }
  // מתיחה למסגרת: הפריסה מתכנסת למרכז, אז ממלאים את כל השטח (עם שוליים לתוויות)
  if (n > 1) {
    const x0 = Math.min(...nodes.map(d => d.x)), x1 = Math.max(...nodes.map(d => d.x)), y0 = Math.min(...nodes.map(d => d.y)), y1 = Math.max(...nodes.map(d => d.y));
    const mx = 20 + Math.max(...nodes.map(d => d.lw / 2)), myT = 46, myB = 34;
    const sx = (W - 2 * mx) / Math.max(1, x1 - x0), sy = (Hh - myT - myB) / Math.max(1, y1 - y0);
    for (const d of nodes) { d.x = mx + (d.x - x0) * sx; d.y = myT + (d.y - y0) * sy; }
  }
  const svg = S('svg', { viewBox: `0 0 ${W} ${Hh}`, width: '100%', role: 'img', 'aria-label': L('רשת מקומות', 'Network of places'), class: 'netsvg' });
  svg.style.height = Hh + 'px'; svg.style.direction = 'ltr';
  let vb = [0, 0, W, Hh];
  const applyVB = () => svg.setAttribute('viewBox', vb.join(' '));
  const gL = S('g'), gN = S('g'); svg.append(gL, gN);
  const lineEls = LK.map(l => {
    const A = nodes[l.i], B = nodes[l.j];
    const ln = S('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: '#5f7a89', 'stroke-opacity': .18 + .45 * l.w / wmax, 'stroke-width': .7 + 6 * l.w / wmax, class: 'netl' });
    ln.addEventListener('click', e => { e.stopPropagation(); openPair(A, B); });
    H.tip(ln, () => `<b>${esc(A.label)} + ${esc(B.label)}</b><br>${nf(l.w)} ${L('כתבות משותפות', 'shared articles')}`);
    gL.append(ln); return { l, ln };
  });
  const nodeEls = nodes.map(d => {
    const g = S('g', { class: 'netn', tabindex: 0 });
    g.append(S('circle', { cx: d.x, cy: d.y, r: d.r, fill: d.color, 'fill-opacity': .9, stroke: d.ring ? '#d35400' : '#fff', 'stroke-width': d.ring ? 3 : 1.5 }));
    g.append(S('text', { x: d.x, y: d.y - d.r - 4, 'text-anchor': 'middle', style: `font-size:${d.fs.toFixed(1)}px;font-weight:${d.count / cmax > .25 ? 700 : 500};fill:#1d2d38;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round` }, d.label));
    g.addEventListener('mouseenter', () => { if (!NET.focus) hilite(d.key); });
    g.addEventListener('mouseleave', () => { if (!NET.focus) hilite(null); });
    g.addEventListener('click', e => { e.stopPropagation(); focus(NET.focus === d.key ? null : d.key); });
    g.addEventListener('keydown', e => { if (e.key === 'Enter') focus(NET.focus === d.key ? null : d.key); });
    H.tip(g, () => `<b>${esc(d.label)}</b><br>${nf(d.count)} ${L('כתבות', 'articles')} · ${nf(LK.filter(l => l.a === d.key || l.b === d.key).length)} ${L('קשרים', 'links')}`);
    gN.append(g); return { d, g };
  });
  const nbrs = k => new Set(LK.filter(l => l.a === k || l.b === k).flatMap(l => [l.a, l.b]));
  function hilite(k) {
    const nb = k ? nbrs(k) : null;
    for (const { d, g } of nodeEls) g.style.opacity = !nb || nb.has(d.key) ? 1 : .15;
    for (const { l, ln } of lineEls) { const on = !k || l.a === k || l.b === k; ln.style.opacity = on ? 1 : .06; ln.setAttribute('stroke', k && on ? '#d35400' : '#5f7a89'); }
  }
  const openPair = (A, B) => H.openList({ title: `${A.label} + ${B.label}`, arts: H.entity('pl', A.key).arts.filter(a => a.k_pl.includes(B.key)), filter: { ents: [{ type: 'pl', key: A.key }, { type: 'pl', key: B.key }] } });
  function focus(k) {
    NET.focus = k; hilite(k); panel.innerHTML = '';
    if (!k) { panel.append(h('p', { class: 'small muted' }, L('רחפו מעל מקום כדי להדגיש את שכניו, ולחצו כדי לנעול אותו ולראות את רשימת הקשרים שלו. גלגלת העכבר מגדילה, וגרירה מזיזה.', 'Hover over a place to highlight its neighbours; click to lock it and see its list of links. The mouse wheel zooms, dragging pans.')),
      h('div', { class: 'xph' }, L('הקשרים החזקים ביותר', 'Strongest links')),
      h('ol', { class: 'xplist' }, [...LK].sort((a, b) => b.w - a.w).slice(0, 12).map(l => h('li', { class: 'xpli', tabindex: 0, onclick: () => openPair(nodes[l.i], nodes[l.j]) }, h('span', {}, `${nodes[l.i].label} – ${nodes[l.j].label}`), h('b', {}, nf(l.w)))))); return; }
    const d = nodes[idx.get(k)], e = H.entity('pl', k);
    const part = LK.filter(l => l.a === k || l.b === k).map(l => ({ o: nodes[l.a === k ? l.j : l.i], w: l.w })).sort((a, b) => b.w - a.w);
    panel.append(h('h4', {}, d.label), h('div', { class: 'small muted' }, L(`${nf(d.count)} כתבות · ${part.length} קשרים`, `${nf(d.count)} articles · ${part.length} links`)),
      h('div', { class: 'chips', style: { margin: '8px 0' } },
        h('button', { class: 'btn sm pri', onclick: () => H.openList({ title: d.label, arts: e.arts, filter: { ents: [{ type: 'pl', key: k }] } }) }, L('כל הכתבות', 'All articles')),
        h('button', { class: 'btn sm', onclick: () => focus(null) }, L('ביטול הבחירה', 'Clear selection'))),
      h('div', { class: 'xph' }, L('נזכר יחד עם (לחיצה פותחת את הכתבות המשותפות):', 'Mentioned together with (click to open the shared articles):')),
      h('ol', { class: 'xplist' }, part.map(p => h('li', { class: 'xpli', tabindex: 0, onclick: () => openPair(d, p.o), onkeydown: ev => { if (ev.key === 'Enter') openPair(d, p.o); } }, h('span', {}, h('i', { class: 'dot', style: { background: p.o.color } }), ' ', p.o.label), h('b', {}, nf(p.w))))));
  }
  svg.addEventListener('click', () => { if (NET.focus) focus(null); });
  // תקריב והזזה
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), mx = vb[0] + (e.clientX - r.left) / r.width * vb[2], my = vb[1] + (e.clientY - r.top) / r.height * vb[3];
    const k = e.deltaY > 0 ? 1.15 : 1 / 1.15, nw = Math.min(W * 1.5, Math.max(W / 6, vb[2] * k)), nh = nw * Hh / W;
    vb = [mx - (mx - vb[0]) * nw / vb[2], my - (my - vb[1]) * nh / vb[3], nw, nh]; applyVB();
  }, { passive: false });
  let drag = null;
  svg.addEventListener('pointerdown', e => { if (e.target.closest('.netn, .netl')) return; drag = { x: e.clientX, y: e.clientY, vb: [...vb], moved: false }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { if (!drag) return; const r = svg.getBoundingClientRect(); const dx = (e.clientX - drag.x) / r.width * vb[2], dy = (e.clientY - drag.y) / r.height * vb[3]; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true; vb = [drag.vb[0] - dx, drag.vb[1] - dy, vb[2], vb[3]]; applyVB(); });
  svg.addEventListener('pointerup', () => { drag = null; });
  chart.append(svg);
  focus(NET.focus && idx.has(NET.focus) ? NET.focus : null);
  return { w, links };
};
