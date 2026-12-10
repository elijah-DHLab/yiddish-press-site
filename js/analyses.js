'use strict';
/* ====== תמונה היסטורית רחבה: 15 שאלות על הדאטה ====== */
const TH_PAL = ['#c0562c', '#7b4ea3', '#2a7f62', '#a83a4f', '#5b6770', '#2f6db5', '#d29a1f', '#16899e', '#6aa84f', '#8e6c4a', '#b3a037', '#c2679a', '#3d4f8f', '#e07b39', '#4f8a8b', '#9c6644', '#7d8f3a', '#b5838d', '#355070', '#6d597a'];
const thCol = k => k === 'other' ? '#aaaaaa' : TH_PAL[Math.max(0, H.themeKeys.indexOf(k)) % TH_PAL.length];
const CEN_COL = ['#183445', '#3b7ea1', '#9fc3d6', '#c9c9c9'];
const GEN_COL = ['#25485c', '#c0562c', '#6aa84f', '#7b4ea3', '#d29a1f', '#aaaaaa'];
/* מקומות לפי ה-config של המסד; אם לא הוגדרו (או אינם קיימים בנתונים), המקומות המוזכרים ביותר */
const cfgPlaces = (list, n) => {
  const ok = (list || []).map(x => typeof x === 'string' ? { id: x } : x).filter(x => H.entity('pl', x.id));
  if (ok.length) return ok;
  return [...H.idx.pl.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, n).map(([id]) => ({ id }));
};
const PLACE_PAL = ['#d35400', '#6c3483', '#117a65', '#2f6db5', '#a83a4f', '#b3a037', '#16899e', '#8e6c4a'];
const searchPlaces = () => (H.cfg.collection_places || []).filter(k => H.entity('pl', k));
const featured = () => cfgPlaces(H.cfg.featured_places, 3).map((x, i) => ({ id: x.id, color: x.color || PLACE_PAL[i % PLACE_PAL.length] }));
const peakPlaces = () => cfgPlaces(H.cfg.peak_places || H.cfg.featured_places, 8).map(x => x.id);
const T = x => typeof x === 'function' ? x() : x;
const pSeries = () => H.paperKeys.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p) }));
const ofP = p => H.A.filter(a => a.p === p);
const yearOf = a => a.d.slice(0, 4);
const entArts = (t, k) => (H.entity(t, k) || { arts: [] }).arts;
const rangeFilter = k => { const [f, t] = bucketRange(k); return { from: f, to: t }; };

const AN = [];
const reg = (title, how, draw, o = {}) => AN.push({ title, how, draw, wide: !!o.wide });

/* 1 */
reg(L('כמה נכתב, ומתי?', 'How much was written, and when?'), L('מספר הכתבות בדגימה לפי חודש ולפי עיתון. הקווים הכתומים הם אירועי רקע. לחיצה על עמודה פותחת את הכתבות.', 'Number of articles in the sample by month and newspaper. The orange lines are background events. Click a bar to open the articles.'), host => {
  const buckets = allBuckets('month'), idx = new Map(buckets.map((k, i) => [k, i])), series = pSeries();
  const cell = buckets.map(() => ({}));
  for (const a of H.A) { const i = idx.get(a.d.slice(0, 7)); (cell[i][a.p] = cell[i][a.p] || []).push(a); }
  H.timeBars(host, { buckets, series, gran: 'month', events: true, height: 200, cell: (bi, si) => cell[bi][series[si].key] || [], aria: L('כתבות לפי חודש', 'Articles by month'),
    onClick: (arts, k, s) => H.openList({ title: `${s.label} · ${bucketLabel(k)}`, arts, filter: { papers: [s.key], ...rangeFilter(k) } }) });
  const tot = buckets.map((k, i) => [k, Object.values(cell[i]).reduce((s, l) => s + l.length, 0)]).sort((a, b) => b[1] - a[1]);
  const y = {}; for (const a of H.A) y[yearOf(a)] = (y[yearOf(a)] || 0) + 1; const ty = Object.entries(y).sort((a, b) => b[1] - a[1])[0];
  return { read: L(`החודש העמוס ביותר: ${bucketLabel(tot[0][0])} (${nf(tot[0][1])} כתבות). השנה העמוסה ביותר: ${ty[0]} עם ${nf(ty[1])} כתבות, ${pct(ty[1], H.A.length)}% מהדגימה. הנפח מושפע ממונחי האיסוף.`,
    `Busiest month: ${bucketLabel(tot[0][0])} (${nf(tot[0][1])} articles). Busiest year: ${ty[0]} with ${nf(ty[1])} articles, ${pct(ty[1], H.A.length)}% of the sample. Volume is affected by the collection terms.`),
    table: { head: [L('חודש', 'Month'), ...series.map(s => s.label)], rows: buckets.map((k, i) => [k, ...series.map(s => (cell[i][s.key] || []).length)]) } };
}, { wide: true });

/* 2 */
reg(() => featured().map(f => H.label(f.id)).join(', ') + L(': מתי כל מקום עלה?', ': when did each place come up?'), () => L(`כמה כתבות בכל רבעון מזכירות כל אחד מ${featured().length === 1 ? 'המקום' : featured().length === 2 ? 'שני המקומות' : 'שלושת המקומות'} (לפי שדה "מקומות"), בכל העיתונים יחד. לחיצה על נקודה פותחת את הכתבות.`,
  `How many articles per quarter mention ${featured().length === 1 ? 'the place' : featured().length === 2 ? 'each of the two places' : 'each of the three places'} (by the "places" field), across all newspapers. Click a point to open the articles.`), host => {
  const fp = featured(), keys = fp.map(f => f.id), col = Object.fromEntries(fp.map(f => [f.id, f.color]));
  const buckets = allBuckets('quarter'), idx = new Map(buckets.map((k, i) => [k, i]));
  const cell = keys.map(() => buckets.map(() => []));
  keys.forEach((k, ki) => { for (const a of entArts('pl', k)) { const i = idx.get(bucketKey(a.d, 'quarter')); if (i != null) cell[ki][i].push(a); } });
  const series = keys.map((k, ki) => ({ key: k, label: H.label(k), color: col[k], vals: cell[ki].map(l => l.length) }));
  const lg = h('div', { class: 'legend' }, series.map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label)));
  const ch = h('div'); host.append(lg, ch);
  H.lineChart(ch, { buckets, gran: 'quarter', height: 210, series, events: true, aria: L('מקומות לאורך זמן', 'Places over time'), onClick: (s, i) => H.openList({ title: `${s.label} · ${bucketLabel(buckets[i])}`, arts: cell[keys.indexOf(s.key)][i], filter: { ents: [{ type: 'pl', key: s.key }], ...rangeFilter(buckets[i]) } }) });
  const pk = series.map(s => { const m = Math.max(...s.vals); return L(`${s.label}: שיא ב${bucketLabel(buckets[s.vals.indexOf(m)])} (${m})`, `${s.label}: peak in ${bucketLabel(buckets[s.vals.indexOf(m)])} (${m})`); });
  return { read: pk.join(' · '), table: { head: [L('רבעון', 'Quarter'), ...keys.map(H.label)], rows: buckets.map((k, i) => [k, ...keys.map((_, ki) => cell[ki][i].length)]) } };
});

/* 3 */
reg(L('האם המקום במרכז הכתבה, או רק אגב?', 'Is the place at the centre of the article, or only in passing?'), L('שדה "מרכזיות המונח": האם מונח החיפוש הוא נושא הכתבה, ידיעה אחת מתוך כמה, או אזכור אגבי. 100% לכל עיתון ולכל שנה.', 'The "centrality of the term" field: is the search term the main subject of the article, one item among several, or a passing mention? 100% per newspaper and per year.'), host => {
  const cats = H.CEN.map((c, i) => ({ label: H.tv(c), v: c, color: CEN_COL[i], test: a => a.m === c }));
  const rows = [...H.paperKeys.map(p => ({ label: H.pname(p), arts: ofP(p), filter: { papers: [p] } })), ...H.years.map(y => ({ label: y, arts: H.A.filter(a => yearOf(a) === y), filter: { from: y + '-01-01', to: y + '-12-31' } }))].filter(r => r.arts.length);
  H.stack100(host, rows, cats, { onSeg: (r, c, arts) => H.openList({ title: `${r.label} · ${c.label}`, arts, filter: { ...r.filter, cen: [c.v] } }) });
  const c = k => H.A.filter(a => a.m === k).length;
  return { read: L(`${pct(c(H.CEN[0]) + c(H.CEN[1]), H.A.length)}% מהכתבות עוסקות במונח כנושא או כידיעה עצמאית; ${pct(c(H.CEN[2]), H.A.length)}% אזכורים אגביים; ${nf(c(H.CEN[3]))} כתבות שבהן המונח לא נמצא בפועל (התאמות OCR שגויות).`,
    `${pct(c(H.CEN[0]) + c(H.CEN[1]), H.A.length)}% of the articles deal with the term as their subject or as a separate item; ${pct(c(H.CEN[2]), H.A.length)}% are passing mentions; ${nf(c(H.CEN[3]))} articles in which the term does not actually appear (false OCR matches).`),
    table: { head: [L('שורה', 'Row'), L('סה״כ', 'Total'), ...H.CEN.map(H.tv)], rows: rows.map(r => [r.label, r.arts.length, ...H.CEN.map(k => r.arts.filter(a => a.m === k).length)]) } };
});

/* 4 */
reg(L('אילו סוגות עיתונאיות?', 'Which journalistic genres?'), L('חדשות, דעה, התכתבות, ספרותי ועוד, כאחוז מכתבות כל עיתון.', 'News, opinion, correspondence, literary and more, as a percentage of each newspaper\'s articles.'), host => {
  const gc = {}; for (const a of H.A) gc[a.g] = (gc[a.g] || 0) + 1;
  const gs = Object.keys(gc).filter(Boolean).sort((a, b) => gc[b] - gc[a]);
  const cats = gs.map((g, i) => ({ label: H.tv(g), v: g, color: GEN_COL[i % GEN_COL.length], test: a => a.g === g }));
  const rows = H.paperKeys.map(p => ({ label: H.pname(p), arts: ofP(p) }));
  H.stack100(host, rows, cats, { onSeg: (r, c, arts) => H.openList({ title: `${r.label} · ${c.label}`, arts, filter: { papers: [H.paperKeys[rows.indexOf(r)]], genre: [c.v] } }) });
  const top = H.paperKeys.map(p => { const l = ofP(p), o = gs.map(g => [g, l.filter(a => a.g === g).length]).sort((a, b) => b[1] - a[1]); return `${H.pname(p)}: ${H.tv(o[0][0])} ${pct(o[0][1], l.length)}%`; });
  return { read: top.join(' · '), table: { head: [L('עיתון', 'Newspaper'), ...gs.map(H.tv)], rows: rows.map(r => [r.label, ...gs.map(g => r.arts.filter(a => a.g === g).length)]) } };
});

/* 5 */
reg(L('על מה מדברים? נושאי-על לפי עיתון', 'What are they talking about? Main themes by newspaper'), L('הנושא הראשי של כל כתבה (ענף השורש של אוצר המילים שאליו שייכים רוב נושאיה) כאחוז מכתבות העיתון. הצבע כהה = חלק גדול יותר. לחיצה על תא פותחת את הכתבות.', 'The main theme of each article (the root branch of the vocabulary to which most of its topics belong) as a percentage of the newspaper\'s articles. Darker = larger share. Click a cell to open the articles.'), host => {
  const themes = H.themeKeys.filter(k => H.A.some(a => a.pt === k)).sort((a, b) => H.A.filter(x => x.pt === b).length - H.A.filter(x => x.pt === a).length);
  const rowL = themes.map(k => ({ label: H.themeName[k], k })), colL = H.paperKeys.map(p => ({ label: H.pname(p), p }));
  H.heat(host, rowL, colL, (r, c) => { const arts = H.A.filter(a => a.p === colL[c].p && a.pt === rowL[r].k); return { v: arts.length / (ofP(colL[c].p).length || 1), arts }; },
    { onClick: (r, c, arts) => H.openList({ title: `${c.label} · ${r.label}`, arts, filter: { papers: [c.p], pt: r.k } }) });
  const tops = colL.map(c => { const o = themes.map(k => [k, H.A.filter(a => a.p === c.p && a.pt === k).length]).sort((a, b) => b[1] - a[1])[0]; return `${c.label}: ${H.themeName[o[0]]} (${pct(o[1], ofP(c.p).length)}%)`; });
  return { read: L('הנושא הראשי הגדול בכל עיתון: ', 'Largest main theme in each newspaper: ') + tops.join(' · '), table: { head: [L('נושא-על', 'Main theme'), ...colL.map(c => c.label)], rows: rowL.map(r => [r.label, ...colL.map(c => H.A.filter(a => a.p === c.p && a.pt === r.k).length)]) } };
});

/* 6 */
let themeMode = 'pct';
reg(L('איך השתנו הנושאים לאורך השנים?', 'How did the themes change over the years?'), L('הרכב נושאי-העל הראשיים בכל שנה, באחוזים או במספרים.', 'The mix of main themes in each year, as percentages or counts.'), (host, again) => {
  const themes = H.themeKeys.filter(k => H.A.some(a => a.pt === k));
  const series = themes.map(k => ({ key: k, label: H.themeName[k], color: thCol(k) }));
  const buckets = H.years.filter(y => H.A.some(a => yearOf(a) === y));
  const bar = h('div', { class: 'seg', style: { maxWidth: '240px', marginBottom: '8px' } }, [['pct', L('באחוזים', 'Percent')], ['abs', L('במספרים', 'Counts')]].map(([k, l]) => h('button', { class: themeMode === k ? 'on' : '', onclick: () => { themeMode = k; again(); } }, l)));
  const ch = h('div'); host.append(bar, ch);
  H.timeBars(ch, { buckets, series, gran: 'year', yMode: themeMode, height: 230, aria: L('נושאים לפי שנה', 'Themes by year'), cell: (bi, si) => H.A.filter(a => yearOf(a) === buckets[bi] && a.pt === themes[si]),
    onClick: (arts, y, s) => H.openList({ title: `${y} · ${s.label}`, arts, filter: { from: y + '-01-01', to: y + '-12-31', pt: s.key } }) });
  host.append(h('div', { class: 'legend' }, series.map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label))));
  const wwk = H.themeKeys.find(k => /world-war/.test(k)), ww = H.A.filter(a => a.pt === wwk), first = ww.length ? ww[0].d : null;
  return { read: first ? L(`הכתבות הראשונות שנושאן הראשי הוא מלחמת העולם הראשונה: ${fmtDate(first)}. ${nf(ww.length)} כתבות בסך הכול.`, `First articles whose main theme is World War I: ${fmtDate(first)}. ${nf(ww.length)} articles in total.`) : '', table: { head: [L('שנה', 'Year'), ...series.map(s => s.label)], rows: buckets.map(y => [y, ...themes.map(k => H.A.filter(a => yearOf(a) === y && a.pt === k).length)]) } };
}, { wide: true });

/* 7 */
const STOP = new Set('של על את בין עם מול לפי אל כל אחר אחרים אחרת ועוד בעקבות בנוגע לגבי תחת מתוך אחד אחת שני שתי חדשות שונות שונים כללי כללית כלליות ידיעות ידיעה אחרות או גם לא זה זו הוא היא מן אך כי אם עד אצל ללא בשל ליד נגד העולם הראשונה שאלת יחסי מדיניות'.split(' ').map(norm));
reg(L('אילו מילים חוזרות בנושאי הכתבות?', 'Which words recur in the article topics?'), L('תדירות מילים בניסוח החופשי של שדה "נושאים" בגיליון (כמה כתבות מכילות את המילה), בפילוח לפי עיתון. לחיצה על מילה מחפשת אותה בנושאים; לחיצה על קטע פותחת את הכתבות.', 'Word frequency in the free wording of the sheet\'s "topics" field (written in Hebrew; how many articles contain the word), broken down by newspaper. Click a word to search for it in the topics; click a segment to open the articles.'), host => {
  const raw = new Map(); // מילה → {arts:Set, surf:Counter}
  const tokOf = s => s.split(/[\s,;:.\-־"״()?!]+/).map(w => w.replace(/^['׳]+|['׳]+$/g, '')).filter(Boolean);
  const vocab = new Map();
  for (const a of H.A) for (const t of a.tr) for (const w of tokOf(t)) { const k = norm(w); if (k.length < 3 || STOP.has(k)) continue; let e = vocab.get(k); if (!e) vocab.set(k, e = { arts: new Set(), surf: {} }); e.arts.add(a); e.surf[w] = (e.surf[w] || 0) + 1; }
  // איחוד תחיליות פשוטות (ה/ב/ל/ו) כשהצורה החשופה שכיחה
  for (const [k, e] of [...vocab]) { if (k.length > 4 && 'הבלו'.includes(k[0])) { const b = vocab.get(k.slice(1)); if (b && b.arts.size >= 3) { for (const a of e.arts) b.arts.add(a); vocab.delete(k); } } }
  const rows = [...vocab.entries()].map(([k, e]) => ({ k, label: Object.entries(e.surf).sort((a, b) => b[1] - a[1])[0][0], arts: [...e.arts] })).sort((a, b) => b.arts.length - a.arts.length).slice(0, 34)
    .map(r => ({ ...r, total: r.arts.length, segs: H.paperKeys.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p), value: r.arts.filter(a => a.p === p).length })) }));
  H.hbars(host, rows, { onLabel: r => H.applyFilter({ q: r.k, scope: 'top' }), onSeg: (r, s) => H.openList({ title: `"${r.label}" · ${s.label}`, arts: r.arts.filter(a => a.p === s.key), filter: { q: r.k, scope: 'top', papers: [s.key] } }) });
  host.append(h('div', { class: 'legend' }, pSeries().map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label))));
  return { read: L('המילים השכיחות ביותר: ', 'Most frequent words: ') + rows.slice(0, 6).map(r => r.label).join(', ') + '.', table: { head: [L('מילה', 'Word'), L('כתבות', 'Articles'), ...H.paperKeys.map(H.pname)], rows: rows.map(r => [r.label, r.total, ...r.segs.map(s => s.value)]) } };
});

/* 8 */
let placesAll = false;
reg(L('אילו מקומות נכנסים לעולם של כל עיתון?', 'Which places make up each newspaper\'s world?'), () => L('המקומות המוזכרים ביותר בכל עיתון (אזכור ישיר), כאחוז מכתבותיו.', 'The most frequently mentioned places in each newspaper (direct mention), as a percentage of its articles.') + (searchPlaces().length ? L(' כברירת מחדל ללא מקומות האיסוף עצמם (', ' By default without the collection places themselves (') + searchPlaces().map(H.label).join(', ') + ').' : ''), (host, again) => {
  const cb = h('label', { class: 'fopt', style: { marginBottom: '8px' } }, h('input', { type: 'checkbox', checked: placesAll, onchange: e => { placesAll = e.target.checked; again(); } }), L('כולל מקומות האיסוף', 'Include the collection places'));
  const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: '16px' } });
  if (searchPlaces().length) host.append(cb); host.append(grid);
  const table = [];
  for (const p of H.paperKeys) {
    const arts = ofP(p), cnt = new Map();
    for (const a of arts) for (const k of a.k_pl) { if (!placesAll && searchPlaces().includes(k)) continue; cnt.set(k, (cnt.get(k) || 0) + 1); }
    const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
    const rows = top.map(([k, n]) => ({ label: H.entity('pl', k).h, k, total: n, denom: arts.length, segs: [{ key: p, label: H.pname(p), color: H.pcol(p), value: n }] }));
    const col = h('div', {}, h('div', { style: { display: 'flex', gap: '8px', borderBottom: '3px solid ' + H.pcol(p), paddingBottom: '4px', marginBottom: '6px', fontWeight: 700 } }, H.pname(p), h('span', { class: 'muted small' }, nf(arts.length) + L(' כתבות', ' articles'))));
    const hb = h('div'); col.append(hb); grid.append(col);
    H.hbars(hb, rows, { fmt: r => pct(r.total, r.denom) + '%', onLabel: r => H.openList({ title: `${H.pname(p)} · ${r.label}`, arts: arts.filter(a => a.k_pl.includes(r.k)), filter: { papers: [p], ents: [{ type: 'pl', key: r.k }] } }), onSeg: r => H.openList({ title: `${H.pname(p)} · ${r.label}`, arts: arts.filter(a => a.k_pl.includes(r.k)), filter: { papers: [p], ents: [{ type: 'pl', key: r.k }] } }) });
    top.forEach(([k, n]) => table.push([H.pname(p), H.entity('pl', k).h, n, pct(n, arts.length)]));
  }
  return { read: L('מי שמופיע בכמה עיתונים בראש הרשימה מצביע על אזורי עניין משותפים; מקום שבולט רק בעיתון אחד מעיד על דגש מקומי או על דגימת האיסוף.', 'A place at the top of the list in several newspapers points to shared areas of interest; a place that stands out in only one newspaper indicates a local emphasis or the collection sample.'), table: { head: [L('עיתון', 'Newspaper'), L('מקום', 'Place'), L('כתבות', 'Articles'), L('% מכתבות העיתון', '% of the newspaper\'s articles')], rows: table } };
}, { wide: true });

/* 9 */
reg(L('אישים: מי מופיע, ומתי?', 'People: who appears, and when?'), L('14 האישים המוזכרים ביותר. כל נקודה היא חודש-עיתון שבו הוזכר האיש (גודל = מספר כתבות). לחיצה על נקודה פותחת את הכתבות, ולחיצה על השם פותחת את כל כתבותיו.', 'The 14 most frequently mentioned people. Each dot is a month and newspaper in which the person was mentioned (size = number of articles). Click a dot to open the articles, or click the name to open all of that person\'s articles.'), host => {
  const top = [...H.idx.ppl.values()].sort((a, b) => b.count - a.count).slice(0, 14);
  const rows = top.map(e => ({ label: e.h, arts: e.arts, key: e.key }));
  H.dotTimeline(host, rows, { onDot: (arts, r) => H.openList({ title: `${r.label} · ${fmtMonth(arts[0].d.slice(0, 7))} · ${H.pname(arts[0].p)}`, arts }), onRow: r => H.openList({ title: r.label, arts: r.arts, filter: { ents: [{ type: 'ppl', key: r.key }] } }) });
  host.append(h('div', { class: 'legend' }, pSeries().map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label))));
  return { read: `${top[0].h} (${top[0].count} ${L('כתבות', 'articles')}), ${top[1].h} (${top[1].count}), ${top[2].h} (${top[2].count}). ` + L('תארים כמו "הסולטאן" או "הקיסר" שויכו לאדם לפי תאריך הכתבה והקשרה.', 'Titles such as "the Sultan" or "the Kaiser" were assigned to a person according to the article\'s date and context.'), table: { head: [L('אדם', 'Person'), L('כתבות', 'Articles'), L('ראשונה', 'First'), L('אחרונה', 'Last')], rows: top.map(e => [e.h, e.count, e.first, e.last]) } };
});

/* 10, 11 */
function entBars(type, n, read) {
  return host => {
    const top = [...H.idx[type].values()].sort((a, b) => b.count - a.count).slice(0, n);
    const rows = top.map(e => ({ label: e.h, e, total: e.count, segs: H.paperKeys.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p), value: e.papers[p] || 0 })) }));
    const open = (r, p) => H.openList({ title: p ? `${r.label} · ${H.pname(p)}` : r.label, arts: p ? r.e.arts.filter(a => a.p === p) : r.e.arts, filter: { ents: [{ type, key: r.e.key }], ...(p ? { papers: [p] } : {}) } });
    H.hbars(host, rows, { onLabel: r => open(r), onSeg: (r, s) => open(r, s.key) });
    host.append(h('div', { class: 'legend' }, pSeries().map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label))));
    return { read: read(top), table: { head: [H.TYPE1[type], L('כתבות', 'Articles'), ...H.paperKeys.map(H.pname)], rows: top.map(e => [e.h, e.count, ...H.paperKeys.map(p => e.papers[p] || 0)]) } };
  };
}
reg(L('אילו מוסדות וארגונים עולים?', 'Which institutions and organizations come up?'), L('הארגונים והמוסדות המוזכרים ביותר, בפילוח לפי עיתון.', 'The most frequently mentioned organizations and institutions, broken down by newspaper.'), entBars('org', 18, t => L('בראש: ', 'At the top: ') + t.slice(0, 4).map(e => e.h).join(', ') + L('. מוסדות פרלמנטריים ושלטוניים מככבים, וארגונים יהודיים נמצאים מאחוריהם.', '. Parliamentary and governmental institutions dominate, with Jewish organizations behind them.')));
reg(L('מי נמצא בכתבות? קבוצות אוכלוסייה', 'Who is in the articles? Population groups'), L('קבוצות האוכלוסייה המוזכרות בכתבות, בפילוח לפי עיתון.', 'The population groups mentioned in the articles, broken down by newspaper.'), entBars('grp', 18, t => { const j = H.entity('grp', 'grp:jews'); return L('בראש: ', 'At the top: ') + t.slice(0, 4).map(e => e.h).join(', ') + '.' + (j ? L(` "יהודים" מופיעים ב־${pct(j.count, H.A.length)}% מהכתבות.`, ` "Jews" appear in ${pct(j.count, H.A.length)}% of the articles.`) : ''); }));

/* 12 */
let netMin = 8;
reg(L('רשת מקומות: אילו מקומות נזכרים יחד?', 'Network of places: which places are mentioned together?'), L('כל עיגול הוא מקום (גודל = מספר כתבות), וכל קו מציין כתבות שבהן שני המקומות נזכרים יחד (עובי = כמות). הזיזו את המחוון כדי להציג רק קשרים חזקים. לחיצה על עיגול או קו פותחת את הכתבות.', 'Each circle is a place (size = number of articles), and each line marks articles in which both places are mentioned together (thickness = count). Move the slider to show only strong links. Click a circle or a line to open the articles.'), (host, again) => {
  const top = [...H.idx.pl.values()].sort((a, b) => b.count - a.count).slice(0, 38);
  const set = new Set(top.map(e => e.key)), w = new Map();
  for (const a of H.A) { const ks = a.k_pl.filter(k => set.has(k)); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const key = [ks[i], ks[j]].sort().join('|'); w.set(key, (w.get(key) || 0) + 1); } }
  const sl = h('input', { type: 'range', min: 2, max: 40, value: netMin, 'aria-label': L('סף קשר', 'Link threshold'), style: { width: '200px' } });
  const labT = () => L(`קשרים של ${netMin} כתבות משותפות לפחות`, `Links of at least ${netMin} shared articles`);
  const lab = h('span', { class: 'small' }, labT());
  const ch = h('div', { style: { direction: 'ltr' } });
  host.append(h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '8px' } }, sl, lab), ch);
  const draw = () => {
    const links = [...w.entries()].filter(([, n]) => n >= netMin).map(([k, n]) => ({ a: k.split('|')[0], b: k.split('|')[1], w: n }));
    const used = new Set(links.flatMap(l => [l.a, l.b]));
    const nodes = top.filter(e => used.has(e.key)).map(e => ({ key: e.key, label: e.h, count: e.count, color: searchPlaces().includes(e.key) ? '#d35400' : '#25485c' }));
    H.network(ch, nodes, links, { height: 500, onNode: d => H.openList({ title: d.label, arts: entArts('pl', d.key), filter: { ents: [{ type: 'pl', key: d.key }] } }), onLink: (A, B) => H.openList({ title: `${A.label} + ${B.label}`, arts: entArts('pl', A.key).filter(a => a.k_pl.includes(B.key)), filter: { ents: [{ type: 'pl', key: A.key }, { type: 'pl', key: B.key }] } }) });
    return links;
  };
  sl.addEventListener('input', () => { netMin = +sl.value; lab.textContent = labT(); draw(); });
  const links = draw();
  const best = [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${H.entity('pl', k.split('|')[0]).h}–${H.entity('pl', k.split('|')[1]).h} (${n})`);
  return { read: L('הזוגות הנפוצים ביותר: ', 'Most common pairs: ') + best.join(', ') + L('. כתום = מקומות האיסוף.', '. Orange = the collection places.'), table: { head: [L('מקום א', 'Place A'), L('מקום ב', 'Place B'), L('כתבות משותפות', 'Shared articles')], rows: [...w.entries()].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([k, n]) => [H.entity('pl', k.split('|')[0]).h, H.entity('pl', k.split('|')[1]).h, n]) } };
}, { wide: true });

/* 13 */
let peakSel = null;
reg(L('פסגות ואירועי רקע', 'Peaks and background events'), L('כתבות לפי חודש שבהן מוזכר המקום שנבחר, ולצידן אירועים היסטוריים ידועים (כתום; ידע כללי ולא מן הגיליון). האם הפסגות מתיישבות עם האירועים?', 'Articles per month that mention the selected place, alongside well-known historical events (orange; general knowledge, not from the sheet). Do the peaks line up with the events?'), (host, again) => {
  const opts = peakPlaces(); if (!opts.includes(peakSel)) peakSel = opts[0];
  const sel = h('select', { 'aria-label': L('מקום', 'Place'), onchange: e => { peakSel = e.target.value; again(); }, style: { padding: '6px 10px', border: '1px solid var(--line)', borderRadius: '8px', marginBottom: '8px' } }, opts.map(o => h('option', { value: o }, H.label(o))));
  sel.value = peakSel; const ch = h('div'); host.append(sel, ch);
  const buckets = allBuckets('month'), idx = new Map(buckets.map((k, i) => [k, i])), series = pSeries(), cell = buckets.map(() => ({}));
  for (const a of entArts('pl', peakSel)) { const i = idx.get(a.d.slice(0, 7)); (cell[i][a.p] = cell[i][a.p] || []).push(a); }
  H.timeBars(ch, { buckets, series, gran: 'month', events: true, height: 190, cell: (bi, si) => cell[bi][series[si].key] || [], aria: L('פסגות', 'Peaks'),
    onClick: (arts, k, s) => H.openList({ title: `${H.label(peakSel)} · ${s.label} · ${bucketLabel(k)}`, arts, filter: { papers: [s.key], ents: [{ type: 'pl', key: peakSel }], ...rangeFilter(k) } }) });
  const tot = buckets.map((k, i) => [k, Object.values(cell[i]).reduce((s, l) => s + l.length, 0)]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return { read: L(`שלושת החודשים העמוסים ביותר ל"${H.label(peakSel)}": `, `The three busiest months for "${H.label(peakSel)}": `) + tot.map(([k, n]) => `${bucketLabel(k)} (${n})`).join(', ') + '.', table: { head: [L('חודש', 'Month'), ...series.map(s => s.label)], rows: buckets.map((k, i) => [k, ...series.map(s => (cell[i][s.key] || []).length)]) } };
}, { wide: true });

/* 14 */
reg(L('איזה חלק מהכתבות נראה דרך עדשה יהודית?', 'What share of the articles is seen through a Jewish lens?'), L('אחוז הכתבות בכל שנה שבהן קבוצות האוכלוסייה כוללות יהודים, או שהנושאים עוסקים ביהודים, בציונות, בקהילות או בעלילות דם (היוריסטיקה גסה, ראו "על הנתונים").', 'Percentage of articles each year whose population groups include Jews, or whose topics deal with Jews, Zionism, communities or blood libels (a rough heuristic; see "About the data").'), host => {
  const buckets = H.years.filter(y => H.A.some(a => yearOf(a) === y));
  const series = H.paperKeys.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p), vals: buckets.map(y => { const l = H.A.filter(a => a.p === p && yearOf(a) === y); return l.length ? l.filter(a => a.jw).length / l.length * 100 : 0; }), ns: buckets.map(y => H.A.filter(a => a.p === p && yearOf(a) === y)) }));
  host.append(h('div', { class: 'legend' }, series.map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label))));
  const ch = h('div'); host.append(ch);
  H.lineChart(ch, { buckets, gran: 'year', height: 200, series, ymax: 100, aria: L('עדשה יהודית', 'Jewish lens'),
    fmt: (v, s, i) => `${Math.round(v)}% (${s.ns[i].filter(a => a.jw).length} ${L('מתוך', 'of')} ${s.ns[i].length})`,
    onClick: (s, i) => H.openList({ title: `${s.label} · ${buckets[i]} · ${L('הקשר יהודי', 'Jewish context')}`, arts: s.ns[i].filter(a => a.jw), filter: { papers: [s.key], from: buckets[i] + '-01-01', to: buckets[i] + '-12-31', jw: 1 } }) });
  const tot = H.paperKeys.map(p => { const l = ofP(p); return `${H.pname(p)}: ${pct(l.filter(a => a.jw).length, l.length)}%`; });
  return { read: L('סך הכול לפי עיתון: ', 'Overall by newspaper: ') + tot.join(' · ') + L('. הדגימה כולה נאספה סביב מקומות, וחלקה סביב קהילות יהודיות, ולכן הנתון אינו מדד להטיה של העיתון.', '. The whole sample was collected around places, and part of it around Jewish communities, so this figure is not a measure of the newspaper\'s bias.'), table: { head: [L('שנה', 'Year'), ...series.map(s => s.label + ' %')], rows: buckets.map((y, i) => [y, ...series.map(s => Math.round(s.vals[i] * 10) / 10)]) } };
});

/* 15 */
let startPaper = '';
reg(L('איפה כדאי להתחיל לקרוא?', 'Where should you start reading?'), L('מטריצה של מרכזיות המונח מול הרלוונטיות למחקר. הפינה של "נושא הכתבה" ו"רלוונטיות גבוהה" היא נקודת פתיחה טבעית לקריאה מעמיקה. לחיצה על תא פותחת את הכתבות.', 'A matrix of the centrality of the term against relevance for research. The "main subject" and "high relevance" corner is a natural starting point for close reading. Click a cell to open the articles.'), (host, again) => {
  const sel = h('select', { 'aria-label': L('עיתון', 'Newspaper'), onchange: e => { startPaper = e.target.value; again(); }, style: { padding: '6px 10px', border: '1px solid var(--line)', borderRadius: '8px', marginBottom: '8px' } }, h('option', { value: '' }, L('כל העיתונים', 'All newspapers')), H.paperKeys.map(p => h('option', { value: p }, H.pname(p))));
  sel.value = startPaper; const ch = h('div'); host.append(sel, ch);
  const base = H.A.filter(a => !startPaper || a.p === startPaper);
  const rowL = H.CEN.slice(0, 3).map(c => ({ label: H.tv(c), v: c })), colL = H.REL.map(r => ({ label: L('רלוונטיות ' + r, H.tv(r) + ' relevance'), r }));
  H.heat(ch, rowL, colL, (r, c) => { const arts = base.filter(a => a.m === rowL[r].v && a.r === colL[c].r); return { v: arts.length / (base.length || 1), arts }; },
    { pctFmt: x => nf(x.arts.length), onClick: (r, c, arts) => H.openList({ title: `${r.label} · ${c.label}`, arts, filter: { cen: [r.v], rel: [c.r], ...(startPaper ? { papers: [startPaper] } : {}) } }) });
  const best = base.filter(a => a.m === H.CEN[0] && a.r === 'גבוהה');
  return { read: L(`${nf(best.length)} כתבות הן גם "נושא הכתבה" וגם בעלות רלוונטיות גבוהה (${pct(best.length, base.length)}% מהבחירה).`, `${nf(best.length)} articles are both "main subject" and of high relevance (${pct(best.length, base.length)}% of the selection).`), table: { head: [L('מרכזיות', 'Centrality'), ...H.REL.map(H.tv)], rows: H.CEN.map(c => [H.tv(c), ...H.REL.map(r => base.filter(a => a.m === c && a.r === r).length)]) } };
});

/* ====== בניית הלשונית ====== */
const ovCards = [];
H.buildOverview = function () {
  const v = $('#view-overview'); v.innerHTML = '';
  v.append(h('div', { class: 'hero' }, h('div', {}, h('h2', {}, L('תמונה היסטורית רחבה', 'The broad historical picture')), h('p', {}, L('חמש־עשרה שאלות על הדאטה כולו. כל גרף הוא כניסה אל הכתבות עצמן: לחיצה על עמודה, תא, נקודה או עיגול פותחת מגירה עם הכתבות שמאחוריהן, ומשם אפשר להמשיך לחיפוש או לכתבה. מתחת לכל גרף יש טבלת נתונים והורדה.', 'Fifteen questions about the whole dataset. Every chart is a way into the articles themselves: clicking a bar, cell, dot or circle opens a drawer with the articles behind it, and from there you can continue to the search or to an article. Below each chart there is a data table and a download.')))));
  const nav = h('div', { class: 'anav' }, AN.map((a, i) => h('a', { href: 'javascript:void 0', onclick: () => document.getElementById('an' + (i + 1)).scrollIntoView({ behavior: 'smooth' }) }, `${i + 1}. ${T(a.title)}`)));
  v.append(nav);
  const grid = h('div', { class: 'agrid' }); v.append(grid);
  ovCards.length = 0;
  AN.forEach((a, i) => {
    const body = h('div'), read = h('div', { class: 'read hide' }), tbl = h('div', { class: 'tbl hide' });
    let data = null;
    const draw = () => { body.innerHTML = ''; try { data = a.draw(body, draw); } catch (e) { console.error(T(a.title), e); body.append(h('p', { class: 'muted' }, L('שגיאה בהצגת הגרף', 'Error displaying the chart'))); } read.classList.toggle('hide', !(data && data.read)); read.textContent = data && data.read || ''; tbl.innerHTML = ''; if (data && data.table) { tbl.append(h('table', {}, h('thead', {}, h('tr', {}, data.table.head.map(x => h('th', {}, x)))), h('tbody', {}, data.table.rows.map(r => h('tr', {}, r.map(c => h('td', {}, String(c)))))))); } };
    const card = h('section', { class: 'acard' + (a.wide ? ' wide' : ''), id: 'an' + (i + 1) },
      h('div', { class: 'q' }, h('span', { class: 'num' }, i + 1), h('h3', {}, T(a.title))), h('p', { class: 'how' }, T(a.how)), body, read,
      h('div', { class: 'foot' }, h('button', { class: 'btn sm', onclick: () => tbl.classList.toggle('hide') }, L('טבלת נתונים', 'Data table')), h('button', { class: 'btn sm', onclick: () => data && data.table && H.download(`analysis-${i + 1}.csv`, H.toCSV(data.table.head, data.table.rows)) }, L('הורדת CSV', 'Download CSV'))), tbl);
    grid.append(card); ovCards.push({ draw });
  });
  // רינדור אחרי שהלשונית גלויה
  requestAnimationFrame(() => ovCards.forEach(c => c.draw()));
};
H.relayoutOverview = () => ovCards.forEach(c => c.draw());
