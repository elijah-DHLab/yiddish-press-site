'use strict';
/* ====== ממשק: כרטיסים, מגירה, חלון כתבה, חיפוש, ציר זמן, ישויות ====== */
const UI = { tab: 'search', F: null, shown: 30, sort: 'dateAsc', yid: false, tl: null, ent: { type: 'pl', sel: null, q: '', shown: 120 }, listCtx: [], listIdx: 0 };

/* ---------- כרטיס כתבה ---------- */
H.card = function (a, o = {}) {
  const tk = o.tokens || [];
  const relCls = { 'גבוהה': 'hi', 'בינונית': 'mid', 'נמוכה': 'lo' }[a.r] || '';
  const c = h('article', { class: 'card' + (o.compact ? ' compact' : ''), style: { '--pc': H.pcol(a.p) }, tabindex: 0, role: 'button', 'aria-label': L('פתיחת כתבה ', 'Open article ') + a.id });
  c.append(h('div', { class: 'hd' },
    h('span', { class: 'pbadge' }, H.pname(a.p)), h('time', {}, fmtDate(a.d)),
    a.g && h('span', { class: 'tag' }, H.tv(a.g)), a.m && h('span', { class: 'tag' }, H.tv(a.m)),
    a.r && h('span', { class: 'tag ' + relCls }, L('רלוונטיות ' + a.r, 'Relevance: ' + H.tv(a.r))),
    a.im.length ? h('span', { class: 'tag' }, '▣ ' + a.im.length) : null));
  c.append(h('p', { class: 'sum', ...H.heAttrs, html: highlight(a.s, tk) }));
  if (!o.compact && a.c) c.append(h('p', { class: 'ctx', ...H.heAttrs, html: highlight(a.c, tk) }));
  const tags = [...a.k_top, ...a.k_ev];
  if (!o.compact && tags.length) {
    const ch = h('div', { class: 'chips' });
    tags.slice(0, 6).forEach(id => { const t = H.typeOf(id); ch.append(h('button', { class: 'chip t-' + t, title: H.TYPE1[t] + L(' · סינון לפי ' + H.TYPE1[t] + ' זה (כולל תתי-נושאים)', ' · filter by this ' + H.TYPE1[t].toLowerCase() + ' (including subtopics)'), onclick: e => { e.stopPropagation(); H.addEnt(t, id); } }, H.label(id))); });
    c.append(ch);
  }
  c.addEventListener('click', () => H.openArticle(a, o.list));
  c.addEventListener('keydown', e => { if (e.key === 'Enter') H.openArticle(a, o.list); });
  return c;
};

/* ---------- מגירת נתונים ---------- */
H.openList = function (o) {
  const d = $('#drawer'), body = $('.body', d);
  let arts = [...o.arts].sort(H.sorters[UI.dsort || 'dateAsc']), shown = 40;
  const render = () => {
    arts.sort(H.sorters[UI.dsort || 'dateAsc']);
    body.innerHTML = '';
    body.append(...arts.slice(0, shown).map(a => H.card(a, { compact: true, list: arts, tokens: o.tokens })));
    if (arts.length > shown) body.append(h('button', { class: 'btn more', onclick: () => { shown += 40; render(); } }, L('הצג עוד', 'Show more') + ` (${nf(arts.length - shown)})`));
    if (!arts.length) body.append(h('p', { class: 'muted' }, L('אין כתבות.', 'No articles.')));
  };
  $('.dh h3', d).textContent = o.title; $('.dh .sub', d).textContent = `${nf(arts.length)} ${L('כתבות', 'articles')}` + (o.sub ? ' · ' + o.sub : '');
  const tools = $('.tools', d); tools.innerHTML = '';
  const sel = h('select', { 'aria-label': L('מיון', 'Sort'), onchange: e => { UI.dsort = e.target.value; render(); } },
    h('option', { value: 'dateAsc' }, L('מהישן לחדש', 'Oldest first')), h('option', { value: 'dateDesc' }, L('מהחדש לישן', 'Newest first')), h('option', { value: 'relDesc' }, L('לפי רלוונטיות', 'By relevance')));
  sel.value = UI.dsort || 'dateAsc'; tools.append(sel);
  if (o.filter) tools.append(h('button', { class: 'btn sm pri', onclick: () => { H.closeDrawer(); H.applyFilter(o.filter); } }, L('פתח בחיפוש ←', 'Open in search →')));
  tools.append(h('button', { class: 'btn sm', onclick: () => H.artsCSV(arts, 'selection') }, L('הורד CSV', 'Download CSV')));
  render();
  d.classList.add('on'); $('#scrim').classList.add('on'); body.scrollTop = 0;
};
H.closeDrawer = () => { $('#drawer').classList.remove('on'); if (!$('#modal').classList.contains('on')) $('#scrim').classList.remove('on'); };

/* ---------- חלון כתבה ---------- */
H.openArticle = function (a, list) {
  UI.listCtx = list && list.length ? list : [a]; UI.listIdx = Math.max(0, UI.listCtx.indexOf(a));
  const m = $('#modal'); m.classList.add('on'); $('#scrim').classList.add('on'); $('#scrim').style.zIndex = 65;
  history.replaceState(null, '', '#a/' + a.id);
  renderArticle(a);
};
H.closeArticle = () => {
  $('#modal').classList.remove('on');
  if (!$('#drawer').classList.contains('on')) $('#scrim').classList.remove('on');
  $('#scrim').style.zIndex = '';
  history.replaceState(null, '', '#' + UI.tab);
};
function stepArticle(d) {
  const i = UI.listIdx + d; if (i < 0 || i >= UI.listCtx.length) return;
  UI.listIdx = i; renderArticle(UI.listCtx[i]); history.replaceState(null, '', '#a/' + UI.listCtx[i].id);
  $('#modal').scrollTop = 0;
}
function entChips(a, t) {
  if (!a[t].length) return null;
  return h('div', { class: 'etype' }, h('b', {}, H.TYPES[t]),
    h('div', { class: 'chips' }, a[t].map(([n, y], i) => { const id = a['k_' + t][i], e = H.info(id) || {};
      return h('button', { class: 'chip t-' + t + (e.un ? ' unk' : ''), title: [H.edesc(e), y ? L('ביידיש: ', 'Yiddish: ') + y : '', L('לחיצה: סינון לפי ' + H.TYPE1[t] + ' · Ctrl+לחיצה: דף הישות', 'Click: filter by ' + H.TYPE1[t].toLowerCase() + ' · Ctrl+click: entity page')].filter(Boolean).join(' · '),
        onclick: ev => { H.closeArticle(); if (ev.ctrlKey || ev.metaKey) H.showEntity(t, id); else H.addEnt(t, id); } }, n, UI.yid && y ? h('span', { class: 'muted', style: { fontFamily: 'var(--serif)' } }, '‏' + y) : null); })));
}
function renderArticle(a) {
  const tk = toks(UI.F.q), box = $('#modal .sheet');
  const LC = UI.listCtx, i = UI.listIdx;
  box.innerHTML = '';
  const nli = a.u || ('https://www.nli.org.il/he/newspapers/?a=d&d=' + a.id);
  const prevB = h('button', { class: 'btn sm', disabled: i === 0, onclick: () => stepArticle(-1), 'aria-label': L('הקודמת', 'Previous') }, L('→', '←'));
  const nextB = h('button', { class: 'btn sm', disabled: i === LC.length - 1, onclick: () => stepArticle(1), 'aria-label': L('הבאה', 'Next') }, L('←', '→'));
  box.append(h('div', { class: 'mh' },
    h('span', { class: 'pbadge', style: { '--pc': H.pcol(a.p) } }, H.pname(a.p)), h('strong', {}, fmtDate(a.d)),
    h('span', { class: 'muted small', dir: 'ltr' }, a.id), h('span', { class: 'sp' }),
    LC.length > 1 ? h('span', { class: 'nav2' }, prevB, h('span', { class: 'muted small', style: { alignSelf: 'center' } }, `${i + 1}/${LC.length}`), nextB) : null,
    h('label', { class: 'small', style: { display: 'flex', gap: '5px', alignItems: 'center' } }, h('input', { type: 'checkbox', checked: UI.yid, onchange: e => { UI.yid = e.target.checked; renderArticle(a); } }), L('כתיב יידי בשמות', 'Yiddish spelling of names')),
    h('button', { class: 'x', onclick: H.closeArticle, 'aria-label': L('סגירה', 'Close') }, '×')));
  const left = h('div'), right = h('div');
  left.append(h('div', { class: 'chips', style: { marginBottom: '10px' } }, [H.tv(a.g), H.tv(a.m), a.r && L('רלוונטיות ' + a.r, 'Relevance: ' + H.tv(a.r)), H.themeName[a.pt]].filter(Boolean).map(x => h('span', { class: 'tag' }, x))));
  left.append(h('h4', {}, L('סיכום', 'Summary')), h('p', { class: 'sumtxt', ...H.heAttrs, html: highlight(a.s, tk) }));
  if (a.c) left.append(h('h4', {}, L('מה נאמר על מונח החיפוש', 'What is said about the search term')), h('p', { class: 'ctxtxt', ...H.heAttrs, html: highlight(a.c, tk) }));
  left.append(h('h4', {}, L('מונחי החיפוש של האיסוף', 'Collection search terms')), h('div', { class: 'chips' }, a.t.map(x => h('span', { class: 'chip', ...H.heAttrs }, x))));
  for (const t of ['top', 'ev', 'ppl', 'pl', 'org', 'grp']) { const c = entChips(a, t); if (c) left.append(c); }
  if (a.cn.length) left.append(h('div', { class: 'etype' }, h('b', {}, L('מדינות (נגזר מהמקומות)', 'Countries (derived from the places)')), h('div', { class: 'chips' }, a.cn.map(id => h('button', { class: 'chip t-pl', onclick: () => { H.closeArticle(); H.applyFilter({ cn: id }); } }, H.label(id))))));
  if (a.tr.length) left.append(h('details', { class: 'small', style: { marginTop: '10px' } }, h('summary', { class: 'muted' }, L('ניסוח הנושאים המקורי (מהגיליון)', 'Original topic wording (from the sheet)')), h('p', { class: 'muted', ...H.heAttrs }, a.tr.join(' · '))));
  // תמונות
  right.append(h('h4', {}, L('מקור', 'Source')));
  right.append(h('div', { class: 'chips' },
    h('a', { class: 'btn pri', href: nli, target: '_blank', rel: 'noopener' }, L('פתיחה בספרייה הלאומית ↗', 'Open at the National Library ↗')),
    h('button', { class: 'btn', onclick: e => copy(L(`${H.pname(a.p)}, ${fmtDate(a.d)}. הספרייה הלאומית, עיתונות יהודית היסטורית, מזהה ${a.id}. ${nli}`, `${H.pname(a.p)}, ${fmtDate(a.d)}. National Library of Israel, Historical Jewish Press, ID ${a.id}. ${nli}`), e.target, L('הציטוט הועתק', 'Citation copied')) }, L('העתק ציטוט', 'Copy citation')),
    h('button', { class: 'btn', onclick: e => copy(location.href.split('#')[0] + '#a/' + a.id, e.target, L('הקישור הועתק', 'Link copied')) }, L('קישור לכתבה', 'Link to article'))));
  right.append(h('h4', {}, a.im.length ? L(`תמונות הכתבה (${a.im.length} חלקים)`, `Article images (${a.im.length} parts)`) : L('תמונות', 'Images')));
  if (a.im.length) {
    const gal = h('div', { class: 'gallery' });
    a.im.forEach((id, k) => {
      const link = h('a', { href: 'https://drive.google.com/file/d/' + id + '/view', target: '_blank', rel: 'noopener', title: L('חלק ', 'Part ') + (k + 1) });
      const img = h('img', { loading: 'lazy', alt: L('חלק ' + (k + 1) + ' של הכתבה', 'Part ' + (k + 1) + ' of the article'), src: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w500' });
      img.addEventListener('error', () => { img.replaceWith(h('div', { class: 'fallback' }, L('חלק ' + (k + 1) + ' · פתיחה בכונן', 'Part ' + (k + 1) + ' · open in Drive'))); });
      link.append(img, h('span', { class: 'pn' }, k + 1));
      link.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); lightbox(a.im, k); });
      gal.append(link);
    });
    right.append(gal, h('p', { class: 'small muted', style: { marginTop: '6px' } }, L('התמונות נטענות מתיקיית הכונן של המעבדה. לחיצה מגדילה; תמיד אפשר לפתוח את העמוד המקורי בספרייה הלאומית.', 'The images are loaded from the lab\'s Drive folder. Click to enlarge; you can always open the original page at the National Library.')));
  } else right.append(h('p', { class: 'small muted' }, L('לכתבה זו אין תיקיית תמונות בכונן. אפשר לראות את העמוד המקורי דרך הקישור לספרייה הלאומית.', 'This article has no image folder in the Drive. You can see the original page through the National Library link.')));
  // OCR
  const det = h('details', { style: { marginTop: '18px' } }, h('summary', {}, L('טקסט ביידיש (OCR מתוקן)', 'Yiddish text (corrected OCR)')));
  const yb = h('div', { class: 'yid', lang: 'yi', dir: 'rtl' }, L('טוען…', 'Loading…')); det.append(yb);
  let loaded = false;
  det.addEventListener('toggle', async () => {
    if (!det.open || loaded) return; loaded = true;
    try { const o = await H.loadOCR(); const t = o[a.id] || L('(אין טקסט)', '(no text)'); yb.innerHTML = highlight(t, UI.F.scope === 'ocr' ? tk : []); }
    catch (e) { yb.textContent = L('לא ניתן לטעון את ocr.json', 'Could not load ocr.json'); }
  });
  if (UI.F.scope === 'ocr' && tk.length) det.open = true;
  right.append(det);
  box.append(h('div', { class: 'mb' }, left, right));
}
function copy(text, btn, msg) {
  const done = () => { const o = btn.textContent; btn.textContent = msg; setTimeout(() => btn.textContent = o, 1400); };
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(done, () => { const t = h('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { } t.remove(); });
}
function lightbox(ids, k) {
  const lb = $('#lightbox'); let i = k;
  const draw = () => {
    lb.innerHTML = '';
    const nextB = h('button', { class: 'btn', onclick: e => { e.stopPropagation(); i = (i + 1) % ids.length; draw(); } }, L('→ הבא', 'Next →'));
    const prevB = h('button', { class: 'btn', onclick: e => { e.stopPropagation(); i = (i - 1 + ids.length) % ids.length; draw(); } }, L('הקודם ←', '← Previous'));
    const cnt = h('span', {}, `${i + 1} / ${ids.length}`);
    lb.append(h('img', { src: 'https://drive.google.com/thumbnail?id=' + ids[i] + '&sz=w2000', alt: L('חלק ', 'Part ') + (i + 1) }),
      h('div', { class: 'bar' }, ...L([nextB, cnt, prevB], [prevB, cnt, nextB]),
        h('a', { class: 'btn', href: 'https://drive.google.com/file/d/' + ids[i] + '/view', target: '_blank', rel: 'noopener', onclick: e => e.stopPropagation() }, L('פתח בכונן ↗', 'Open in Drive ↗')), h('button', { class: 'btn', onclick: () => lb.classList.remove('on') }, L('סגירה', 'Close'))));
  };
  draw(); lb.classList.add('on');
}

/* ---------- הצעות חיפוש (ישויות + נושאי-על) ---------- */
H.suggest = function (q, type, limit = 9) {
  const n = norm(q); if (!n) return [];
  const types = type && H.TYPES[type] ? [type] : Object.keys(H.TYPES);
  const out = [];
  for (const t of types) for (const e of H.idx[t].values()) {
    const pos = e._n.indexOf(n); if (pos < 0) continue;
    out.push({ kind: 'ent', type: t, key: e.key, h: e.h, y: e.y[0] || '', count: e.count, score: (pos === 0 ? 1000 : 0) + (e._n.startsWith(n) ? 500 : 0) + e.count - e.h.length * .1 });
  }
  if (!type || type === 'all') for (const t of H.meta.themes) if (norm(t.h + ' ' + H.themeName[t.k]).includes(n)) out.push({ kind: 'theme', key: t.k, h: H.themeName[t.k], y: '', count: H.A.filter(a => a.th.includes(t.k)).length, score: 900 });
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
};
H.attachSuggest = function (input, getType, onPick, host) {
  let box = null, act = -1, items = [];
  const close = () => { if (box) { box.remove(); box = null; } act = -1; };
  const draw = () => {
    close(); const q = input.value; if (!q.trim()) return;
    items = H.suggest(q, getType()); if (!items.length) return;
    box = h('div', { class: 'suggest', role: 'listbox' }, items.map((it, i) => h('button', { type: 'button', role: 'option', onmousedown: e => { e.preventDefault(); pick(i); } },
      h('span', { class: 'tp' }, it.kind === 'theme' ? L('נושא-על', 'Main theme') : H.TYPE1[it.type]), h('span', {}, it.h), it.y ? h('span', { class: 'y' }, it.y) : null, h('span', { class: 'c' }, nf(it.count)))));
    host.append(box);
  };
  const pick = i => { const it = items[i]; close(); onPick(it); };
  input.addEventListener('input', draw);
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', e => {
    if (!box) return;
    const bs = $$('button', box);
    if (e.key === 'ArrowDown') { e.preventDefault(); act = (act + 1) % bs.length; }
    else if (e.key === 'ArrowUp') { e.preventDefault(); act = (act - 1 + bs.length) % bs.length; }
    else if (e.key === 'Enter' && act >= 0) { e.preventDefault(); e.stopImmediatePropagation(); pick(act); return; }
    else if (e.key === 'Escape') { close(); return; } else return;
    bs.forEach((b, i) => b.classList.toggle('act', i === act));
  });
};

/* ---------- פעולות סינון משותפות ---------- */
H.addEnt = function (type, key) {
  const F = UI.F; if (!F.ents.some(e => e.type === type && e.key === key)) F.ents.push({ type, key });
  H.showTab('search'); renderSearch();
};
H.applyFilter = function (spec) { // פותח את לשונית החיפוש עם סינון חלקי
  const F = H.newF();
  if (spec.papers) F.papers = new Set(spec.papers);
  for (const k of ['q', 'scope', 'mode', 'from', 'to', 'pt', 'th', 'cn', 'jw', 'deep']) if (spec[k] != null) F[k] = spec[k];
  for (const k of ['genre', 'cen', 'rel']) if (spec[k]) F[k] = new Set(spec[k]);
  if (spec.ents) F.ents = spec.ents.map(e => ({ ...e }));
  UI.F = F; syncSearchControls(); H.showTab('search'); renderSearch();
};
const entLabel = e => { const x = H.entity(e.type, e.key); return (H.TYPE1[e.type]) + ': ' + (x ? x.h : e.key); };

/* ---------- לשונית חיפוש ---------- */
const SCOPES = [['all', L('הכול', 'Everything')], ['sum', L('סיכום והקשר', 'Summary and context')], ['top', L('נושאים', 'Topics')], ['ppl', L('אנשים', 'People')], ['pl', L('מקומות', 'Places')], ['org', L('ארגונים', 'Organizations')], ['grp', L('קבוצות', 'Groups')], ['ocr', L('טקסט ביידיש', 'Yiddish text')]];
function buildSearch() {
  const v = $('#view-search');
  v.innerHTML = '';
  v.append(h('div', { class: 'hero' },
    h('div', {}, h('h2', {}, L('חיפוש בארכיון', 'Search the archive')), h('p', {}, L('חיפוש חופשי בעברית או ביידיש, או בחירה של נושא, אדם, מקום, ארגון וקבוצת אוכלוסייה מתוך הרשימה. כל תוצאה מקושרת לסיכום, לישויות, לתמונות העמוד ולספרייה הלאומית.', 'Free search in Hebrew or Yiddish, or pick a topic, person, place, organization or population group from the list. Every result links to its summary, entities, page images and the National Library.'))),
    h('div', { class: 'stats', id: 'stats' })));
  const side = h('aside', { class: 'side', id: 'side', 'aria-label': L('מסננים', 'Filters') });
  const main = h('div', {});
  v.append(h('div', { class: 'layout' }, side, main));

  // סרגל חיפוש
  const scope = h('select', { id: 'scope', 'aria-label': L('היכן לחפש', 'Where to search'), onchange: e => { UI.F.scope = e.target.value; renderSearch(); } }, SCOPES.map(([k, l]) => h('option', { value: k }, l)));
  const q = h('input', { id: 'q', type: 'search', placeholder: H.cfgT(H.cfg, 'search_placeholder') || L('חיפוש בכתבות…', 'Search the articles…'), 'aria-label': L('מילות חיפוש', 'Search terms'), autocomplete: 'off' });
  const mode = h('select', { id: 'mode', 'aria-label': L('אופן התאמה', 'Match mode'), onchange: e => { UI.F.mode = e.target.value; renderSearch(); } }, h('option', { value: 'all' }, L('כל המילים', 'All words')), h('option', { value: 'any' }, L('אחת המילים', 'Any word')), h('option', { value: 'phrase' }, L('ביטוי מדויק', 'Exact phrase')));
  const sr = h('div', { class: 'searchrow' }, scope, q, mode);
  main.append(sr);
  main.append(h('p', { class: 'small muted', style: { margin: '6px 4px 0' } }, ...L(['הקלידו שם והמערכת תציע ישויות מדויקות (בחירה = מסנן). Enter = חיפוש טקסט חופשי. הכתיב היידי מנורמל: ײַ=יי, װ=וו, ללא ניקוד, וללא הבדל בין אותיות סופיות.'],
    ['Type a name and the system will suggest exact entities (selecting one = a filter). Enter = free-text search. Yiddish spelling is normalized: ', h('bdi', { dir: 'ltr' }, 'ײַ = יי'), ', ', h('bdi', { dir: 'ltr' }, 'װ = וו'), ', no vowel points, and no distinction between final letters.'])));
  let deb; q.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { UI.F.q = q.value; renderSearch(); }, 220); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(deb); UI.F.q = q.value; renderSearch(); } });
  H.attachSuggest(q, () => UI.F.scope, it => { q.value = ''; UI.F.q = ''; if (it.kind === 'theme') UI.F.th = it.key; else if (!UI.F.ents.some(e => e.type === it.type && e.key === it.key)) UI.F.ents.push({ type: it.type, key: it.key }); renderSearch(); }, sr);
  main.append(h('div', { class: 'activebar', id: 'activebar' }));
  main.append(h('div', { class: 'mini' }, h('div', { class: 'cap' }, h('span', {}, L('התפלגות התוצאות בזמן — גררו על הציר כדי לצמצם תקופה', 'Distribution of the results over time — drag along the axis to narrow the period')), h('span', { id: 'rangecap' })), h('div', { id: 'mini' })));
  main.append(h('div', { class: 'resbar' }, h('div', {}, h('strong', { id: 'rescount', role: 'status', 'aria-live': 'polite' }), h('div', { class: 'small muted', id: 'resdetail' })),
    h('div', { class: 'acts' },
      h('select', { id: 'sort', 'aria-label': L('מיון', 'Sort'), onchange: e => { UI.sort = e.target.value; UI.shown = 30; renderSearch(); } }, h('option', { value: 'dateAsc' }, L('מהישן לחדש', 'Oldest first')), h('option', { value: 'dateDesc' }, L('מהחדש לישן', 'Newest first')), h('option', { value: 'relDesc' }, L('לפי רלוונטיות ומרכזיות', 'By relevance and centrality'))),
      h('button', { class: 'btn', id: 'togSide', style: { display: 'none' }, onclick: () => $('#side').classList.toggle('hide') }, L('מסננים', 'Filters')),
      h('button', { class: 'btn', onclick: () => H.artsCSV(UI.res, 'search-results') }, L('הורדת התוצאות (CSV)', 'Download results (CSV)')))));
  main.append(h('div', { id: 'results' }), h('button', { class: 'btn more hide', id: 'moreBtn', onclick: () => { UI.shown += 30; renderResults(); } }, L('הצג עוד', 'Show more')));
  buildSide();
}
function buildSide() {
  const s = $('#side'); s.innerHTML = '';
  s.append(h('div', { class: 'head' }, h('strong', {}, L('מסננים', 'Filters')), h('button', { class: 'btn sm', onclick: () => { UI.F = H.newF(); syncSearchControls(); renderSearch(); } }, L('איפוס הכול', 'Reset all'))));
  const facet = (title, id, field, values, labelFn) => {
    s.append(h('h3', {}, title));
    const box = h('div', { id: 'f-' + id });
    for (const v of values) box.append(h('label', { class: 'fopt', 'data-v': v }, h('input', { type: 'checkbox', 'data-f': id, value: v, onchange: onFacet }), labelFn ? labelFn(v) : v, h('span', { class: 'n' })));
    s.append(box);
  };
  s.append(h('h3', {}, L('עיתון', 'Newspaper')));
  const pb = h('div', { id: 'f-paper' });
  for (const p of H.paperKeys) pb.append(h('label', { class: 'fopt', 'data-v': p }, h('input', { type: 'checkbox', 'data-f': 'paper', value: p, checked: true, onchange: onFacet }), h('i', { class: 'dot', style: { background: H.pcol(p) } }), H.pname(p), h('span', { class: 'n' })));
  s.append(pb);
  s.append(h('h3', {}, L('תקופה', 'Period')), h('div', { class: 'two' },
    h('input', { type: 'date', id: 'from', 'aria-label': L('מתאריך', 'From date'), min: H.minD, max: H.maxD, onchange: e => { UI.F.from = e.target.value; renderSearch(); } }),
    h('input', { type: 'date', id: 'to', 'aria-label': L('עד תאריך', 'To date'), min: H.minD, max: H.maxD, onchange: e => { UI.F.to = e.target.value; renderSearch(); } })));
  const cnt = {}; for (const a of H.A) cnt[a.g] = (cnt[a.g] || 0) + 1;
  facet(L('סוגה', 'Genre'), 'genre', 'g', Object.keys(cnt).filter(Boolean).sort((a, b) => cnt[b] - cnt[a]), H.tv);
  facet(L('מרכזיות המונח בכתבה', 'Centrality of the term in the article'), 'cen', 'm', H.CEN.filter(c => H.A.some(a => a.m === c)), H.tv);
  facet(L('רלוונטיות למחקר', 'Relevance for research'), 'rel', 'r', H.REL.filter(c => H.A.some(a => a.r === c)), H.tv);
  s.append(h('h3', {}, L('נושא-על', 'Main theme')));
  const ts = h('select', { id: 'f-th', 'aria-label': L('נושא-על', 'Main theme'), onchange: e => { UI.F.th = e.target.value; renderSearch(); } }, h('option', { value: '' }, L('כל הנושאים', 'All themes')), H.meta.themes.map(t => h('option', { value: t.k }, H.themeName[t.k])));
  s.append(ts, h('p', { class: 'small muted', style: { marginTop: '6px' } }, L('ענפי השורש של אוצר המילים המבוקר. לבחירת נושא מפורט יותר הקלידו את שמו בתיבת החיפוש.', 'The root branches of the controlled vocabulary. To choose a more specific topic, type its name in the search box.')));
  s.append(h('h3', {}, L('מדינה / אזור', 'Country / region')));
  s.append(h('select', { id: 'f-cn', 'aria-label': L('מדינה', 'Country'), onchange: e => { UI.F.cn = e.target.value; renderSearch(); } }, h('option', { value: '' }, L('כל המדינות', 'All countries')), H.countries.map(c => h('option', { value: c.k }, c.h))));
  const cnote = H.cfgT(H.cfg, 'country_note'), hnote = H.cfgT(H.cfg, 'hierarchy_note');
  s.append(h('p', { class: 'small muted', style: { marginTop: '6px' } }, L('נגזר מהמקומות שבכתבה', 'Derived from the places in the article') + (cnote ? ': ' + cnote : '') + '.'));
  s.append(h('h3', {}, L('היררכיה', 'Hierarchy')));
  s.append(h('label', { class: 'fopt' }, h('input', { type: 'checkbox', id: 'f-deep', checked: true, onchange: e => { UI.F.deep = e.target.checked ? 1 : 0; renderSearch(); } }), L('ישות כוללת את תתי-הישויות שלה', 'An entity includes its sub-entities')));
  s.append(h('p', { class: 'small muted' }, (hnote ? L('למשל: ', 'For example: ') + hnote : L('חיפוש לפי ישות כולל את תתי-הישויות שלה.', 'Searching by an entity includes its sub-entities.'))));
}
function onFacet(e) {
  const f = e.target.dataset.f, v = e.target.value, F = UI.F, set = f === 'paper' ? F.papers : F[f];
  e.target.checked ? set.add(v) : set.delete(v);
  UI.shown = 30; renderSearch();
}
function syncSearchControls() {
  const F = UI.F;
  $('#q').value = F.q; $('#scope').value = F.scope; $('#mode').value = F.mode; $('#from').value = F.from; $('#to').value = F.to; $('#f-th').value = F.th; $('#f-cn').value = F.cn || ''; $('#f-deep').checked = F.deep !== 0;
  $$('#side input[type=checkbox][data-f]').forEach(c => { const f = c.dataset.f; c.checked = f === 'paper' ? F.papers.has(c.value) : F[f].has(c.value); });
  $('#sort').value = UI.sort;
}
function updateFacets() {
  const F = UI.F;
  const upd = (id, field, skip, multi) => {
    const arts = H.filter(F, skip), c = {};
    for (const a of arts) { const vals = multi ? a[field] : [a[field]]; for (const v of vals) c[v] = (c[v] || 0) + 1; }
    $$('#f-' + id + ' .fopt').forEach(l => { const n = c[l.dataset.v] || 0; $('.n', l).textContent = nf(n); l.classList.toggle('zero', !n); });
  };
  upd('paper', 'p', 'paper'); upd('genre', 'g', 'genre'); upd('cen', 'm', 'cen'); upd('rel', 'r', 'rel');
  const arts = H.filter(F, 'th'), c = {}; for (const a of arts) for (const t of a.th) c[t] = (c[t] || 0) + 1;
  $$('#f-th option').forEach(o => { if (!o.value) return; o.textContent = H.themeName[o.value] + ` (${nf(c[o.value] || 0)})`; });
  const ac = H.filter(F, 'cn'), cc = {}; for (const a of ac) for (const t of a.cn) cc[t] = (cc[t] || 0) + 1;
  $$('#f-cn option').forEach(o => { if (!o.value) return; o.textContent = H.label(o.value) + ` (${nf(cc[o.value] || 0)})`; });
}
async function renderSearch() {
  const F = UI.F;
  if (F.scope === 'ocr' && toks(F.q).length && !H.ocrN) {
    $('#rescount').textContent = L('מכין אינדקס של הטקסט ביידיש… (פעם אחת, כמה שניות)', 'Indexing the Yiddish text… (once, a few seconds)');
    try { await H.ensureOcrNorm(p => { $('#resdetail').textContent = Math.round(p * 100) + '%'; }); } catch (e) { $('#rescount').textContent = L('שגיאה בטעינת ocr.json', 'Error loading ocr.json'); return; }
  }
  UI.res = H.filter(F).sort(H.sorters[UI.sort]);
  updateFacets(); renderActive(); renderMini(); renderResults(true);
  $('#rescount').textContent = `${nf(UI.res.length)} ${L('כתבות', 'articles')}` + (UI.res.length !== H.A.length ? ` ${L('מתוך', 'of')} ${nf(H.A.length)}` : '');
  const byP = H.paperKeys.map(p => `${H.pname(p)}: ${nf(UI.res.filter(a => a.p === p).length)}`).join(' · ');
  $('#resdetail').textContent = byP;
}
function renderActive() {
  const F = UI.F, bar = $('#activebar'); bar.innerHTML = '';
  const add = (label, fn) => bar.append(h('span', { class: 'chip f' }, label, h('button', { 'aria-label': L('הסרה', 'Remove'), onclick: () => { fn(); syncSearchControls(); renderSearch(); } }, '×')));
  if (toks(F.q).length) add(L('טקסט: ', 'Text: ') + F.q, () => F.q = '');
  F.ents.forEach((e, i) => add(entLabel(e), () => F.ents.splice(i, 1)));
  if (F.th) add(L('נושא-על: ', 'Main theme: ') + H.themeName[F.th], () => F.th = '');
  if (F.cn) add(L('מדינה: ', 'Country: ') + H.label(F.cn), () => F.cn = '');
  if (F.pt) add(L('נושא ראשי: ', 'Primary theme: ') + H.themeName[F.pt], () => F.pt = '');
  if (F.jw) add(L('הקשר יהודי (היוריסטי)', 'Jewish context (heuristic)'), () => F.jw = 0);
  if (F.from || F.to) add(`${L('תקופה', 'Period')}: ${F.from ? fmtDate(F.from) : '…'} – ${F.to ? fmtDate(F.to) : '…'}`, () => { F.from = ''; F.to = ''; });
  $('#rangecap').innerHTML = (F.from || F.to) ? ltr(`${F.from || H.minD} → ${F.to || H.maxD}`) : '';
}
function renderMini() {
  const F2 = { ...UI.F, from: '', to: '' }, arts = H.filter(F2), host = $('#mini');
  const buckets = allBuckets('month'), idx = new Map(buckets.map((k, i) => [k, i]));
  const cell = buckets.map(() => ({}));
  for (const a of arts) { const i = idx.get(a.d.slice(0, 7)); if (i != null) (cell[i][a.p] = cell[i][a.p] || []).push(a); }
  const series = H.paperKeys.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p) }));
  const B = H.timeBars(host, { buckets, series, gran: 'month', height: 54, aria: L('התפלגות בזמן', 'Distribution over time'), cell: (bi, si) => cell[bi][series[si].key] || [] });
  const svg = B.svg; const sel = S('rect', { y: B.m.t, height: B.Ht, fill: '#00a9d4', 'fill-opacity': .22, stroke: '#00a9d4', style: 'pointer-events:none' }); svg.append(sel);
  const showSel = (i0, i1) => { sel.setAttribute('x', B.m.l + Math.min(i0, i1) * B.bw); sel.setAttribute('width', (Math.abs(i1 - i0) + 1) * B.bw); sel.style.display = ''; };
  sel.style.display = 'none';
  if (UI.F.from || UI.F.to) {
    const f = UI.F.from ? buckets.findIndex(k => k >= UI.F.from.slice(0, 7)) : 0; let t = UI.F.to ? buckets.map(k => k <= UI.F.to.slice(0, 7)).lastIndexOf(true) : buckets.length - 1;
    if (f >= 0 && t >= f) showSel(f, t);
  }
  const ix = e => { const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) * (B.W / r.width); return Math.max(0, Math.min(buckets.length - 1, Math.floor((x - B.m.l) / B.bw))); };
  let start = null;
  svg.addEventListener('pointerdown', e => { start = ix(e); svg.setPointerCapture(e.pointerId); showSel(start, start); });
  svg.addEventListener('pointermove', e => { if (start != null) showSel(start, ix(e)); });
  svg.addEventListener('pointerup', e => {
    if (start == null) return; const end = ix(e), a = Math.min(start, end), b = Math.max(start, end); start = null;
    UI.F.from = buckets[a] + '-01'; UI.F.to = monthEnd(buckets[b]); syncSearchControls(); renderSearch();
  });
}
function renderResults(reset) {
  const res = UI.res, box = $('#results'); if (reset) { UI.shown = 30; box.innerHTML = ''; }
  const tk = UI.F.scope === 'ocr' ? [] : toks(UI.F.q);
  const from = reset ? 0 : box.children.length;
  box.append(...res.slice(from, UI.shown).map(a => H.card(a, { tokens: tk, list: res })));
  if (!res.length) box.append(h('div', { class: 'panel muted' }, L('לא נמצאו כתבות. נסו להסיר מסנן, להרחיב את התקופה או לשנות את אופן ההתאמה.', 'No articles found. Try removing a filter, widening the period or changing the match mode.')));
  $('#moreBtn').classList.toggle('hide', res.length <= UI.shown);
  $('#moreBtn').textContent = L('הצג עוד', 'Show more') + ` (${nf(res.length - UI.shown)})`;
}
function renderStats() {
  const c = Object.keys(H.TYPES).map(t => H.idx[t].size);
  $('#stats').innerHTML = `<div class="stat"><strong>${nf(H.A.length)}</strong><span>${L('כתבות מנותחות', 'Analysed articles')}</span></div><div class="stat"><strong>${H.paperKeys.length}</strong><span>${L('עיתונים', 'Newspapers')}</span></div><div class="stat"><strong>${ltr(H.minD.slice(0, 4) + '–' + H.maxD.slice(0, 4))}</strong><span>${L('טווח שנים', 'Years')}</span></div><div class="stat"><strong>${nf(H.idx.pl.size + H.idx.ppl.size + H.idx.org.size)}</strong><span>${L('מקומות, אישים וארגונים', 'Places, people and organizations')}</span></div>`;
}

/* ---------- לשונית ציר זמן והשוואה ---------- */
H.subjPred = s => {
  if (s.kind === 'ent') return a => H.has(a, s);
  if (s.kind === 'theme') return a => a.th.includes(s.key);
  if (s.kind === 'pt') return a => a.pt === s.key;
  if (s.kind === 'jw') return a => !!a.jw;
  const t = toks(s.q); return a => t.length && t.every(x => a._all.includes(x));
};
H.subjLabel = s => s.kind === 'ent' ? entLabel(s) : s.kind === 'theme' ? L('נושא-על: ', 'Main theme: ') + H.themeName[s.key] : s.kind === 'pt' ? L('נושא ראשי: ', 'Primary theme: ') + H.themeName[s.key] : s.kind === 'jw' ? L('הקשר יהודי (היוריסטי)', 'Jewish context (heuristic)') : L('טקסט: ', 'Text: ') + s.q;
H.subjFilter = s => s.kind === 'ent' ? { ents: [{ type: s.type, key: s.key }] } : s.kind === 'theme' ? { th: s.key } : s.kind === 'pt' ? { pt: s.key } : s.kind === 'jw' ? { jw: 1 } : { q: s.q };

function buildTimeline() {
  const v = $('#view-timeline'); v.innerHTML = '';
  UI.tl = UI.tl || { subj: H.defaultSubject(), gran: 'quarter', measure: 'count', view: 'lanes', events: true, papers: new Set(H.paperKeys), sel: null, shown: 25 };
  v.append(h('div', { class: 'hero' }, h('div', {}, h('h2', {}, L('ציר זמן והשוואה בין עיתונים', 'Timeline and comparison between newspapers')), h('p', {}, L('בחרו נושא, אדם, מקום, ארגון או קבוצה, וראו מתי כל עיתון עסק בהם. לחיצה על עמודה בוחרת תקופה, ומתחת מוצגות הכתבות של העיתונים זו לצד זו לאותה תקופה.', 'Choose a topic, person, place, organization or group, and see when each newspaper dealt with it. Clicking a bar selects a period, and the newspapers\' articles for that period are shown side by side below.')))));
  const T = UI.tl;
  const inp = h('input', { type: 'text', id: 'tlq', placeholder: L('חיפשו נושא, מקום, אדם, ארגון… (או טקסט חופשי עם Enter)', 'Search for a topic, place, person, organization… (or free text with Enter)'), autocomplete: 'off', 'aria-label': L('נושא להשוואה', 'Subject to compare') });
  const wrap = h('div', { style: { position: 'relative' } }, inp);
  const mk = (name, opts, key) => h('div', {}, h('label', {}, name), h('div', { class: 'seg', role: 'group' }, opts.map(([k, l]) => h('button', { type: 'button', class: T[key] === k ? 'on' : '', onclick: () => { T[key] = k; if (key === 'measure' && k === 'share') T.view = 'lines'; if (key === 'view' && k === 'lanes') T.measure = 'count'; T.sel = null; buildTimeline(); } }, l))));
  v.append(h('div', { class: 'panel' }, h('div', { class: 'ctrl' },
    h('div', {}, h('label', {}, L('נושא להשוואה', 'Subject to compare')), wrap),
    mk(L('פירוט זמן', 'Time resolution'), [['month', L('חודש', 'Month')], ['quarter', L('רבעון', 'Quarter')], ['year', L('שנה', 'Year')]], 'gran'),
    mk(L('מדד', 'Measure'), [['count', L('מספר כתבות', 'Article count')], ['share', L('% מהדגימה', '% of sample')]], 'measure'),
    mk(L('תצוגה', 'View'), [['lanes', L('נתיבים', 'Lanes')], ['lines', L('קווים', 'Lines')]], 'view')),
    h('div', { class: 'chips', id: 'tlsubj', style: { marginTop: '12px', alignItems: 'center' } }),
    h('div', { style: { display: 'flex', gap: '16px', flexWrap: 'wrap', marginTop: '10px', alignItems: 'center' } },
      H.paperKeys.map(p => h('label', { class: 'fopt' }, h('input', { type: 'checkbox', checked: T.papers.has(p), onchange: e => { e.target.checked ? T.papers.add(p) : T.papers.delete(p); drawTL(); } }), h('i', { class: 'dot', style: { background: H.pcol(p) } }), H.pname(p))),
      h('label', { class: 'fopt' }, h('input', { type: 'checkbox', checked: T.events, onchange: e => { T.events = e.target.checked; drawTL(); } }), L('אירועי רקע', 'Background events')))));
  v.append(h('div', { class: 'panel tlchart', id: 'tlchart', style: { marginTop: '16px' } }), h('div', { id: 'tlnote' }), h('div', { id: 'tlcols' }));
  H.attachSuggest(inp, () => 'all', it => { inp.value = ''; T.subj = it.kind === 'theme' ? { kind: 'theme', key: it.key } : { kind: 'ent', type: it.type, key: it.key }; T.sel = null; drawTL(); }, wrap);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && inp.value.trim()) { T.subj = { kind: 'text', q: inp.value.trim() }; T.sel = null; inp.value = ''; drawTL(); } });
  drawTL();
}
function drawTL() {
  const T = UI.tl, pred = H.subjPred(T.subj), papers = H.paperKeys.filter(p => T.papers.has(p));
  const chips = $('#tlsubj'); chips.innerHTML = '';
  chips.append(h('span', { class: 'chip f' }, H.subjLabel(T.subj)), h('button', { class: 'btn sm', onclick: () => H.applyFilter(H.subjFilter(T.subj)) }, L('פתח בחיפוש', 'Open in search')));
  const buckets = allBuckets(T.gran), idx = new Map(buckets.map((k, i) => [k, i]));
  const hit = H.A.filter(a => T.papers.has(a.p) && pred(a));
  const per = {}; for (const p of papers) per[p] = buckets.map(() => []);
  for (const a of hit) { const i = idx.get(bucketKey(a.d, T.gran)); if (i != null) per[a.p][i].push(a); }
  const allP = {}; for (const p of papers) allP[p] = buckets.map(() => 0);
  for (const a of H.A) if (T.papers.has(a.p)) { const i = idx.get(bucketKey(a.d, T.gran)); if (i != null) allP[a.p][i]++; }
  const host = $('#tlchart'); host.innerHTML = '';
  const onSel = (k) => { T.sel = T.sel === k ? null : k; drawTL(); setTimeout(() => $('#tlcols') && $('#tlcols').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50); };
  if (!hit.length) host.append(h('p', { class: 'muted' }, L('אין כתבות לנושא זה בעיתונים שנבחרו.', 'No articles on this subject in the selected newspapers.')));
  else if (T.view === 'lanes') {
    const ymax = Math.max(1, ...papers.flatMap(p => per[p].map(x => x.length)));
    for (const p of papers) {
      const lane = h('div', { class: 'lane' }, h('div', { class: 'ln' }, h('i', { class: 'dot', style: { background: H.pcol(p) } }), `${H.pname(p)} · ${nf(per[p].flat().length)} ${L('כתבות', 'articles')}`, h('span', { class: 'muted small', style: { fontWeight: 400 }, html: L('בדגימה: ', 'In sample: ') + ltr(H.paperRange[p][0].slice(0, 7) + ' – ' + H.paperRange[p][1].slice(0, 7)) })));
      const ch = h('div'); lane.append(ch); host.append(lane);
      H.timeBars(ch, { buckets, gran: T.gran, height: 84, ymax, range: H.paperRange[p], events: T.events && p === papers[0], sel: T.sel, series: [{ key: p, label: H.pname(p), color: H.pcol(p) }], cell: bi => per[p][bi], aria: L('ציר זמן ', 'Timeline ') + H.pname(p), onClick: (arts, k) => onSel(k) });
    }
  } else {
    const share = T.measure === 'share';
    const inR = (k, p) => { const [f, t] = bucketRange(k); return !(t < H.paperRange[p][0] || f > H.paperRange[p][1]); };
    const series = papers.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p), vals: buckets.map((k, i) => !inR(k, p) ? null : share ? (allP[p][i] ? per[p][i].length / allP[p][i] * 100 : 0) : per[p][i].length) }));
    const ch = h('div'); host.append(ch);
    H.lineChart(ch, { buckets, gran: T.gran, height: 240, series, events: T.events, sel: T.sel, aria: L('השוואת עיתונים', 'Newspaper comparison'), fmt: (v, s, i) => share ? `${Math.round(v * 10) / 10}% (${per[s.key][i].length} ${L('מתוך', 'of')} ${allP[s.key][i]})` : nf(v), onClick: (s, i) => onSel(buckets[i]) });
    host.prepend(h('div', { class: 'legend' }, series.map(s => h('span', {}, h('i', { class: 'dot', style: { background: s.color } }), s.label)), share ? h('span', { class: 'muted' }, L('אחוז הכתבות בנושא מתוך כלל הכתבות של העיתון בדגימה באותו פרק זמן. בפרקים עם מעט כתבות האחוזים תנודתיים.', 'Percentage of articles on the subject out of all the newspaper\'s articles in the sample for the same period. In periods with few articles the percentages fluctuate.')) : null));
  }
  const note = $('#tlnote'); note.innerHTML = '';
  const cnote = H.cfgT(H.cfg, 'collection_note');
  note.append(h('div', { class: 'note' }, L('האזורים האפורים בגרף הם תקופות שמחוץ לטווח הכתבות שנאספו מכל עיתון, ולא תקופות שבהן העיתון שתק. ' + 'שימו לב: הדגימה נאספה לפי מונחי חיפוש שונים בכל עיתון', 'The grey areas in the chart are periods outside the range of articles collected from each newspaper, not periods in which the newspaper was silent. ' + 'Note: the sample was collected with different search terms in each newspaper') + (cnote ? ' (' + cnote + ')' : '') + L('. לכן נפח הכתבות הכולל אינו משקף את היקף הכיסוי של העיתון. ההשוואה תקפה בעיקר לנושאים שמופיעים בכמה עיתונות, ולמגמות ולא לסכומים מוחלטים.', '. The total volume of articles therefore does not reflect the extent of the newspaper\'s coverage. The comparison is valid mainly for subjects that appear in several newspapers, and for trends rather than absolute totals.')));
  // עמודות
  const cols = $('#tlcols'); cols.innerHTML = '';
  const rng = T.sel ? bucketRange(T.sel) : null;
  const info = h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', marginTop: '18px', flexWrap: 'wrap' } },
    h('strong', {}, T.sel ? L('הכתבות בתקופה: ', 'Articles in the period: ') + bucketLabel(T.sel) : L('כל הכתבות בנושא, לפי עיתון', 'All articles on the subject, by newspaper')),
    T.sel ? h('button', { class: 'btn sm', onclick: () => { T.sel = null; drawTL(); } }, L('נקה בחירה ×', 'Clear selection ×')) : h('span', { class: 'muted small' }, L('לחצו על עמודה בגרף כדי לבחור תקופה', 'Click a bar in the chart to select a period')),
    h('button', { class: 'btn sm', onclick: () => H.artsCSV(hit.filter(a => !rng || (a.d >= rng[0] && a.d <= rng[1])), 'timeline') }, L('הורדת CSV', 'Download CSV')));
  const grid = h('div', { class: 'cols' });
  for (const p of papers) {
    const list = hit.filter(a => a.p === p && (!rng || (a.d >= rng[0] && a.d <= rng[1]))).sort(H.sorters.dateAsc);
    const col = h('div', { style: { '--pc': H.pcol(p) } }, h('div', { class: 'colh' }, h('i', { class: 'dot', style: { background: H.pcol(p) } }), H.pname(p), h('span', { class: 'muted small' }, nf(list.length) + L(' כתבות', ' articles'))));
    list.slice(0, T.shown).forEach(a => col.append(H.card(a, { compact: true, list })));
    if (list.length > T.shown) col.append(h('button', { class: 'btn more', onclick: () => H.openList({ title: `${H.pname(p)} · ${H.subjLabel(T.subj)}`, arts: list, filter: { ...H.subjFilter(T.subj), papers: [p] } }) }, L(`כל ${nf(list.length)} הכתבות במגירה`, `All ${nf(list.length)} articles in the drawer`)));
    if (!list.length) col.append(h('p', { class: 'muted small' }, L('אין כתבות.', 'No articles.')));
    grid.append(col);
  }
  cols.append(info, grid);
}

/* ---------- לשונית ישויות ---------- */
function buildEntities() {
  const v = $('#view-entities'); v.innerHTML = '';
  const E = UI.ent;
  const hshort = H.cfgT(H.cfg, 'hierarchy_short');
  v.append(h('div', { class: 'hero' }, h('div', {}, h('h2', {}, L('ישויות', 'Entities')), h('p', {}, L('מאגר הידע: נושאים ואירועים מאוצר מילים מבוקר, ואנשים, מקומות, ארגונים וקבוצות שאוחדו מכל הכתיבים ושויכו לוויקידאטה. ספירת הכתבות כוללת תתי-ישויות', 'The knowledge base: topics and events from a controlled vocabulary, and people, places, organizations and groups merged from all their spellings and linked to Wikidata. Article counts include sub-entities') + (hshort ? ' (' + hshort + ')' : '') + L('. בחרו ישות לראות תיאור, קשרים, התפלגות בין העיתונים ובזמן, ואילו ישויות מופיעות לצידה.', '. Select an entity to see its description, relations, distribution across newspapers and over time, and which entities appear alongside it.')))));
  const tabs = h('div', { class: 'etabs' }, Object.entries(H.TYPES).map(([k, l]) => h('button', { class: E.type === k ? 'on' : '', onclick: () => { E.type = k; E.sel = null; E.shown = 120; buildEntities(); } }, `${l} (${nf(H.idx[k].size)})`)));
  const q = h('input', { type: 'search', placeholder: L('סינון הרשימה: עברית, יידיש או אנגלית…', 'Filter the list: Hebrew, Yiddish or English…'), value: E.q, 'aria-label': L('סינון רשימת ישויות', 'Filter the entity list'), style: { padding: '9px 12px', border: '1px solid var(--line)', borderRadius: '9px', minWidth: '260px' } });
  q.addEventListener('input', () => { E.q = q.value; E.shown = 120; drawEntTable(); });
  const left = h('div', {}, tabs, h('div', { style: { margin: '0 0 10px' } }, q), h('div', { class: 'panel', style: { padding: 0, overflow: 'hidden' }, id: 'etbl' }));
  const right = h('div', { class: 'detail panel', id: 'edetail' }, h('p', { class: 'muted' }, L('בחרו ישות מהרשימה.', 'Select an entity from the list.')));
  /* תצוגות: רשימה, מפה, ענן מילים */
  E.view = E.view || 'list';
  const views = [['list', L('רשימה וכרטיס ישות', 'List and entity card')], ['map', L('מפת מקומות', 'Map of places')], ['cloud', L('ענן מילים', 'Word cloud')]];
  v.append(h('div', { class: 'seg xpviews', role: 'tablist', 'aria-label': L('תצוגה', 'View') }, views.map(([k, l]) => h('button', { class: E.view === k ? 'on' : '', role: 'tab', 'aria-selected': E.view === k, onclick: () => { E.view = k; buildEntities(); } }, l))));
  if (E.view === 'map') { const host = h('div', { class: 'panel xphost' }); v.append(host); H.xpMap(host); return; }
  if (E.view === 'cloud') { const host = h('div', { class: 'panel xphost' }); v.append(host); setTimeout(() => H.xpCloud(host), 0); return; }
  v.append(h('div', { class: 'elayout' }, left, right));
  drawEntTable(); if (E.sel) drawEntDetail();
}
function drawEntTable() {
  const E = UI.ent, n = norm(E.q);
  let list = [...H.idx[E.type].values()].sort((a, b) => b.count - a.count || a.h.localeCompare(b.h, H.lang));
  if (n) list = list.filter(e => e._n.includes(n));
  const host = $('#etbl'); host.innerHTML = '';
  const tb = h('table', { class: 'etable' }, h('thead', {}, h('tr', {}, h('th', {}, L('שם', 'Name')), h('th', {}, L('כתבות', 'Articles')), h('th', {}, L('עיתונים', 'Newspapers')), h('th', {}, L('טווח', 'Range')), h('th', {}, L('לפי שנה', 'By year')))));
  const body = h('tbody');
  for (const e of list.slice(0, E.shown)) {
    const tr = h('tr', { class: E.sel === e.key ? 'sel' : '', tabindex: 0, onclick: () => { E.sel = e.key; $$('#etbl tr.sel').forEach(x => x.classList.remove('sel')); tr.classList.add('sel'); drawEntDetail(); }, onkeydown: ev => { if (ev.key === 'Enter') tr.click(); } });
    const stk = h('div', { class: 'stk', title: H.paperKeys.map(p => H.pname(p) + ': ' + (e.papers[p] || 0)).join(' · ') }, H.paperKeys.map(p => e.papers[p] ? h('i', { style: { width: (e.papers[p] / e.count * 100) + '%', background: H.pcol(p) } }) : null));
    const par = (e.info && e.info.up || [])[0];
    tr.append(h('td', {}, h('div', {}, e.h), par ? h('div', { class: 'y small' }, H.label(par) + ' ›') : (e.y[0] ? h('div', { class: 'y' }, e.y[0]) : null)), h('td', {}, nf(e.count)), h('td', {}, stk),
      h('td', { class: 'small muted', html: ltr(e.first.slice(0, 4) === e.last.slice(0, 4) ? e.first.slice(0, 4) : e.first.slice(0, 4) + '–' + e.last.slice(0, 4)) }),
      h('td', { html: H.spark(H.years.map(y => e.byYear[y] || 0)) }));
    body.append(tr);
  }
  tb.append(body); host.append(tb);
  if (list.length > E.shown) host.append(h('button', { class: 'btn more', onclick: () => { E.shown += 150; drawEntTable(); } }, L('הצג עוד', 'Show more') + ` (${nf(list.length - E.shown)})`));
  if (!list.length) host.append(h('p', { class: 'muted', style: { padding: '14px' } }, L('לא נמצאו ישויות.', 'No entities found.')));
}
function drawEntDetail() {
  const E = UI.ent, e = H.entity(E.type, E.sel), box = $('#edetail'); if (!e) return;
  box.innerHTML = '';
  box.append(h('div', { class: 'chips', style: { marginBottom: '6px' } }, h('span', { class: 'tag' }, H.TYPE1[E.type]), H.anc(e.key).slice().reverse().filter(x => H.typeOf(x) === E.type || E.type === 'ev').map(x => h('button', { class: 'chip sm', onclick: () => H.showEntity(H.typeOf(x), x) }, H.label(x) + ' ›'))), h('h3', {}, e.h), e.y.length ? h('div', { class: 'muted', style: { fontFamily: 'var(--serif)', fontSize: '16px' } }, e.y.join(' · ')) : '');
  box.append(kbPanel(e));
  box.append(h('div', { class: 'kv' }, h('div', {}, h('b', {}, nf(e.count)), e.direct !== e.count ? L(`כתבות (${nf(e.direct)} ישירות)`, `articles (${nf(e.direct)} direct)`) : L('כתבות', 'articles')), h('div', {}, h('b', {}, fmtDate(e.first)), L('הופעה ראשונה', 'First appearance')), h('div', {}, h('b', {}, fmtDate(e.last)), L('הופעה אחרונה', 'Last appearance')), H.paperKeys.filter(p => e.papers[p]).map(p => h('div', {}, h('b', { style: { color: H.pcol(p) } }, nf(e.papers[p])), H.pname(p)))));
  box.append(h('div', { class: 'chips', style: { marginBottom: '10px' } },
    h('button', { class: 'btn sm pri', onclick: () => H.addEnt(E.type, e.key) }, L('פתח בחיפוש', 'Open in search')),
    h('button', { class: 'btn sm', onclick: () => { UI.tl.subj = { kind: 'ent', type: E.type, key: e.key }; UI.tl.sel = null; H.showTab('timeline'); } }, L('השוואה בין עיתונים', 'Compare newspapers')),
    h('button', { class: 'btn sm', onclick: () => H.openList({ title: e.h, arts: e.arts, filter: { ents: [{ type: E.type, key: e.key }] } }) }, L(`כל ${nf(e.count)} הכתבות`, `All ${nf(e.count)} articles`))));
  const ch = h('div'); box.append(ch);
  const buckets = allBuckets('quarter'), idx = new Map(buckets.map((k, i) => [k, i])), cell = buckets.map(() => ({}));
  for (const a of e.arts) { const i = idx.get(bucketKey(a.d, 'quarter')); (cell[i][a.p] = cell[i][a.p] || []).push(a); }
  const series = H.paperKeys.map(p => ({ key: p, label: H.pname(p), color: H.pcol(p) }));
  setTimeout(() => H.timeBars(ch, { buckets, series, gran: 'quarter', height: 110, aria: L('התפלגות בזמן', 'Distribution over time'), cell: (bi, si) => cell[bi][series[si].key] || [], onClick: (arts, k) => H.openList({ title: `${e.h} · ${bucketLabel(k)}`, arts }) }), 0);
  for (const t of Object.keys(H.TYPES)) {
    const c = new Map(); for (const a of e.arts) for (const k of a['k_' + t]) { if (k === e.key || H.anc(k).includes(e.key)) continue; c.set(k, (c.get(k) || 0) + 1); }
    const top = [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10); if (!top.length) continue;
    box.append(h('div', { class: 'etype' }, h('b', {}, L('מופיעים לצידה: ', 'Appearing alongside: ') + H.TYPES[t]), h('div', { class: 'chips' }, top.map(([k, n]) => {
      const o = H.entity(t, k) || { h: H.label(k) };
      return h('button', { class: 'chip t-' + t, title: L('הכתבות שבהן שתיהן מופיעות', 'Articles in which both appear'), onclick: () => H.openList({ title: `${e.h} + ${o.h}`, arts: e.arts.filter(a => a['k_' + t].includes(k)), filter: { ents: [{ type: E.type, key: e.key }, { type: t, key: k }] } }) }, o ? o.h : H.label(k), h('span', { class: 'muted' }, nf(n)));
    }))));
  }
}

/* פאנל מאגר הידע: תיאור, ויקידאטה, קשרים */
const MONTHS_ISO = d => d && /^\d{4}-\d{2}-\d{2}/.test(d) ? fmtDate(d.slice(0, 10)) : d && d.slice(0, 4);
function kbPanel(e) {
  const i = e.info || {}, box = h('div', { class: 'kb' });
  const facts = [];
  if (H.lang === 'en') { // באנגלית: התפקיד והתיאור באנגלית (k) כשהמקור בעברית
    const d = H.edesc(i);
    if (i.ro && !H.isHeb(i.ro)) facts.push(i.ro); else if (i.ro && i.k && i.k !== d) facts.push(i.k);
    if (d) facts.push(d);
  } else {
    if (i.ro) facts.push(i.ro);
    if (i.ds) facts.push(i.ds);
  }
  if (i.sc) facts.push(i.sc);
  const life = i.b || i.x ? `${MONTHS_ISO(i.b) || '?'} – ${MONTHS_ISO(i.x) || '?'}` : (i.dt ? MONTHS_ISO(i.dt) + (i.de ? ' – ' + MONTHS_ISO(i.de) : '') : (i.st ? MONTHS_ISO(i.st) + (i.en_ ? ' – ' + MONTHS_ISO(i.en_) : '') : ''));
  if (life) facts.push(life);
  if (H.lang === 'en') { // תיאורים שאין להם גרסה באנגלית מוצגים בנפרד, מימין לשמאל
    const enF = facts.filter(x => !H.isHeb(x)), heF = facts.filter(x => H.isHeb(x));
    if (enF.length) box.append(h('p', { class: 'small' }, enF.join(' · ')));
    if (heF.length) box.append(h('p', { class: 'small', ...H.heAttrs }, heF.join(' · ')));
  } else if (facts.length) box.append(h('p', { class: 'small' }, facts.join(' · ')));
  if (i.img) box.append(h('img', { class: 'kbimg', loading: 'lazy', alt: e.h, src: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(i.img) + '?width=240' }));
  const links = [];
  const wHe = i.wh ? h('a', { href: 'https://he.wikipedia.org/wiki/' + encodeURIComponent(i.wh), target: '_blank', rel: 'noopener' }, L('ויקיפדיה ↗', 'Hebrew Wikipedia ↗')) : null;
  const wEn = i.we ? h('a', { href: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(i.we), target: '_blank', rel: 'noopener' }, 'Wikipedia ↗') : null;
  links.push(...L([wHe, wEn], [wEn, wHe]).filter(Boolean)); // באנגלית: הערך האנגלי קודם
  if (i.wy) links.push(h('a', { href: 'https://yi.wikipedia.org/wiki/' + encodeURIComponent(i.wy), target: '_blank', rel: 'noopener' }, L('וויקיפעדיע ↗', 'Yiddish Wikipedia ↗')));
  if (i.q) links.push(h('a', { href: 'https://www.wikidata.org/wiki/' + i.q, target: '_blank', rel: 'noopener' }, L('ויקידאטה ', 'Wikidata ') + i.q + ' ↗'));
  if (i.lat != null) links.push(h('a', { href: `https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lon}#map=8/${i.lat}/${i.lon}`, target: '_blank', rel: 'noopener' }, L('מפה ↗', 'Map ↗')));
  if (links.length) box.append(h('div', { class: 'chips small' }, links));
  if (i.a && i.a.length) box.append(h('p', { class: 'small muted' }, L('כתיבים בגיליון: ', 'Spellings in the sheet: '), h('span', H.heAttrs, i.a.slice(0, 14).join(' · '))));
  // קשרים
  const groups = new Map(), add = (lab, id) => { if (!groups.has(lab)) groups.set(lab, new Set()); groups.get(lab).add(id); };
  for (const [p, o] of H.relOut.get(e.key) || []) if (H.PRED[p] && H.info(o)) add(H.PRED[p][0], o);
  for (const [p, s2] of H.relIn.get(e.key) || []) if (H.PRED[p] && H.info(s2) && H.idx[H.typeOf(s2)].has(s2)) add(H.PRED[p][1], s2);
  for (const [lab, ids] of groups) {
    const list = [...ids].sort((a, b) => ((H.idx[H.typeOf(b)].get(b) || {}).count || 0) - ((H.idx[H.typeOf(a)].get(a) || {}).count || 0));
    box.append(h('div', { class: 'etype' }, h('b', {}, lab), h('div', { class: 'chips' }, list.slice(0, 24).map(x => { const n = (H.idx[H.typeOf(x)].get(x) || {}).count;
      return h('button', { class: 'chip t-' + H.typeOf(x), title: H.TYPE1[H.typeOf(x)] + L(' · לדף הישות', ' · go to the entity page'), onclick: () => H.showEntity(H.typeOf(x), x) }, H.label(x), n ? h('span', { class: 'muted' }, nf(n)) : null); }), list.length > 24 ? h('span', { class: 'muted small' }, L(`ועוד ${list.length - 24}`, `and ${list.length - 24} more`)) : null)));
  }
  return box;
}
H.showEntity = function (t, id) {
  UI.ent.type = t; UI.ent.sel = id; UI.ent.q = ''; UI.ent.view = 'list';
  if (!built.entities) { built.entities = 1; H.showTab('entities'); buildEntities(); } else { H.showTab('entities'); buildEntities(); }
};

/* ---------- על הנתונים ---------- */
function buildAbout() {
  const v = $('#view-about'); v.innerHTML = '';
  const cnt = p => H.A.filter(a => a.p === p).length;
  const rng = p => { const l = H.A.filter(a => a.p === p); return l[0].d.slice(0, 4) + '–' + l[l.length - 1].d.slice(0, 4); };
  const terms = p => [...new Set(H.A.filter(a => a.p === p).map(a => a.t.join('; ')))].join(' | ');
  const exEn = H.cfgT(H.cfg, 'examples') || {}, kb = H.meta.kb || {}, cmpEn = H.cfgT(H.cfg, 'compare_note');
  v.append(h('div', { class: 'prose', html: L(`
    <h2>על הנתונים ועל השיטה</h2>
    <p>האתר מציג ניתוח של כתבות מן העיתונות היידית ההיסטורית, שנאספו מן האתר של הספרייה הלאומית לפי מונחי חיפוש, ונותחו (סיכום, ישויות, נושאים, סוגה, מרכזיות המונח ורלוונטיות למחקר) על בסיס טקסט ה־OCR המתוקן. כל רשומה מקושרת לכתבה המקורית ולתמונות העמוד.</p>
    <h3>מה בדגימה</h3>
    <table><tr><th>עיתון</th><th>כתבות</th><th>שנים</th><th>מונחי איסוף</th></tr>
    ${H.paperKeys.map(p => `<tr><td>${esc(H.pname(p))}</td><td>${nf(cnt(p))}</td><td>${ltr(rng(p))}</td><td>${esc(terms(p))}</td></tr>`).join('')}</table>
    <div class="note"><b>חשוב לפרשנות:</b> מונחי האיסוף שונים בין העיתונים, ולכן ההבדלים בנפח בין עיתונים משקפים בעיקר את דגימת האיסוף ולא את חשיבות הנושא בעיתון. עדיף להשוות <i>מגמות</i> ו<i>הרכב</i> (אחוזים בתוך עיתון), ולהשוות בין עיתונים בנושאים שנאספו בכולם${H.cfg.compare_note ? ' (' + H.cfg.compare_note + ')' : ''}.</div>
    <h3>מה מחושב אוטומטית ומה בא מהגיליון</h3>
    <ul>
      <li><b>מן הגיליון, כפי שהוא:</b> עיתון, תאריך, קישור, סיכום, "מה נאמר על המונח", מרכזיות, סוגה, רלוונטיות, והטקסט ביידיש. רשימות הישויות והנושאים בגיליון הן נקודת המוצא למאגר הידע.</li>
      <li><b>מאגר ידע (${nf(H.meta.kb ? H.meta.kb.entities : 0)} ישויות, ${nf(H.meta.kb ? H.meta.kb.wikidata : 0)} מקושרות לוויקידאטה, ${nf(H.meta.kb ? H.meta.kb.relations : 0)} קשרים):</b> כל כתיב בגיליון ${(H.cfg.examples || {}).forms ? '(' + H.cfg.examples.forms + ')' : ''} שויך לישות אחת עם מזהה קבוע. כינויים עמומים כמו "הסולטאן", "הקיסר" או "הפרלמנט" שויכו בכל כתבה לפי תאריכה והקשרה ${(H.cfg.examples || {}).ambiguous ? '(' + H.cfg.examples.ambiguous + ')' : ''}. השיוך נעשה בעזרת מודל שפה ונבדק מול ויקידאטה; הוא עשוי לטעות, וכל כתבה מציגה גם את הניסוח המקורי.</li>
      <li><b>נושאים ואירועים:</b> במקום אלפי ניסוחים חופשיים (כמעט כל ניסוח הופיע פעם אחת), הנושאים מוינו לאוצר מילים מבוקר והיררכי: נושאי-על, תתי-נושאים ואירועים מתוארכים${(H.cfg.examples || {}).topics ? ' (' + H.cfg.examples.topics + ')' : ''}. חיפוש לפי נושא כולל כברירת מחדל את כל תתי-הנושאים והאירועים שלו; אפשר לבטל זאת במסננים.</li>
      <li><b>אונטולוגיה:</b> הקשרים בין הישויות: מקום נמצא במקום, תת-נושא של, תת-קבוצה של, מדינה של אדם או ארגון, משתתפים ומקום של אירוע, וחברות בארגון. חלקם נקבעו במאגר וחלקם נגזרו מוויקידאטה. הם מוצגים בלשונית "ישויות".${(H.cfg.examples || {}).ontology ? ' למשל: ' + H.cfg.examples.ontology + '.' : ''}</li>
      <li><b>מדינה / אזור:</b> נגזר מהמקומות שבכתבה דרך היררכיית המקומות.</li>
      <li><b>"הקשר יהודי":</b> כתבה שבה קבוצות האוכלוסייה כוללות יהודים (או תת-קבוצה שלהם), או שנושאיה שייכים לנושאים יהודיים (רדיפות, קהילות, ציונות, הגירה). היוריסטיקה, לצורך מגמות בלבד.</li>
      <li><b>אירועי רקע בגרפים:</b> ידע היסטורי כללי, לא נגזר מן הגיליון, ומיועד לעזור בקריאת פסגות בגרפים.</li>
    </ul>
    <h3>חיפוש ביידיש</h3>
    <p>הנרמול מתעלם מניקוד ומסימני פּאַסאך/קאמץ, מאחד לִיגטורות (װ=וו, ײ=יי, ױ=וי) ואותיות סופיות. חיפוש בטקסט ביידיש עובד על ה־OCR המתוקן, וה־OCR עלול להכיל שיבושים; מילה שלא נמצאה אינה בהכרח לא קיימת.</p>
    <h3>תמונות</h3>
    <p>התמונות נטענות מתיקיית הכונן של המעבדה לפי מזהה הכתבה (שם התיקייה והקבצים). אם הקובץ אינו נגיש, או שאין תיקיה, מוצג הקישור לעמוד בספרייה הלאומית.</p>
    <h3>הורדות</h3>
    <p><button class="btn" id="dlAll">כל הכתבות כ־CSV</button> <a class="btn" href="${H.base}data.json" download>data.json</a></p>
    <h3>עדכון הנתונים</h3>
    <p>כשהגיליון גדל: מורידים אותו כ־xlsx או csv, מריצים <code>python tools/build_dataset.py ${esc(H.dsId)} analysis.xlsx</code>, ומעלים את התיקייה <code>${esc(H.base)}</code> לריפוזיטורי. כתיבים חדשים שאינם במאגר מסומנים במסגרת מקווקוות עד שישויכו (ראו <code>kb/README.md</code>).</p>
    <p class="muted small">נבנה במעבדת אליהו, אוניברסיטת חיפה. נתונים נכון ל־${esc(H.meta.built)} · ${nf(H.A.length)} רשומות.</p>`, `
    <h2>About the data and the method</h2>
    <p>The site presents an analysis of articles from the historical Yiddish press, collected from the National Library of Israel website by search terms and analysed (summary, entities, topics, genre, centrality of the term and relevance for research) on the basis of the corrected OCR text. Every record links to the original article and to the page images.</p>
    <p class="muted small">The summaries, the comments ("what is said about the term") and the original topic wording are in Hebrew, as in the source sheet; the article texts are in Yiddish.</p>
    <h3>What is in the sample</h3>
    <table><tr><th>Newspaper</th><th>Articles</th><th>Years</th><th>Collection terms</th></tr>
    ${H.paperKeys.map(p => `<tr><td>${esc(H.pname(p))}</td><td>${nf(cnt(p))}</td><td>${ltr(rng(p))}</td><td dir="rtl" lang="he">${esc(terms(p))}</td></tr>`).join('')}</table>
    <div class="note"><b>Important for interpretation:</b> the collection terms differ between the newspapers, so differences in volume between newspapers mainly reflect the collection sample and not the importance of the subject in the newspaper. It is better to compare <i>trends</i> and <i>composition</i> (percentages within a newspaper), and to compare newspapers on subjects that were collected in all of them${cmpEn ? ' (' + esc(cmpEn) + ')' : ''}.</div>
    <h3>What is computed automatically and what comes from the sheet</h3>
    <ul>
      <li><b>From the sheet, as is:</b> newspaper, date, link, summary, "what is said about the term", centrality, genre, relevance, and the Yiddish text. The lists of entities and topics in the sheet are the starting point for the knowledge base.</li>
      <li><b>Knowledge base (${nf(kb.entities || 0)} entities, ${nf(kb.wikidata || 0)} linked to Wikidata, ${nf(kb.relations || 0)} relations):</b> every spelling in the sheet ${exEn.forms ? '(' + esc(exEn.forms) + ')' : ''} was assigned to a single entity with a permanent ID. Ambiguous designations such as "the Sultan", "the Kaiser" or "the parliament" were assigned in each article according to its date and context ${exEn.ambiguous ? '(' + esc(exEn.ambiguous) + ')' : ''}. The assignment was made with the help of a language model and checked against Wikidata; it may be wrong, and every article also shows the original wording.</li>
      <li><b>Topics and events:</b> instead of thousands of free formulations (almost every formulation appeared only once), the topics were sorted into a controlled, hierarchical vocabulary: main themes, subtopics and dated events${exEn.topics ? ' (' + esc(exEn.topics) + ')' : ''}. Searching by a topic includes by default all its subtopics and events; this can be switched off in the filters.</li>
      <li><b>Ontology:</b> the relations between the entities: a place located in a place, subtopic of, subgroup of, country of a person or organization, participants and location of an event, and membership in an organization. Some were set in the knowledge base and some were derived from Wikidata. They are shown in the "Entities" tab.${exEn.ontology ? ' For example: ' + esc(exEn.ontology) + '.' : ''}</li>
      <li><b>Country / region:</b> derived from the places in the article through the place hierarchy.</li>
      <li><b>"Jewish context":</b> an article whose population groups include Jews (or a subgroup of them), or whose topics belong to Jewish topics (persecution, communities, Zionism, migration). A heuristic, for trends only.</li>
      <li><b>Background events in the charts:</b> general historical knowledge, not derived from the sheet, intended to help read peaks in the charts.</li>
    </ul>
    <h3>Searching in Yiddish</h3>
    <p>The normalization ignores vowel points and the pasekh/kamets marks, and unifies ligatures (װ=וו, ײ=יי, ױ=וי) and final letters. Searching the Yiddish text works on the corrected OCR, and the OCR may contain errors; a word that was not found does not necessarily not exist.</p>
    <h3>Images</h3>
    <p>The images are loaded from the lab's Drive folder according to the article ID (the name of the folder and the files). If the file is not accessible, or there is no folder, the link to the page at the National Library is shown.</p>
    <h3>Downloads</h3>
    <p><button class="btn" id="dlAll">All articles as CSV</button> <a class="btn" href="${H.base}data.json" download>data.json</a></p>
    <h3>Updating the data</h3>
    <p>When the sheet grows: download it as xlsx or csv, run <code>python tools/build_dataset.py ${esc(H.dsId)} analysis.xlsx</code>, and upload the folder <code>${esc(H.base)}</code> to the repository. New spellings that are not in the knowledge base are marked with a dashed border until they are assigned (see <code>kb/README.md</code>).</p>
    <p class="muted small">Built at the Eliyahu Lab, University of Haifa. Data as of ${esc(H.meta.built)} · ${nf(H.A.length)} records.</p>`) }));
  $('#dlAll').onclick = () => H.artsCSV(H.A, 'all-articles');
}

/* ---------- ניווט ---------- */
const TABS = { search: L('חיפוש', 'Search'), timeline: L('ציר זמן והשוואה', 'Timeline and comparison'), entities: L('ישויות', 'Entities'), overview: L('תמונה היסטורית רחבה', 'Broad historical picture'), about: L('על הנתונים', 'About the data') };
const built = {};
H.showTab = function (t) {
  if (!TABS[t]) t = 'search';
  UI.tab = t;
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + t));
  $$('.tab').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  if (!$('#modal').classList.contains('on')) history.replaceState(null, '', '#' + t);
  if (!built[t]) { built[t] = 1; ({ timeline: buildTimeline, entities: buildEntities, overview: () => H.buildOverview(), about: buildAbout }[t] || (() => { }))(); }
  else if (t === 'timeline') drawTL(); else if (t === 'overview') H.relayoutOverview && H.relayoutOverview();
  scrollTo(0, 0);
};
function route() {
  const hs = location.hash.replace(/^#/, '');
  if (hs.startsWith('a/')) { const a = H.byId.get(decodeURIComponent(hs.slice(2))); if (a) { if (!built.search) { } H.openArticle(a, null); return; } }
  if (TABS[hs]) H.showTab(hs);
}
/* ====== מיתוג לפי המסד הפעיל + בורר מסדים ====== */
H.brand = function () {
  const cf = H.cfg || {}, man = H.manifest || {}, site = man.site || {};
  const ds = man.datasets || [], me = ds.find(d => d.id === H.dsId) || {};
  const dsName = H.cfgT(me, 'title') || H.cfgT(cf, 'title') || H.dsId, siteName = H.cfgT(site, 'title') || H.cfgT(cf, 'title') || '';
  if (siteName) $('#siteTitle').textContent = siteName;
  $('#siteSub').innerHTML = esc([dsName, H.cfgT(cf, 'subtitle')].filter(Boolean).join(' · ')).replace(/(\d{4}[–-]\d{4})/, '<bdi dir="ltr">$1</bdi>');
  document.title = dsName + ' · ' + siteName + ' · ' + L('מעבדת אליהו, אוניברסיטת חיפה', 'Eliyahu Lab, University of Haifa');
  if (H.cfgT(cf, 'description')) $('meta[name=description]').setAttribute('content', H.cfgT(cf, 'description'));
  /* בורר מסדים: כפתור בכותרת שפותח רשימה של המסדים, ולכל אחד טווח שנים, מספר כתבות ועיתונים (מתוך datasets.json) */
  const pick = $('#dsPick'), btn = $('#dsBtn'), panel = $('#dsPanel');
  if (ds.length > 1) {
    const yrs = d => d.years ? d.years[0] + '–' + d.years[1] : '';
    const bidiYears = t => esc(t).replace(/(\d{4}[–-]\d{4})/, '<bdi dir="ltr">$1</bdi>');
    const langQ = new URLSearchParams(location.search).get('lang'); // שומר את פרמטר השפה בקישורים למסדים
    btn.innerHTML = '';
    btn.append(h('span', { class: 'lbl' }, L('מאגר', 'Dataset')), h('b', { html: bidiYears(H.cfgT(me, 'title') || H.dsId) }), h('span', { class: 'car', 'aria-hidden': 'true' }, '▾'));
    btn.setAttribute('aria-label', L('בחירת מאגר נתונים. כעת: ', 'Choose a dataset. Current: ') + (H.cfgT(me, 'title') || H.dsId));
    panel.innerHTML = '';
    panel.append(h('div', { class: 'dsph' }, L('בחירת מאגר נתונים', 'Choose a dataset')));
    for (const d of ds) {
      const pp = d.papers || [];
      panel.append(h('a', { class: 'dscard' + (d.id === H.dsId ? ' on' : ''), href: location.pathname + '?d=' + encodeURIComponent(d.id) + (langQ ? '&lang=' + encodeURIComponent(langQ) : ''), 'aria-current': d.id === H.dsId ? 'true' : null },
        h('div', { class: 'dst', html: bidiYears(H.cfgT(d, 'title') || d.id) }),
        h('div', { class: 'dsm' }, yrs(d) ? h('bdi', { dir: 'ltr' }, yrs(d)) : null, yrs(d) && d.n ? ' · ' : '', d.n ? nf(d.n) + L(' כתבות', ' articles') : '', pp.length ? ' · ' + pp.length + L(' עיתונים', ' newspapers') : ''),
        pp.length ? h('div', { class: 'dsp' }, pp.map(p => h('span', { class: 'dschip', style: { '--c': p.color || '#888' } }, (H.lang === 'en' ? p.en || p.he : p.he) || p.id, p.n ? h('small', {}, ' ' + nf(p.n)) : null))) : null));
    }
    const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = e => { e.stopPropagation(); const open = panel.hidden; panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    document.addEventListener('click', e => { if (!pick.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { close(); btn.focus(); } });
    pick.classList.remove('hide');
  }
};
/* נושא ברירת המחדל בציר הזמן: מה-config, ואם אינו קיים בנתונים, המקום המוזכר ביותר */
H.defaultSubject = function () {
  const td = H.cfg.timeline_default || {};
  if (td.key && H.entity(td.type, td.key)) return { kind: 'ent', type: td.type, key: td.key };
  const top = [...H.idx.pl.entries()].sort((x, y) => y[1].count - x[1].count)[0];
  return top ? { kind: 'ent', type: 'pl', key: top[0] } : { kind: 'text', q: td.text || '' };
};
/* טקסטים קבועים של index.html בשפת הממשק */
H.staticText = function () {
  if (H.lang !== 'en') return;
  const lab = 'Eliyahu Lab, University of Haifa';
  document.title = 'JPRESS in Yiddish · ' + lab;
  $('meta[name=description]').setAttribute('content', 'JPRESS in Yiddish: search, timeline and comparison between Jewish newspapers in Yiddish.');
  $('#siteTitle').textContent = 'JPRESS in Yiddish';
  const logoA = $('.brand a'); logoA.setAttribute('aria-label', lab); $('img', logoA).setAttribute('alt', 'Eliyahu Lab – a lab and incubator for the digital humanities, University of Haifa');
  $('#tabs').setAttribute('aria-label', 'Tabs');
  $('.footer').textContent = 'Eliyahu Lab, a lab and incubator for the digital humanities · University of Haifa. The data is based on the National Library of Israel, Historical Jewish Press collection.';
  $('#drawer').setAttribute('aria-label', 'Selected articles'); $('#drawer .x').setAttribute('aria-label', 'Close');
  $('#modal').setAttribute('aria-label', 'Article');
  const ld = $('#view-search .loading'); if (ld) ld.textContent = 'Loading data…';
};
H.boot = async function () {
  H.staticText();
  /* מתג שפה (עברית / English) ליד בורר המסדים */
  $('.top-in').insertBefore(h('button', { type: 'button', id: 'langBtn', class: 'langbtn', lang: L('en', 'he'), title: L('Switch to English', 'מעבר לעברית'), onclick: () => H.setLang(L('en', 'he')) }, L('English', 'עברית')), $('#dsPick'));
  const nav = $('#tabs');
  for (const [k, l] of Object.entries(TABS)) nav.append(h('button', { class: 'tab', role: 'tab', 'data-t': k, 'aria-selected': k === 'search', onclick: () => H.showTab(k) }, l));
  try { await H.load(); }
  catch (e) {
    $('#view-search').innerHTML = L(`<div class="panel"><h3>לא ניתן לטעון את data.json</h3><p class="muted">אם פתחתם את index.html ישירות מהמחשב (file://), הדפדפן חוסם טעינת קבצים. הפעילו שרת מקומי (<code>python -m http.server</code>) או העלו ל-GitHub Pages. אפשר גם לבחור כאן קובץ data.json:</p><input type="file" id="pick" accept=".json"></div>`,
      `<div class="panel"><h3>Could not load data.json</h3><p class="muted">If you opened index.html directly from your computer (file://), the browser blocks loading files. Run a local server (<code>python -m http.server</code>) or upload to GitHub Pages. You can also choose a data.json file here:</p><input type="file" id="pick" accept=".json"></div>`);
    $('#pick').onchange = async ev => { H.init(JSON.parse(await ev.target.files[0].text())); start(); };
    return;
  }
  H.brand();
  start();
};
function start() {
  UI.F = H.newF();
  buildSearch(); renderStats(); renderSearch(); built.search = 1;
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') H.closeArticle(); });
  $('#scrim').addEventListener('click', () => { if ($('#modal').classList.contains('on')) H.closeArticle(); H.closeDrawer(); });
  $('#drawer .x').onclick = H.closeDrawer;
  $('#lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') e.currentTarget.classList.remove('on'); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if ($('#lightbox').classList.contains('on')) $('#lightbox').classList.remove('on'); else if ($('#modal').classList.contains('on')) H.closeArticle(); else H.closeDrawer(); }
    else if ($('#modal').classList.contains('on') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { const fwd = L('ArrowLeft', 'ArrowRight'), back = L('ArrowRight', 'ArrowLeft'); if (e.key === fwd) stepArticle(1); if (e.key === back) stepArticle(-1); }
  });
  addEventListener('hashchange', route);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (UI.tab === 'timeline') drawTL(); else if (UI.tab === 'overview') H.relayoutOverview && H.relayoutOverview(); else if (UI.tab === 'search') renderMini(); else if (UI.tab === 'entities' && UI.ent.view !== 'map' && UI.ent.view !== 'cloud' && UI.ent.sel) drawEntDetail(); $('#togSide').style.display = innerWidth < 1100 ? '' : 'none'; }, 200); });
  $('#togSide').style.display = innerWidth < 1100 ? '' : 'none';
  route();
}
document.addEventListener('DOMContentLoaded', H.boot);
