#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
APP=(js/config.js js/scroll-lock.js js/theme.js js/brands-logos.js js/core.js js/features/wish-concerns.js js/features/catalogs.js js/features/bundles.js js/features/reviews.js js/features/quiz.js js/features/boot.js data/oman-areas.js js/extras.js js/render/cards.js js/render/main.js js/sheet/carousel.js js/sheet/panel.js js/cart.js js/a11y.js js/app.js)
: > /tmp/app.concat.js
for f in "${APP[@]}"; do cat "$f" >> /tmp/app.concat.js; echo ";" >> /tmp/app.concat.js; done
npx --yes terser@5.51.4 /tmp/app.concat.js -c passes=2 -m --safari10 -o js/store.min.js
node scripts/build-products-bundle.js
# W-36: admin buttons bundle is generated, never hand-edited
: > js/admin/buttons.bundle.js
for f in bind home orders products customers finance reviews settings; do
  echo "/* ===== ${f}.js ===== */" >> js/admin/buttons.bundle.js
  cat "js/admin/buttons/${f}.js" >> js/admin/buttons.bundle.js
  echo "" >> js/admin/buttons.bundle.js
done
# css
python3 - <<'PY'
import re
from pathlib import Path
parts=[Path(p).read_text() for p in [
 'css/store/base.css','css/store/cart-chrome.css','css/store/sheet.css','css/store/features.css','css/store/a11y.css']]
css='\n'.join(parts)
css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
# Protect calc()/min()/max()/clamp() spans before minifying: CSS requires
# whitespace around + and - inside them (e.g. calc(72px + env(...))).
protected=[]
def protect(m):
    protected.append(m.group(0))
    return '\x00%d\x00' % (len(protected)-1)
css=re.sub(r'\b(?:calc|min|max|clamp)\((?:[^()]|\([^()]*\))*\)', protect, css)
css=re.sub(r'\s+',' ',css)
css=re.sub(r'\s*([{}:;,>+~])\s*',r'\1',css).replace(';}','}').strip()
for i,span in enumerate(protected):
    span=re.sub(r'\s+',' ',span)
    span=re.sub(r'\s*([(),])\s*',r'\1',span)
    span=re.sub(r'\s*\+\s*',' + ',span)
    span=re.sub(r'(?<=[\d%)])\s*-\s*(?=[\d(a-zA-Z])',' - ',span)
    css=css.replace('\x00%d\x00' % i, span)
Path('css/store.min.css').write_text(css+'\n')
print('built store.min.css', len(css), 'store.min.js', Path('js/store.min.js').stat().st_size)
PY
echo OK
# SEO pages are build-time snapshots (AGENTS §29): rebuild only on explicit
# request via NAQA_BUILD_SEO=1. NAQA_SKIP_SEO_BUILD=1 still forces a skip.
if [[ "${NAQA_BUILD_SEO:-0}" == "1" && "${NAQA_SKIP_SEO_BUILD:-0}" != "1" ]]; then
  node scripts/build-seo-pages.js
fi
# W-24: stamp every cache key from version.txt (single source) before verifying.
node scripts/stamp-version.js
# R-A: refresh docs/CODE-INDEX.md so the code map never goes stale.
node scripts/build-code-index.js
node scripts/verify-fixes.js
