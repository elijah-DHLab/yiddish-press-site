#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_imgmap.py — בונה את datasets/<id>/imgmap.json (מזהה כתבה -> מזהי קבצי התמונות בגוגל דרייב) מתיקיית התמונות בדרייב.

למה צריך: האתר מציג תמונות ממוזערות ישירות מהדרייב לפי מזהה קובץ (לא לפי נתיב), ומזהה הקובץ אינו מופיע
ב-images_index.csv, ולכן צריך לקרוא אותו מהדרייב עצמו.

מבנה התיקיות הצפוי (כפי שבתיקיית herzl): <שורש>/<עיתון>/images/<עיתון>_<YYYY-MM-DD>_<סיומת>/<קבצי תמונה>
    למשל hyt_1909-12-27_01.2.10  ->  מזהה הכתבה hyt19091227-01.2.10
הסקריפט עובר על כל תת-התיקיות, מזהה תיקיות כתבה לפי השם, וממיין את הקבצים לפי שמם (part01, part02, ...).

הרשאות: תיקיית התמונות צריכה להיות משותפת ל"כל מי שיש לו קישור" (כך גם התמונות יוצגו באתר).
מפתח API: ב-Google Cloud Console יוצרים פרויקט, מפעילים Google Drive API ויוצרים API key (חינמי). המפתח משמש רק להרצה
המקומית הזו; לא לשמור אותו בקוד או בריפוזיטורי (אפשר במשתנה סביבה GDRIVE_API_KEY).

שימוש:
    python tools/build_imgmap.py <id> --folder <מזהה תיקיית השורש בדרייב> [--api-key KEY] [--sheet גיליון.xlsx|csv] [--merge]
    --sheet   (אופציונלי) מדווח אילו כתבות בגיליון נשארו בלי תמונות, ואילו תיקיות בדרייב אינן בגיליון
    --merge   מוסיף למיפוי קיים במקום להחליף אותו
"""
import sys, os, re, json, time, urllib.request, urllib.parse, urllib.error
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')

ART_DIR = re.compile(r'^(?P<paper>[A-Za-z0-9]+)_(?P<date>\d{4}-\d{2}-\d{2})_(?P<suf>.+)$')
FOLDER = 'application/vnd.google-apps.folder'
SKIP_DIRS = {'texts'}

class Drive:
    def __init__(self, key): self.key = key
    def children(self, fid):
        out, tok = [], None
        while True:
            q = {'q': f"'{fid}' in parents and trashed=false", 'fields': 'nextPageToken,files(id,name,mimeType)',
                 'pageSize': '1000', 'key': self.key, 'supportsAllDrives': 'true', 'includeItemsFromAllDrives': 'true'}
            if tok: q['pageToken'] = tok
            url = 'https://www.googleapis.com/drive/v3/files?' + urllib.parse.urlencode(q)
            for attempt in range(6):
                try:
                    d = json.load(urllib.request.urlopen(url, timeout=60)); break
                except urllib.error.HTTPError as e:
                    if e.code in (403, 429, 500, 502, 503) and attempt < 5: time.sleep(1.5 * 2 ** attempt); continue
                    raise SystemExit(f'Drive API {e.code} עבור התיקייה {fid}: {e.read()[:300]!r}')
            out += d.get('files', []); tok = d.get('nextPageToken')
            if not tok: return out

natkey = lambda n: [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', n)]

def build(drive, root):
    """-> {article_id: [file ids]} ; מדלג על תיקיות texts."""
    m, stack, nfold = {}, [root], 0
    while stack:
        fid = stack.pop(); nfold += 1
        for f in drive.children(fid):
            if f['mimeType'] != FOLDER: continue
            a = ART_DIR.match(f['name'])
            if a:
                files = [x for x in drive.children(f['id']) if x['mimeType'].startswith('image/')]
                files.sort(key=lambda x: natkey(x['name']))
                if files: m[f"{a['paper']}{a['date'].replace('-', '')}-{a['suf']}"] = [x['id'] for x in files]
            elif f['name'] not in SKIP_DIRS:
                stack.append(f['id'])
    return m, nfold

def sheet_ids(path):
    if path.lower().endswith('.csv'):
        import csv
        rows = list(csv.reader(open(path, encoding='utf-8-sig', newline='')))
    else:
        import openpyxl
        rows = [list(r) for r in openpyxl.load_workbook(path, read_only=True).worksheets[0].iter_rows(values_only=True)]
    hdr = [str(h or '').strip() for h in rows[0]]
    i = next(k for k, h in enumerate(hdr) if h.startswith('מזהה'))
    return [str(r[i]).strip() for r in rows[1:] if r and r[i]]

def main():
    argv = sys.argv[1:]
    def opt(n, default=None): return argv[argv.index(n) + 1] if n in argv else default
    pos = [a for i, a in enumerate(argv) if not a.startswith('--') and (i == 0 or argv[i - 1] not in ('--folder', '--api-key', '--sheet'))]
    folder, key = opt('--folder'), opt('--api-key') or os.environ.get('GDRIVE_API_KEY')
    if not pos or not folder or not key:
        raise SystemExit('שימוש: python tools/build_imgmap.py <id> --folder <מזהה תיקייה> --api-key KEY [--sheet גיליון] [--merge]')
    out = os.path.join(ROOT, 'datasets', pos[0], 'imgmap.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    m, nfold = build(Drive(key), folder)
    if '--merge' in argv and os.path.exists(out): m = {**json.load(open(out, encoding='utf-8')), **m}
    json.dump(m, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'נסרקו {nfold} תיקיות; {len(m)} כתבות עם תמונות ({sum(len(v) for v in m.values())} קבצים) -> {os.path.relpath(out, ROOT)}')
    if opt('--sheet'):
        ids = sheet_ids(opt('--sheet')); have = set(m)
        miss = [i for i in ids if i not in have]; extra = sorted(have - set(ids))
        print(f'בגיליון {len(ids)} כתבות; בלי תמונות: {len(miss)}; תיקיות בדרייב שאינן בגיליון: {len(extra)}')
        for i in miss[:10]: print('  חסר:', i)

if __name__ == '__main__': main()
