#!/usr/bin/env python3
"""HY 좀비 아포칼립스 — 단일 HTML 빌드: 에셋(webp)·아트·게임 스크립트를 템플릿에 인라인."""
import base64, json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'
assets = {}
for p in sorted((root / 'assets').glob('*.webp')):
    assets[p.stem] = 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode()
html = (src / 'index.template.html').read_text(encoding='utf-8')
def safe(js):  # 인라인 스크립트에서 </script> 방지
    return js.replace('</script', '<\\/script')
html = html.replace('/*__TW__*/', (src / 'tw.css').read_text(encoding='utf-8'))
html = html.replace('/*__ASSETS__*/', 'window.HY_ASSETS=' + json.dumps(assets) + ';')
html = html.replace('/*__ART__*/', safe((src / 'art.js').read_text(encoding='utf-8')))
html = html.replace('/*__BGART__*/', safe((src / 'bgart.js').read_text(encoding='utf-8')))
html = html.replace('/*__DATA__*/', safe((src / 'data.js').read_text(encoding='utf-8')))
html = html.replace('/*__GAME__*/', safe((src / 'game.js').read_text(encoding='utf-8')))
out = root / 'index.html'
out.write_text(html, encoding='utf-8')
print(out, f'{out.stat().st_size/1e6:.2f} MB')
