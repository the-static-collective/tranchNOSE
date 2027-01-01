from pathlib import Path
p=Path(__file__).parent
html=(p/'app.html').read_text()
for key,filename in [('CORE','pond-core.js'),('UI','ui.js')]:
 html=html.replace('/*'+key+'*/',(p/filename).read_text())
(p/'THINKING-POND-002.html').write_text(html)
