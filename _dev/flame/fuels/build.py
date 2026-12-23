"""Build standalone HTML from shared sources, with the official embedded brand."""
from pathlib import Path
import re,sys
root=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'candle-fuels-standalone.html'
s=(root/'candle-fuels.html').read_text(encoding='utf-8')
s=s.replace('<link rel="stylesheet" href="flame.css">','<style>\n'+(root/'flame.css').read_text(encoding='utf-8')+'\n</style>')
for fn in ('fuel-model.js','flame-core.js','shared/brand.js'):
    js=((root.parent.parent/'brand'/'brand.js') if fn.endswith('brand.js') else root/fn).read_text(encoding='utf-8').replace('</script','<\\/script')
    tag='<script data-hemda-brand>' if fn.endswith('brand.js') else '<script>'
    s=re.sub(r'<script src="'+re.escape(fn)+r'"(?: defer)?>\s*</script>',lambda _:tag+'\n'+js+'\n</script>',s)
out.write_text(s,encoding='utf-8')
