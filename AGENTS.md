# Agent instructions — Naqa (naqa-om)

Vanilla-JS static store on GitHub Pages. Live: https://xmodyosef.github.io/naqa-om/
Read first: `docs/ENGINEERING-RULES.md` · `docs/DESIGN-LOCK.md` · `docs/LIVE.md` (shipped truth) · `docs/CODE-INDEX.md` (generated map) · `docs/DECISIONS.md` (decision log).

## Commands

```bash
NAQA_SKIP_SEO_BUILD=1 bash scripts/build-store.sh   # rebuild bundles + stamp version + CODE-INDEX
node scripts/verify-fixes.js                        # storefront assertions
node scripts/verify-admin.js                        # admin assertions
node scripts/verify-data.js                         # data + duplicate/dead gates
node scripts/verify-quality.js                      # quality ratchet: no new complexity/CSS debt vs baseline
node scripts/audit-pack.js                          # sizes, duplicates, dead code, hotspots (report only)
```

Never hand-edit generated files: `js/store.min.js`, `css/store.min.css`, `js/admin/buttons.bundle.js`, `docs/CODE-INDEX.md`, `barcode/` + `p/` SEO output.

## Boundaries (hard locks)

- **Orders**: cancel with confirm only; never delete an order. Orders go via `wa.me` links; no WhatsApp Cloud API.
- **Bilingual always**: AR + EN in the same change (store `T()`/`ui` in `js/core.js`; admin `js/admin/i18n/dict-ar.js` + `dict-en.js`, loaded before `js/admin/i18n.js`; never `document.write` there).
- **Version**: `version.txt` is the single source for every `?v=` (build stamps it). One bump per section, in the section-final PR only.
- **Design**: brand `#8d3048`; no carousel dots/thumbnails; category chips `الكل · عناية · وجه · شفاه · عيون · حواجب · أدوات · شعر` — no «عطور». Details: `docs/DESIGN-LOCK.md`.
- **Product images**: `imgs[0]` is a real packshot on pure white; gallery additions append only, never wipe. Full rule: `docs/PRODUCT_IMAGES_RULE.md`.
- **SEO pages**: `barcode/{SKU}/` are the full pages; `p/` and `/{SKU}/` are thin redirects. Do not re-run `scripts/build-seo-pages.js` in a way that drops existing redirects unless an SEO rebuild was explicitly requested.
- **Admin**: UID-gated, fail-closed; `#addProductBtn` and `#ordersSearchWrap` start `hidden`; `A.refreshProductsFromBundle` in `js/admin/core.js` stays a real top-level function; orders search only, 34px height, ≤220px width; no sidebar; no GitHub PAT in settings UI.
- **Hero**: single source `js/hero-swipe.js` (loads after the bundle). `installAuto`/`installNaqaHero` are IIFEs — never delete as "dead".
- **Bank transfer** stays hidden until name + IBAN are set (intentional).
- **Secrets/PII**: never print phone data, tokens, or key values; never commit `tmp/` or scratch folders.

## Workflow

- One item = one branch `fix/W-xx-short-name` from updated `main` → build → all three verify suites green → PR to `main`. Never push to `main`; never merge (owner merges after review).
- Local-only batching: push branches and open PRs only when the owner says «ادفع الدفعة» (or locks a stage explicitly).
- Queue and status: `docs/FIX-QUEUE.md`. Cloud-orders design: `docs/CLOUD-ORDERS-DESIGN.md`. Firebase: `docs/FIREBASE.md`, `docs/FIRESTORE-OVERRIDES.md`, `docs/FIRESTORE-HOW-TO-PUBLISH.md`. Maps: `docs/MAP.md`, `docs/STRUCTURE.md`. Deep audit: `docs/AUDIT-DEEP.md`.
