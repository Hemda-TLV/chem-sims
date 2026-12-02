"""הטמעת רכיב המיתוג בתוך קובץ HTML להפצה עצמאית (ללא תלות בקבצים חיצוניים או באינטרנט).
שימוש: python3 inline-brand.py input.html output.html [path/to/brand.js]"""
import re, sys, pathlib
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
brand = pathlib.Path(sys.argv[3] if len(sys.argv) > 3 else pathlib.Path(__file__).parent.parent / "shared" / "brand.js").read_text(encoding="utf-8")
html = src.read_text(encoding="utf-8")
tag = '<script data-hemda-brand>\n' + brand.replace("</script", "<\\/script") + '\n</script>'
html, n = re.subn(r'<script[^>]*src="[^"]*brand\.js"[^>]*>\s*</script>', lambda m: tag, html)
if n == 0:
    if "data-hemda-brand" in html: sys.exit("הרכיב כבר מוטמע בקובץ")
    html = html.replace("</body>", tag + "\n</body>", 1)
out.write_text(html, encoding="utf-8")
print(f"נכתב {out} ({'הוחלף' if n else 'נוסף'} רכיב המיתוג)")
