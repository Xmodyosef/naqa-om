# نقاء — Naqa (عُمان)

متجر عناية ومكياج ثابت على GitHub Pages. الطلب عبر واتساب.

**الحي على الإنتاج:** [docs/LIVE.md](docs/LIVE.md)  
**طلب الفحص:** [docs/AUDIT-BRIEF.md](docs/AUDIT-BRIEF.md) · **فحص عميق:** [docs/AUDIT-DEEP.md](docs/AUDIT-DEEP.md)  
**قواعد الوكلاء:** [AGENTS.md](AGENTS.md) · [docs/ENGINEERING-RULES.md](docs/ENGINEERING-RULES.md) · [docs/DESIGN-LOCK.md](docs/DESIGN-LOCK.md)

## روابط
- المتجر: https://xmodyosef.github.io/naqa-om/
- المستودع: https://github.com/Xmodyosef/naqa-om

## الكتالوج بالأرقام
- **307 منتجات** في **59 ماركة** (حتى 2026-12-04). الأعداد تُحسب من `data/products.cards.js` بعد البناء، لا تُكتب يدوياً في أي مكان آخر.
- مصادر الصور (`data/product-image-sources.json`): 50 هيكل توثيق جاهزاً بانتظار روابط المصدر (ثلاثة روابط HTTPS مباشرة لكل منتج قبل أي صورة جديدة)؛ الصور الحالية packshots أصلية سبقت التوثيق.

## ملفات أساسية
| ملف | دور |
|-----|-----|
| `index.html` | هيكل المتجر + كاش `?v=` |
| `js/store.min.js` / `css/store.min.css` | ما يشغّل الزبونة (بعد البناء) |
| `admin.html` | لوحة الإدارة |
| `data/products*.js` | الكتالوج |
| `scripts/build-store.sh` | بناء JS/CSS المتجر |
| `docs/CODE-INDEX.md` | خريطة الكود (تتحدّث مع كل بناء) |
| `docs/DECISIONS.md` | سجل القرارات |
| `scripts/audit-pack.js` | تقرير أحجام/تكرار/ميت/hotspots (`node scripts/audit-pack.js`) |

## تعديل سريع
- منتج/سعر → مصادر الكتالوج ثم بناء الحزمة
- نص متجر → `js/core.js` (`ui` / `T`)
- واتساب → `js/config.js`
- شكل → `css/store/*` ثم `bash scripts/build-store.sh` + رفع `?v=`

خريطة الملفات: [docs/MAP.md](docs/MAP.md)
