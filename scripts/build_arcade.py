from pathlib import Path
from shutil import copy2

root = Path(__file__).resolve().parents[1]
source = (root / 'site/arcade/engine.mjs').read_text()
source = source.replace('export const ', 'const ').replace('export class ', 'class ').replace('export function ', 'function ')
template = (root / 'scripts/arcade.template.html').read_text()
assert template.count('__ENGINE__') == 1
(root / 'site/arcade/index.html').write_text(template.replace('__ENGINE__', source))

published_assets = root / 'site/assets'
published_assets.mkdir(exist_ok=True)
for font in ('retro_font.woff2', 'retro_font_fancy.woff2'):
    copy2(root / 'assets' / font, published_assets / font)
copy2(root / 'assets' / 'wall_tex.png', published_assets / 'wall_tex.png')
