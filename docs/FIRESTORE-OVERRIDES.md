# مزامنة المنتجات بدون رمز GitHub

## تفعيل Firestore (مرة واحدة)
1. Firebase Console → مشروع **naqa-om**
2. Build → **Firestore Database** → Create database → **production** → location قريبة (مثلاً `asia-south1` أو default)
3. Rules → الصقي محتوى ملف [`firestore.rules`](../firestore.rules) في جذر المستودع **كاملاً كما هو** — هو مصدر الحقيقة الوحيد للقواعد.
4. Publish

> ⚠️ **تحذير أمان:** لا تكتبي قواعد مختصرة من عندك، وخصوصاً لا تفتحي الكتابة لأي مستخدم مسجّل (`allow write: if request.auth != null`) — هذا يسمح لأي حساب مسجّل بتعديل أسعار المتجر ومخزونه وإخفاء منتجاته. القواعد الصحيحة في `firestore.rules` تسمح بالكتابة لحساب الإدارة فقط (UID محدد)، والقراءة العامة للمتجر فقط.

## النتيجة
- تسجّلين دخول اللوحة → تعدّلين سعر/كمية/إخفاء → **ينحفظ تلقائياً** على الحساب (Firestore)
- المتجر يقرأ نفس البيانات للزبائن
- **ما تحتاجين رمز GitHub** لهذا الغرض

→ قواعد الأمان: [`firestore.rules`](../firestore.rules) · شرح Firebase: [FIREBASE.md](./FIREBASE.md) · خطوات النشر: [FIRESTORE-HOW-TO-PUBLISH.md](./FIRESTORE-HOW-TO-PUBLISH.md)
