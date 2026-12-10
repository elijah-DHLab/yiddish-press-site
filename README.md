# JPRESS באידיש · מעבדת אליהו, אוניברסיטת חיפה

אתר סטטי (ללא שרת) לחיפוש, ציר זמן והשוואה בין עיתונים יהודיים ביידיש. שם האתר נקבע ב-`datasets.json` (`site.title`). **מערכת אחת עם כמה מסדי נתונים**: כל מסד הוא גיליון ניתוח
(`analysis_an-00X`) אחד, והאתר מציג את המסד שנבחר בתפריט בראש העמוד (או לפי `?d=<id>` בכתובת).

| מסד | תיקייה | הערות |
|---|---|---|
| מרוקו והמזרח הקרוב | `datasets/morocco/` | `analysis_an-002`, 598 כתבות |
| הרצל והציונות | `datasets/herzl/` | `analysis_an-003`. כרגע רק `config.json`; הנתונים נבנים בהרצה מקומית (ראו `kb/ADD_DATASET.md`) ואז המסד נרשם אוטומטית ב-`datasets.json` |

## מבנה
```
index.html, css/, js/, logo.svg     האתר (כללי, לא תלוי במסד)
datasets.json                       רשימת המסדים: { "default": "morocco", "datasets": [{ "id", "title" }] }
datasets/<id>/
    config.json                     כותרת, עיתונים וצבעים, אירועי רקע, מקומות מובילים, הערות (כל השדות אופציונליים)
    data.json, ocr.json             נבנים מהגיליון
    imgmap.json                     כתבה -> קבצי תמונה בדרייב
    source.xlsx                     הגיליון שממנו נבנה (אופציונלי)
kb/                                 מאגר הידע המשותף לכל המסדים (ישויות, נושאים, ויקידאטה). ראו kb/README.md
tools/
    build_dataset.py                גיליון -> datasets/<id>/data.json + ocr.json
    new_forms.py                    כתיבים שהמאגר עדיין לא מכיר (שלב לפני בניית מסד חדש)
    build_imgmap.py                 תיקיית התמונות בדרייב -> imgmap.json
```

## הרצה והעלאה
פתיחה ישירה של index.html מהמחשב (file://) לא תטען נתונים. להרצה מקומית: `python -m http.server` ואז http://localhost:8000.
ל-GitHub Pages: מעלים את כל התוכן, Settings → Pages → `Deploy from a branch` → `main` / `(root)`.

## מסד חדש או עדכון גיליון
התהליך המלא ב-[kb/ADD_DATASET.md](kb/ADD_DATASET.md). בקצרה:
```
python tools/new_forms.py <id> גיליון.xlsx        # כתיבים חדשים -> kb/work/
   (איחוד ושיוך ב-Claude Code, ויקידאטה, kb/scripts/02_merge.py, 03_enrich.py)
python tools/build_imgmap.py <id> --folder <מזהה תיקיית דרייב> --api-key KEY      # אופציונלי
python tools/build_dataset.py <id> גיליון.xlsx    # בונה datasets/<id>/ ורושם ב-datasets.json
```
`pip install openpyxl`. אם אין כתיבים חדשים (למשל גיליון שגדל בשורות בלבד), מדלגים ישר לשורה האחרונה.

## קובץ ההגדרות (`datasets/<id>/config.json`)
`title`, `subtitle`, `description`, `search_placeholder`, `papers` (שם וצבע לכל קוד עיתון; עיתון שלא הוגדר מוצג בקוד שלו),
`events` (אירועי רקע בגרפים: ידע כללי, לא נגזר מהגיליון), `collection_places` / `featured_places` / `peak_places` (מקומות בתמונה ההיסטורית הרחבה;
ברירת מחדל: המקומות המוזכרים ביותר), `timeline_default`, ועוד הערות טקסט (`collection_note`, `country_note`, `hierarchy_note`, `compare_note`, `examples`).
דוגמה מלאה: `datasets/morocco/config.json`.

## הערות מתודולוגיות
- מונחי האיסוף שונים בין העיתונים ובין המסדים וטווחי התאריכים שונים, ולכן יש להשוות מגמות והרכב ולא נפחים.
- השיוך לישויות ולנושאים נעשה אוטומטית בעזרת מודל שפה ונבדק מול ויקידאטה; הוא עשוי לטעות, וכל כתבה מציגה גם את ניסוח הנושאים המקורי. "הקשר יהודי" הוא היוריסטיקה.
