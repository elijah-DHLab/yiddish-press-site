# הוספת מסד נתונים חדש (או עדכון מסד קיים)

מסד = גיליון ניתוח אחד (`analysis_an-00X`) + תיקיית תמונות. הוא נכנס לאתר דרך `datasets/<id>/`, ומשתמש במאגר הידע
המשותף שב-`kb/`: אנשים, מקומות, ארגונים וקבוצות שכבר במאגר נשארים אותה ישות בכל המסדים; נושאים חדשים נוספים לאוצר המילים.

## הצעדים (מ-VS Code, בשורש הריפוזיטורי)

1. **הגדרות המסד.** מעתיקים `datasets/herzl/config.json` לתיקייה חדשה `datasets/<id>/config.json` ומתאימים: כותרת, עיתונים וצבעים,
   אירועי רקע, הערות. כל שדה אופציונלי. אם מדלגים, `build_dataset.py` יוצר טיוטה.
2. **כתיבים חדשים.** `python tools/new_forms.py <id> <גיליון.xlsx>` (עם `--dry-run` רק סופר). נכתבים קבצי `kb/work/batch_<type>_<n>.tsv`
   ו-`tbatch_<n>.tsv`, הכתיבים שהמאגר עדיין לא מכיר. בעמודה `suggest` מופיעות ישויות קיימות שעשויות להיות אותו דבר (מועמדות בלבד).
3. **איחוד ושיוך (Claude Code).** לכל אצווה: מנתחים את הכתיבים לישויות ושומרים `kb/work/ent_<type>_<n>.json` (אותו `<n>` של האצווה),
   ואת ניסוחי הנושא ממפים לאוצר המילים ב-`kb/work/topicmap_<n>.json`. לפי הכללים ב-`kb/work/AGENT_SPEC.md` (פסקת "Corpus" שם מתארת את המסד הראשון, והכללים כלליים)
   ו-`kb/work/vocab_notes.md`. הנחיה להדבקה:

   > קרא את `kb/work/AGENT_SPEC.md` ו-`kb/work/vocab_notes.md`. עבד על האצוות `kb/work/batch_*_<n>.tsv` ו-`kb/work/tbatch_<n>.tsv` (המסד: `<id>`, ראה `datasets/<id>/config.json`).
   > לכל כתיב: אם הוא אותה ישות כמו ישות שכבר ב-`kb/entities.json` (ראה עמודת suggest, ובדוק עם `python kb/scripts/ctx.py`), השתמש באותו id ואל תיצור ישות חדשה.
   > הוסף נושאים חדשים ל-`kb/work/vocab.json` רק כשאין מונח קיים מתאים, בהיררכיה ובהערת היקף כמו בקיימים, ומפה כל ניסוח ל-`kb/work/topicmap_<n>.json`
   > (אותו מבנה כמו `topicmap_1.json`). אל תמציא מזהי ויקידאטה. בסוף הרץ `python kb/scripts/validate.py` על כל קובץ (לנושאים: עם `--topics`) ותקן עד OK.

4. **ויקידאטה.** כמו ב-[README.md](README.md): `python kb/scripts/wd.py candidates kb/work/ent_<type>_<n>.json`, בחירת המועמד הנכון לשדה `qid`.
5. **מיזוג והעשרה.** `python kb/scripts/02_merge.py` ואחריו `python kb/scripts/03_enrich.py`.
6. **תמונות (אופציונלי).** `python tools/build_imgmap.py <id> --folder <מזהה תיקיית השורש בדרייב> --api-key KEY --sheet <גיליון>` (הסבר בראש הקובץ).
7. **בניית המסד.** `python tools/build_dataset.py <id> <גיליון.xlsx>`. בסוף הריצה מודפסים כתיבים שעדיין לא שויכו (אמורים להיות 0) ועיתונים שחסרים ב-`config.json`.
8. **מסדים קיימים.** שלב 5 מיזג ישויות ומזהים במאגר המשותף, ולכן מומלץ לבנות מחדש גם את המסדים הקיימים
   (`python tools/build_dataset.py morocco datasets/morocco/source.xlsx`) ולעבור על ההבדלים לפני העלאה.
9. **העלאה.** `datasets.json`, `datasets/<id>/`, `kb/*.json` והקבצים ששונו ב-`kb/work/` לריפוזיטורי.

## עדכון מסד קיים כשהגיליון גדל
מדלגים על שלב 1: שלבים 2-7 עם הגיליון החדש. אם אין כתיבים חדשים, שלב 2 אומר זאת ואפשר ללכת ישר לשלב 7.
