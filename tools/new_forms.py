#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
new_forms.py — מוצא בגיליון של מסד חדש (או מעודכן) את כל הכתיבים שמאגר הידע המשותף (kb/) עדיין לא מכיר,
ומכין אותם לעיבוד (איחוד ישויות ושיוך נושאים) באותו פורמט של האצוות הקיימות.

שימוש (מתוך שורש הריפוזיטורי):
    python tools/new_forms.py <id> <גיליון.xlsx|csv> [--dry-run] [--chunk 600]

מה נכתב (ל-kb/work/):
    batch_<type>_<n>.tsv   אצוות של כתיבים חדשים לאנשים/מקומות/ארגונים/קבוצות (ppl, pl, org, grp). עמודה אחרונה, suggest:
                           ישויות קיימות במאגר שמשתפות מילים עם הכתיב: מועמדות לאיחוד (לבדוק, לא להניח)
    tbatch_<n>.tsv         אצוות של ניסוחי נושא חדשים (top)
    articles.jsonl         הכתבות של המסד מתווספות לקובץ (כדי ש-kb/scripts/ctx.py יראה גם אותן)
המספרים n ממשיכים את הקיימים, כך ש-02_merge.py קולט את התוצאות בלי שינוי. ההמשך ב-kb/ADD_DATASET.md.
"""
import sys, os, re, json, math, collections
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'kb', 'scripts'))
from kblib import parse_list, norm_key, load_json, KB, WORK
if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')

args = [a for i, a in enumerate(sys.argv[1:], 1) if not a.startswith('--') and sys.argv[i - 1] != '--chunk']
if len(args) < 2: raise SystemExit('שימוש: python tools/new_forms.py <id> <גיליון.xlsx|csv> [--dry-run] [--chunk 600]')
DS, SRC = args[:2]
DRY = '--dry-run' in sys.argv
CHUNK = int(sys.argv[sys.argv.index('--chunk') + 1]) if '--chunk' in sys.argv else 600
SRC_TYPES = ('ppl', 'pl', 'org', 'grp', 'top')

def read_rows(path):
    if path.lower().endswith('.csv'):
        import csv
        with open(path, encoding='utf-8-sig', newline='') as f: return list(csv.reader(f))
    import openpyxl
    return [list(r) for r in openpyxl.load_workbook(path, read_only=True).worksheets[0].iter_rows(values_only=True)]

rows = read_rows(SRC)
hdr = [str(h or '').strip() for h in rows[0]]
def need(name):
    for i, h in enumerate(hdr):
        if h.startswith(name): return i
    raise SystemExit('חסרה עמודה: ' + name)
I = dict(id=need('מזהה'), paper=need('עיתון'), date=need('תאריך'), sum=need('סיכום'), ctx=need('מה נאמר'),
         ppl=need('אנשים'), pl=need('מקומות'), org=need('ארגונים'), grp=need('קבוצות'), top=need('נושאים'))
cell = lambda r, k: '' if r[I[k]] is None else str(r[I[k]]).strip()

SFall = load_json(os.path.join(KB, 'surface_forms.json'), {'map': {}, 'contextual': {}, 'dropped': {}})
SF, CTX, DROP = SFall['map'], SFall['contextual'], SFall['dropped']
E = load_json(os.path.join(KB, 'entities.json'), {})

# ---- כתיבים לא מוכרים (אותו כלל כמו resolve() ב-build_dataset.py)
disp = {t: collections.defaultdict(collections.Counter) for t in SRC_TYPES}
yid = {t: collections.defaultdict(collections.Counter) for t in SRC_TYPES}
arts = {t: collections.defaultdict(list) for t in SRC_TYPES}
meta = {}
for r in rows[1:]:
    if not r or not r[I['id']]: continue
    aid = cell(r, 'id'); meta[aid] = dict(d=cell(r, 'date'), p=cell(r, 'paper'))
    for t in SRC_TYPES:
        seen = set()
        for h, y in parse_list(cell(r, t)):
            k = norm_key(h)
            if not k: continue
            c = CTX.get(t, {}).get(k)
            if (c is not None and aid in c) or k in SF.get(t, {}) or k in DROP.get(t, {}): continue
            disp[t][k][h] += 1
            if y: yid[t][k][y] += 1
            if k not in seen: seen.add(k); arts[t][k].append(aid)

total_forms = {t: len({norm_key(h) for r in rows[1:] if r and r[I['id']] for h, _ in parse_list(cell(r, t)) if norm_key(h)}) for t in SRC_TYPES}
print(f'מסד {DS}: {len(meta)} כתבות')
for t in SRC_TYPES: print(f'  {t:4} כתיבים בגיליון: {total_forms[t]:5}   חדשים למאגר: {len(disp[t]):5}')
if DRY or not any(disp[t] for t in SRC_TYPES):
    if not DRY: print('אין כתיבים חדשים: אפשר להריץ ישר tools/build_dataset.py')
    raise SystemExit(0)

# ---- הצעות איחוד: ישויות קיימות שמשתפות מילים עם הכתיב
tok = lambda s: [w for w in re.split(r'[\s\-־/,()]+', norm_key(s)) if len(w) >= 3]
tok_idx = {t: collections.defaultdict(set) for t in SRC_TYPES}
for eid, e in E.items():
    t = e.get('type')
    if t not in SRC_TYPES: continue
    for name in [e.get('he', '')] + list(e.get('aliases', [])):
        for w in tok(name): tok_idx[t][w].add(eid)
def suggest(t, key):
    sc = collections.Counter()
    for w in tok(key):
        ids = tok_idx[t].get(w, ())
        if len(ids) > 25: continue          # מילה נפוצה מדי (למשל "ד״ר", "מלך")
        for i in ids: sc[i] += 1 / len(ids)     # מילה נדירה שוקלת יותר ממילה נפוצה
    return ' | '.join(f"{i} ({E[i].get('he', '')})" for i, _ in sc.most_common(3))

def next_n(prefix):
    ns = [int(m.group(1)) for f in os.listdir(WORK) for m in [re.fullmatch(prefix + r'(\d+)\.tsv', f)] if m]
    return max(ns, default=0) + 1

os.makedirs(WORK, exist_ok=True)
# הרצה חוזרת על אותו מסד: מוחקים אצוות קודמות של המסד שעדיין לא עובדו (אין להן ent_/topicmap_ באותו מספר)
PEND = os.path.join(WORK, f'pending_{DS}.json')
if os.path.exists(PEND):
    for rel in json.load(open(PEND, encoding='utf-8')):
        m = re.search(r'(tbatch|batch_(\w+?))_?(\d+)\.tsv$', rel)
        done = m and os.path.exists(os.path.join(WORK, ('topicmap_%s.json' % m.group(3)) if m.group(1) == 'tbatch' else ('ent_%s_%s.json' % (m.group(2), m.group(3)))))
        if os.path.exists(os.path.join(ROOT, rel)) and not done: os.remove(os.path.join(ROOT, rel))
written = []
for t in SRC_TYPES:
    if not disp[t]: continue
    out = []
    for k, c in disp[t].items():
        al = arts[t][k]; ds = sorted(meta[a]['d'] for a in al)
        if t == 'top':
            out.append([k, str(len(al)), ds[0], ds[-1], ' '.join(al[:6])])
        else:
            out.append([k, c.most_common(1)[0][0], ' | '.join(x for x, _ in c.most_common()[1:]),
                        ' | '.join(x for x, _ in yid[t][k].most_common(4)), str(len(al)), ds[0], ds[-1], ' '.join(al[:6]), suggest(t, k)])
    if t == 'ppl': out.sort(key=lambda r: (r[0].split(' ')[-1], r[0]))
    else: out.sort(key=lambda r: r[0])
    head = ('key\tcount\tfirst\tlast\tarticle_ids\n' if t == 'top' else
            'key\tdisplay\tvariants\tyiddish\tcount\tfirst\tlast\tarticle_ids\tsuggest\n')
    prefix = 'tbatch_' if t == 'top' else f'batch_{t}_'
    n0 = next_n(prefix)
    for j in range(math.ceil(len(out) / CHUNK)):
        path = os.path.join(WORK, f'{prefix}{n0 + j}.tsv')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(head); f.writelines('\t'.join(r) + '\n' for r in out[j * CHUNK:(j + 1) * CHUNK])
        written.append((os.path.relpath(path, ROOT), min(CHUNK, len(out) - j * CHUNK)))

json.dump([w[0] for w in written], open(PEND, 'w', encoding='utf-8'), ensure_ascii=False)

# ---- הכתבות ל-articles.jsonl (עבור ctx.py)
AJ = os.path.join(WORK, 'articles.jsonl')
have = set()
if os.path.exists(AJ):
    for l in open(AJ, encoding='utf-8'):
        try: have.add(json.loads(l)['id'])
        except Exception: pass
added = 0
with open(AJ, 'a', encoding='utf-8') as f:
    for r in rows[1:]:
        if not r or not r[I['id']] or cell(r, 'id') in have: continue
        rec = dict(id=cell(r, 'id'), d=cell(r, 'date'), p=cell(r, 'paper'), ds=DS, s=cell(r, 'sum'), c=cell(r, 'ctx')[:500])
        for t in SRC_TYPES: rec[t] = [h + (' (' + y + ')' if y else '') for h, y in parse_list(cell(r, t))]
        f.write(json.dumps(rec, ensure_ascii=False) + '\n'); added += 1
print('\nנכתבו:'); [print(f'  {p}  ({n} שורות)') for p, n in written]
print(f'  kb/work/articles.jsonl  (+{added} כתבות)')
print('\nהמשך: kb/ADD_DATASET.md')
