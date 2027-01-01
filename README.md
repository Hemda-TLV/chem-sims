<div dir="rtl">

# סימולציות בכימיה – חמד״ע

סימולציות ומעבדות וירטואליות לתלמידים, מסודרות לפי פרקי הלימוד.

**דף השער:** https://hemda-tlv.github.io/chem-sims/

## הסימולציות

| פרק | סימולציה | קישור לתלמידים |
|---|---|---|
| מושגי יסוד | הנר הבוער | [basic-concepts/candle/level1/](https://hemda-tlv.github.io/chem-sims/basic-concepts/candle/level1/) |
| מושגי יסוד | בעירת נר מתחת לכוס | [basic-concepts/candle-beaker/level1/](https://hemda-tlv.github.io/chem-sims/basic-concepts/candle-beaker/level1/) |
| מושגי יסוד | בלונים מתנפחים | [basic-concepts/balloons/level1/](https://hemda-tlv.github.io/chem-sims/basic-concepts/balloons/level1/) |
| מושגי יסוד | בתוך להבת הנר, סדרה | [basic-concepts/flame/](https://hemda-tlv.github.io/chem-sims/basic-concepts/flame/) |
| מבנה וקישור | אידוי אתאנול, רמה 1 | [bonding/evaporation/level1/](https://hemda-tlv.github.io/chem-sims/bonding/evaporation/level1/) |
| מבנה וקישור | אידוי נוזלים, חקר לכיתה י׳ | [bonding/evaporation/inquiry-grade10/](https://hemda-tlv.github.io/chem-sims/bonding/evaporation/inquiry-grade10/) |
| מבנה וקישור | אידוי נוזלים, חקר לכיתה י״א | [bonding/evaporation/inquiry-grade11/](https://hemda-tlv.github.io/chem-sims/bonding/evaporation/inquiry-grade11/) |
| מבנה וקישור | מוליכות בתמיסה, רמה 1 | [bonding/conductivity/level1/](https://hemda-tlv.github.io/chem-sims/bonding/conductivity/level1/) |
| מבנה וקישור | מוליכות בזמן המסה, חקר | [bonding/conductivity/inquiry/](https://hemda-tlv.github.io/chem-sims/bonding/conductivity/inquiry/) |
| אנרגיה ודינמיקה | המסה וסתירה, חוק הס | [energy/hess/level1/](https://hemda-tlv.github.io/chem-sims/energy/hess/level1/) |
| אנרגיה ודינמיקה | המסה וסתירה, חישוב מודרך | [energy/hess/guided/](https://hemda-tlv.github.io/chem-sims/energy/hess/guided/) |
| אנרגיה ודינמיקה | הידרציה, חוק הס | [energy/hydration/level1/](https://hemda-tlv.github.io/chem-sims/energy/hydration/level1/) |
| אנרגיה ודינמיקה | הידרציה, חישוב מודרך | [energy/hydration/guided/](https://hemda-tlv.github.io/chem-sims/energy/hydration/guided/) |
| כלי עבודה | מספקטרום לצבע | [tools/spectrum-color/](https://hemda-tlv.github.io/chem-sims/tools/spectrum-color/) |

## איך המאגר מסודר

פרק ← ניסוי ← גרסה. כל גרסה היא תיקייה ובה קובץ `index.html` עצמאי.

כלי עבודה, שאינם שייכים לפרק אחד, נמצאים ב-`tools`: תיקייה לכל כלי ובה `index.html`, בלי תיקיית גרסה.

סדרת הלהבה היא יוצאת מן הכלל: יש לה דף שער וניווט משלה, ולכן היא נשארת שלמה.

| פרק | תיקייה |
|---|---|
| מושגי יסוד | `basic-concepts` |
| מבנה האטום | `atomic-structure` |
| מבנה וקישור | `bonding` |
| חישובים בכימיה | `stoichiometry` |
| חמצון חיזור | `redox` |
| חומצות ובסיסים | `acids-bases` |
| כימיה של מזון | `food` |
| סוכרים | `sugars` |
| אנרגיה ודינמיקה | `energy` |
| קצב תגובה ושיווי משקל | `rate-equilibrium` |
| מושגי יסוד בתרמודינמיקה | `thermodynamics` |
| כלי עבודה (לא פרק לימוד) | `tools` |

פותחים תיקייה של פרק כשמגיעה אליו הסימולציה הראשונה. שמות הגרסאות: `level1`, `inquiry`, `inquiry-grade10`, `inquiry-grade11`, `guided`.

## הוספת סימולציה

1. מעלים את הקובץ בשם `index.html` לתיקייה המתאימה, למשל `redox/copper-silver/level1/`.
2. מוסיפים שורה לרשימה `SIMS` בקובץ `index.html` הראשי.
3. מוסיפים שורה לטבלה שבקובץ הזה.

## כללים

- לא משנים שם של תיקייה בלי להוסיף את הכתובת הישנה לקובץ `404.html`. אין למחוק אותו: הוא מעביר קישורים ישנים לכתובות החדשות.
- התיקייה `_dev` מכילה קובצי פיתוח (מיתוג ומקורות סדרת הלהבה) ואינה מתפרסמת באתר.

</div>
