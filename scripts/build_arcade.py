from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = (root / 'site/arcade/engine.mjs').read_text()
source = source.replace('export const ', 'const ').replace('export class ', 'class ').replace('export function ', 'function ')
template = (root / 'scripts/arcade.template.html').read_text()
assert template.count('__ENGINE__') == 1
(root / 'site/arcade/index.html').write_text(template.replace('__ENGINE__', source))
