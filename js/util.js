'use strict';
/* ====== כלי עזר, נרמול, אינדקסים וסינון ====== */
const H = { A: [], byId: new Map(), ents: {}, idx: {}, meta: null, ocr: null, ocrN: null, cfg: {}, base: '', dsId: null, manifest: null };
/* ====== שפת הממשק: ?lang=en|he בכתובת, אחרת localStorage 'jpress-lang', ברירת מחדל עברית ====== */
H.lang = (() => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'he') return q;
  try { return localStorage.getItem('jpress-lang') === 'en' ? 'en' : 'he'; } catch (e) { return 'he'; }
})();
const L = (he, en) => H.lang === 'en' ? en : he;
document.documentElement.lang = H.lang; document.documentElement.dir = L('rtl', 'ltr');
/* תכנים שנשארים בעברית (סיכומים, הערות) מסומנים כך בממשק האנגלי */
H.heAttrs = H.lang === 'en' ? { dir: 'rtl', lang: 'he' } : {};
/* מעבר שפה: שומר את הבחירה וטוען מחדש עם ?lang=, שאר הפרמטרים וה-#hash */
H.setLang = function (lang) {
  try { localStorage.setItem('jpress-lang', lang); } catch (e) { }
  const u = new URL(location.href); u.searchParams.set('lang', lang); location.href = u.href;
};
/* ערך בשדה _en של קובץ ההגדרות (באנגלית), ואם אין: העברית */
H.cfgT = (o, k) => o ? (H.lang === 'en' && o[k + '_en'] != null ? o[k + '_en'] : o[k]) : undefined;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ltr = s => `<bdi dir="ltr">${s}</bdi>`;
const nf = n => Number(n).toLocaleString(L('he-IL', 'en-US'));
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;

/* ====== הגדרות (אפשר לערוך) ====== */
H.PAPERS = {};   // נטען מ-datasets/<id>/config.json
H.TYPES = { top: L('נושאים', 'Topics'), ev: L('אירועים', 'Events'), ppl: L('אנשים', 'People'), pl: L('מקומות', 'Places'), org: L('ארגונים', 'Organizations'), grp: L('קבוצות אוכלוסייה', 'Population groups') };
H.TYPE1 = { top: L('נושא', 'Topic'), ev: L('אירוע', 'Event'), ppl: L('אדם', 'Person'), pl: L('מקום', 'Place'), org: L('ארגון', 'Organization'), grp: L('קבוצה', 'Group') };
/* שמות הקשרים באונטולוגיה: [יוצא, נכנס] */
H.PRED = {
  located_in: [L('נמצא ב', 'Located in'), L('מקומות בתוכו', 'Places within it')], broader: [L('תת־נושא / תת־קבוצה של', 'Subtopic / subgroup of'), L('תתי־נושאים ותתי־קבוצות', 'Subtopics and subgroups')], part_of: [L('חלק מ', 'Part of'), L('חלקים', 'Parts')],
  country: [L('מדינה', 'Country'), L('קשורים למדינה', 'Linked to this country')], related: [L('קשור ל', 'Related to'), L('קשורים אליו', 'Related to it')], location: [L('מקום האירוע', 'Location of the event'), L('אירועים במקום', 'Events at this place')],
  participant: [L('משתתפים', 'Participants'), L('השתתף ב', 'Took part in')], member_of: [L('חבר ב', 'Member of'), L('חברים', 'Members')]
};
H.CEN = ['נושא הכתבה', 'ידיעה אחת מתוך כמה', 'אזכור אגבי', 'לא מוזכר'];
H.REL = ['גבוהה', 'בינונית', 'נמוכה'];
/* תרגום ערכים קטגוריאליים מהגיליון (סוגה, מרכזיות, רלוונטיות) לתצוגה באנגלית; ערך לא מוכר מוצג כמות שהוא */
H.VAL = {
  'חדשות': 'News', 'דעה': 'Opinion', 'התכתבות': 'Correspondence', 'ספרותי': 'Literary', 'ספרות מסע': 'Travel writing', 'אחר': 'Other',
  'נושא הכתבה': 'Main subject', 'ידיעה אחת מתוך כמה': 'One item among several', 'אזכור אגבי': 'Passing mention', 'לא מוזכר': 'Not mentioned',
  'גבוהה': 'High', 'בינונית': 'Medium', 'נמוכה': 'Low'
};
H.tv = v => H.lang === 'en' && v != null ? (H.VAL[v] || v) : v;
H.EVENTS = [];   // אירועי רקע (ידע היסטורי כללי): נטענים מקובץ ההגדרות של המסד
H.pcol = p => (H.PAPERS[p] || {}).color || '#888';
H.pname = p => { const x = H.PAPERS[p] || {}; return (H.lang === 'en' ? x.en || x.he : x.he) || p; };
/* שם תצוגה של ישות: באנגלית השדה en (ואם אין: העברית) */
H.ename = e => e ? (H.lang === 'en' ? e.en || e.h : e.h) : '';
/* האם המחרוזת כתובה בעברית / יידיש */
H.isHeb = s => /[֐-׿]/.test(String(s || ''));
/* תיאור ישות: באנגלית, כשהתיאור (ds) בעברית, התיאור הקצר באנגלית (k) */
H.edesc = e => !e ? '' : H.lang === 'en' && H.isHeb(e.ds) && e.k ? e.k : (e.ds || (H.lang === 'en' ? e.k || '' : ''));

/* ====== נרמול טקסט (עברית + יידיש) ====== */
const FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const YM = { '\u05f0': 'וו', '\u05f1': 'וי', '\u05f2': 'יי' };
const DROP = /[\u05f3\u05f4"'`’‘“”׳״⟦⟧\u200e\u200f]/;
const MARKS = /[\u0300-\u036f\u05b0-\u05c7]/;
function nc(ch) {
  const c = ch.charCodeAt(0);
  if (c >= 0x5d0 && c <= 0x5ea) return FIN[ch] || ch;
  if (c >= 97 && c <= 122 || c >= 48 && c <= 57) return ch;
  if (c === 32 || c === 10 || c === 13 || c === 9) return ' ';
  if (c >= 65 && c <= 90) return ch.toLowerCase();
  let o = '';
  for (const x of ch.normalize('NFKD')) {
    if (MARKS.test(x) || DROP.test(x)) continue;
    if (YM[x] !== undefined) { o += YM[x]; continue; }
    if (FIN[x]) { o += FIN[x]; continue; }
    if (/[\p{L}\p{N}]/u.test(x)) o += x.toLowerCase(); else o += ' ';
  }
  return o;
}
function normMap(s) {
  let n = '', map = [];
  for (let i = 0; i < s.length; i++) { const x = nc(s[i]); for (let j = 0; j < x.length; j++) { n += x[j]; map.push(i); } }
  return { n, map };
}
const norm = s => normMap(String(s ?? '')).n.replace(/\s+/g, ' ').trim();
const toks = q => norm(q).split(' ').filter(Boolean);

/* הדגשת חיפוש בטקסט מקורי */
function highlight(text, tokens) {
  text = String(text ?? '');
  if (!tokens || !tokens.length) return esc(text);
  const { n, map } = normMap(text);
  const ranges = [];
  for (const t of tokens) {
    let i = 0;
    while ((i = n.indexOf(t, i)) !== -1) { ranges.push([map[i], map[i + t.length - 1] + 1]); i += t.length; }
  }
  if (!ranges.length) return esc(text);
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const r of ranges) { const l = merged[merged.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else merged.push([...r]); }
  let out = '', p = 0;
  for (const [a, b] of merged) { out += esc(text.slice(p, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; p = b; }
  return out + esc(text.slice(p));
}

/* ====== תאריכים ====== */
const MONTHS = L(['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'],
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
function fmtDate(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return L(`${d} ב${MONTHS[m - 1]} ${y}`, `${d} ${MONTHS[m - 1]} ${y}`); }
function fmtMonth(k) { const [y, m] = k.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; }
const dayNum = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };

/* דליי זמן */
function bucketKey(iso, gran) {
  const y = iso.slice(0, 4), m = +iso.slice(5, 7);
  if (gran === 'year') return y;
  if (gran === 'quarter') return y + '-Q' + Math.ceil(m / 3);
  return iso.slice(0, 7);
}
function bucketLabel(k) {
  if (/^\d{4}$/.test(k)) return k;
  if (/Q/.test(k)) { const [y, q] = k.split('-Q'); return L(`רבעון ${q} ${y}`, `Q${q} ${y}`); }
  return fmtMonth(k);
}
function allBuckets(gran) {
  const y0 = +H.minD.slice(0, 4), y1 = +H.maxD.slice(0, 4), out = [];
  for (let y = y0; y <= y1; y++) {
    if (gran === 'year') out.push(String(y));
    else if (gran === 'quarter') for (let q = 1; q <= 4; q++) out.push(`${y}-Q${q}`);
    else for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  // חיתוך שוליים ריקים
  const used = new Set(H.A.map(a => bucketKey(a.d, gran)));
  let s = 0, e = out.length - 1;
  while (s < e && !used.has(out[s])) s++;
  while (e > s && !used.has(out[e])) e--;
  return out.slice(s, e + 1);
}
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); };
function bucketRange(k) { // [from,to] כמחרוזות ISO
  if (/^\d{4}$/.test(k)) return [k + '-01-01', k + '-12-31'];
  if (/Q/.test(k)) { const [y, q] = k.split('-Q'); const m0 = (q - 1) * 3 + 1; return [`${y}-${String(m0).padStart(2, '0')}-01`, monthEnd(`${y}-${String(m0 + 2).padStart(2, '0')}`)]; }
  return [k + '-01', monthEnd(k)];
}

/* ====== טעינה ואינדקס ====== */
/* ====== מסדי נתונים ======
   datasets.json מפרט את המסדים. לכל מסד תיקייה datasets/<id>/ עם config.json, data.json, ocr.json ו-imgmap.json.
   בחירת מסד: ?d=<id> בכתובת (ברירת מחדל: default ב-datasets.json). */
H.load = async function () {
  const mr = await fetch('datasets.json', { cache: 'no-cache' });
  if (!mr.ok) throw new Error('datasets.json: ' + mr.status);
  const man = H.manifest = await mr.json();
  const want = new URLSearchParams(location.search).get('d');
  H.dsId = (man.datasets.find(d => d.id === want) || man.datasets.find(d => d.id === man.default) || man.datasets[0]).id;
  H.base = 'datasets/' + H.dsId + '/';
  const [cr, dr] = await Promise.all([fetch(H.base + 'config.json', { cache: 'no-cache' }), fetch(H.base + 'data.json', { cache: 'no-cache' })]);
  if (!dr.ok) throw new Error(H.base + 'data.json: ' + dr.status);
  H.cfg = cr.ok ? await cr.json() : {};
  H.PAPERS = H.cfg.papers || {};
  H.EVENTS = (H.cfg.events || []).map(([d, he, en]) => [d, L(he, en || he)]); // [תאריך, עברית, אנגלית]
  return H.init(await dr.json());
};
H.init = function (D) {
  H.meta = D.meta; H.ents = D.ents; H.A = D.arts; H.rels = D.rels || [];
  for (const t of Object.keys(H.TYPES)) H.ents[t] = H.ents[t] || {};
  H.typeOf = id => { const t = String(id).replace(/^\?/, '').split(':')[0]; return H.TYPES[t] ? t : null; };
  H.info = id => { const t = H.typeOf(id); return t ? H.ents[t][id] : null; };
  H.label = id => { const e = H.info(id); return e ? H.ename(e) : id; };
  // היררכיה: אבות (נושא-אב, מקום מכיל, קבוצה רחבה) ותתי-ישויות
  const ancMemo = new Map();
  H.anc = id => {
    if (ancMemo.has(id)) return ancMemo.get(id);
    const out = [], st = [...((H.info(id) || {}).up || [])];
    while (st.length) { const x = st.pop(); if (x === id || out.includes(x)) continue; out.push(x); st.push(...((H.info(x) || {}).up || [])); }
    ancMemo.set(id, out); return out;
  };
  H.kids = new Map();
  for (const t of Object.keys(H.TYPES)) for (const [id, e] of Object.entries(H.ents[t])) for (const u of e.up || []) { if (!H.kids.has(u)) H.kids.set(u, []); H.kids.get(u).push(id); }
  H.relOut = new Map(); H.relIn = new Map();
  for (const [s, p, o, w] of H.rels) {
    if (!H.relOut.has(s)) H.relOut.set(s, []); H.relOut.get(s).push([p, o, w]);
    if (!H.relIn.has(o)) H.relIn.set(o, []); H.relIn.get(o).push([p, s, w]);
  }
  // שם נושא-על: באנגלית שם ה-en של ישות הנושא העליונה
  H.themeName = Object.fromEntries(D.meta.themes.map(t => [t.k, H.lang === 'en' ? ((H.ents.top[t.k] || {}).en || (t.k === 'other' ? 'Other / unclassified' : t.h)) : t.h]));
  H.themeKeys = D.meta.themes.map(t => t.k);
  H.minD = H.A[0].d; H.maxD = H.A[H.A.length - 1].d;
  const nk = H.nk = h => { // זהה ל-norm_key בפייתון
    h = h.replace(/[\u05f3\u05f4"'`’‘“”]/g, '').replace(/[־-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (h.length > 3 && h[0] === 'ה') h = h.slice(1);
    return h;
  };
  const entText = id => { const e = H.info(id) || { h: id, y: [] }; return [e.h, ...(e.y || []), ...(e.a || []), e.en || ''].join(' '); };
  for (const a of H.A) {
    H.byId.set(a.id, a);
    for (const t of Object.keys(H.TYPES)) {
      a['k_' + t] = a[t] || [];                                   // מזהי ישויות
      a[t] = a['k_' + t].map(id => { const e = H.ents[t][id] || { h: id, y: [] }; return [H.ename(e), (e.y || [])[0] || '']; }); // לתצוגה
    }
    a.tr = a.tr || []; a.cn = a.cn || [];
    const own = Object.keys(H.TYPES).flatMap(t => a['k_' + t]);
    a._anc = new Set(own); for (const id of own) for (const x of H.anc(id)) a._anc.add(x);
    for (const x of a.cn) a._anc.add(x);
    a._sum = norm(a.s + ' ' + a.c);
    for (const t of Object.keys(H.TYPES)) a['_' + t] = norm(a['k_' + t].map(entText).join(' ; ') + (t === 'top' ? ' ; ' + a.tr.join(' ; ') : ''));
    a._top = a._top + ' ' + a._ev;
    a._all = [a._sum, a._top, a._ppl, a._pl, a._org, a._grp].join(' | ');
    a._ts = dayNum(a.d);
  }
  // אינדקס ישויות: arts = כולל תתי-ישויות (מרוקו כוללת את פאס; נושא כולל את תתי-הנושאים והאירועים שלו)
  for (const t of Object.keys(H.TYPES)) {
    const m = new Map();
    const get = (k, a) => {
      let e = m.get(k);
      if (!e) { const info = H.ents[t][k] || { h: k, y: [] }; e = { key: k, type: t, h: H.ename(info), y: info.y || [], info, arts: [], direct: 0, papers: {}, first: a.d, last: a.d, byYear: {}, _n: norm(entText(k)) }; m.set(k, e); }
      return e;
    };
    for (const a of H.A) {
      for (const k of a['k_' + t]) get(k, a).direct++;
      for (const k of a._anc) {
        if (H.typeOf(k) !== t) continue;
        const e = get(k, a);
        e.arts.push(a); e.papers[a.p] = (e.papers[a.p] || 0) + 1; e.last = a.d;
        const y = a.d.slice(0, 4); e.byYear[y] = (e.byYear[y] || 0) + 1;
      }
    }
    H.idx[t] = m;
    for (const e of m.values()) { e.count = e.arts.length; if (e.arts.length) e.first = e.arts[0].d; }
  }
  H.countries = [...new Set(H.A.flatMap(a => a.cn))].map(k => ({ k, h: H.label(k), n: H.A.filter(a => a.cn.includes(k)).length })).sort((a, b) => b.n - a.n);
  H.years = []; for (let y = +H.minD.slice(0, 4); y <= +H.maxD.slice(0, 4); y++) H.years.push(String(y));
  H.paperKeys = Object.keys(H.PAPERS).filter(p => H.A.some(a => a.p === p));
  { // עיתון שמופיע בנתונים אך לא הוגדר ב-config.json: מוצג בקוד שלו ובצבע אוטומטי
    const AUTO = ['#8e44ad', '#16a085', '#c0392b', '#7f8c8d', '#d4a017', '#2c3e50'];
    for (const p of [...new Set(H.A.map(a => a.p))]) if (!H.PAPERS[p]) { H.PAPERS[p] = { he: p, en: p, color: AUTO[Object.keys(H.PAPERS).length % AUTO.length] }; H.paperKeys.push(p); }
  }
  H.paperRange = {}; for (const p of H.paperKeys) { const l = H.A.filter(a => a.p === p); H.paperRange[p] = [l[0].d, l[l.length - 1].d]; }
  return H;
};
H.entity = (t, k) => H.idx[t].get(k);

/* OCR נטען לפי דרישה */
H.loadOCR = async function (onprog) {
  if (H.ocr) return H.ocr;
  if (!H._ocrP) H._ocrP = fetch(H.base + 'ocr.json').then(r => { if (!r.ok) throw new Error('ocr.json'); return r.json(); }).then(j => { H.ocr = j; return j; });
  return H._ocrP;
};
H.ensureOcrNorm = async function (onprog) {
  await H.loadOCR();
  if (H.ocrN) return;
  H.ocrN = {};
  let i = 0;
  while (i < H.A.length) {
    const end = Math.min(i + 20, H.A.length);
    for (; i < end; i++) H.ocrN[H.A[i].id] = norm(H.ocr[H.A[i].id] || '');
    if (onprog) onprog(i / H.A.length);
    await new Promise(r => setTimeout(r, 0));
  }
};

/* ====== סינון ====== */
H.newF = () => ({ q: '', scope: 'all', mode: 'all', papers: new Set(H.paperKeys), from: '', to: '', genre: new Set(), cen: new Set(), rel: new Set(), pt: '', th: '', cn: '', ents: [], jw: 0, deep: 1 });
/* האם הכתבה מתויגת בישות (ובמצב "deep" גם באחת מתתי-הישויות שלה) */
H.has = (a, e, deep = true) => deep ? a._anc.has(e.key) : a['k_' + e.type].includes(e.key);
H.qMatch = function (a, F) {
  const t = toks(F.q);
  if (!t.length) return true;
  let hay;
  switch (F.scope) {
    case 'sum': hay = a._sum; break;
    case 'ocr': hay = (H.ocrN && H.ocrN[a.id]) || ''; break;
    case 'all': hay = a._all; break;
    default: hay = a['_' + F.scope] || '';
  }
  if (F.mode === 'phrase') return hay.includes(t.join(' '));
  if (F.mode === 'any') return t.some(x => hay.includes(x));
  return t.every(x => hay.includes(x));
};
H.filter = function (F, skip) {
  return H.A.filter(a => {
    if (skip !== 'paper' && !F.papers.has(a.p)) return false;
    if (F.from && a.d < F.from) return false;
    if (F.to && a.d > F.to) return false;
    if (skip !== 'genre' && F.genre.size && !F.genre.has(a.g)) return false;
    if (skip !== 'cen' && F.cen.size && !F.cen.has(a.m)) return false;
    if (skip !== 'rel' && F.rel.size && !F.rel.has(a.r)) return false;
    if (F.pt && a.pt !== F.pt) return false;
    if (skip !== 'th' && F.th && !a.th.includes(F.th)) return false;
    if (skip !== 'cn' && F.cn && !a.cn.includes(F.cn)) return false;
    if (F.jw && !a.jw) return false;
    for (const e of F.ents) if (!H.has(a, e, F.deep !== 0)) return false;
    return H.qMatch(a, F);
  });
};
H.sorters = {
  dateAsc: (a, b) => a.d.localeCompare(b.d) || a.n - b.n,
  dateDesc: (a, b) => b.d.localeCompare(a.d) || a.n - b.n,
  relDesc: (a, b) => H.REL.indexOf(a.r) - H.REL.indexOf(b.r) || H.CEN.indexOf(a.m) - H.CEN.indexOf(b.m) || a.d.localeCompare(b.d)
};

/* ====== ייצוא CSV ====== */
H.toCSV = function (head, rows) {
  const q = v => { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '\ufeff' + [head, ...rows].map(r => r.map(q).join(',')).join('\r\n');
};
H.download = function (name, text, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
H.artsCSV = function (list, name = 'articles') {
  const names = x => x.map(([h]) => h).join(' ; ');
  const head = L(['מזהה', 'עיתון', 'תאריך', 'קישור לספרייה הלאומית', 'סוגה', 'מרכזיות המונח', 'רלוונטיות', 'נושא-על ראשי', 'סיכום', 'מה נאמר על המונח', 'נושאים', 'אירועים', 'אנשים', 'מקומות', 'ארגונים', 'קבוצות אוכלוסייה', 'מדינות', 'נושאים (ניסוח מקורי)', 'מזהי ישויות'],
    ['ID', 'Newspaper', 'Date', 'National Library link', 'Genre', 'Centrality of the term', 'Relevance', 'Main theme', 'Summary', 'What is said about the term', 'Topics', 'Events', 'People', 'Places', 'Organizations', 'Population groups', 'Countries', 'Topics (original wording)', 'Entity IDs']);
  const rows = list.map(a => [a.id, H.pname(a.p), a.d, a.u, H.tv(a.g), H.tv(a.m), H.tv(a.r), H.themeName[a.pt], a.s, a.c, names(a.top), names(a.ev), names(a.ppl), names(a.pl), names(a.org), names(a.grp), a.cn.map(H.label).join(' ; '), a.tr.join(' ; '), Object.keys(H.TYPES).flatMap(t => a['k_' + t]).join(' ; ')]);
  H.download(name + '.csv', H.toCSV(head, rows));
};

/* ====== טיפ ====== */
H.tip = function (node, fn) {
  const t = $('#tip');
  node.addEventListener('mouseenter', e => { t.innerHTML = fn(); t.style.display = 'block'; });
  node.addEventListener('mousemove', e => { t.style.left = Math.min(e.clientX + 14, innerWidth - 290) + 'px'; t.style.top = (e.clientY + 16) + 'px'; });
  node.addEventListener('mouseleave', () => { t.style.display = 'none'; });
};

/* ====== בניית DOM קצרה ====== */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? e.style.setProperty(sk, sv) : (e.style[sk] = sv); }
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
function S(tag, attrs, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
