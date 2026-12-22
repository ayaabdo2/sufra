# شرح بروجكت سُفرة (Sufra) حتة حتة

الدليل ده معمول عشانك إنت: تفهم البروجكت كله، تشغّله، ترفعه أونلاين، وتدخل المناقشة وإنت فاهم كل حتة. اقرأه بالترتيب.

---

## 1. فكرة البروجكت في جملتين

**سُفرة** تطبيق توصيل أكل في القاهرة، زي طلبات: تشوف المطاعم وحالتها لايف (فاتح / زحمة / قافل)، تملا السلة، تدفع من المحفظة أو بالكارت، تتابع الأوردر وهو بيتطبخ، تشوف الطيار ماشي على الخريطة لحد باب البيت، تقيّم الأكل، ولو فيه حاجة ناقصة تكلم الدعم في شات لايف وياخدوا لك فلوسك في المحفظة.

كل ميزة من دول **سيرفيس منفصلة** (NestJS) ليها **داتابيز MongoDB لوحدها**، وكلهم ورا **API Gateway** واحد، والفرونت **Next.js**.

![الصورة الكاملة](diagrams/system.png)

---

## 2. مين عامل إيه (7 أعضاء × 2 سيرفيس)

| العضو | السيرفيسين | الميزة اللايف | الطريقة |
|---|---|---|---|
| 1 | restaurants + menus | حالة المطعم ووقت التوصيل بيتغيروا لايف عند كل الناس | **SSE** |
| 2 | carts + orders | تتبع الأوردر + شاشة المطبخ بيتحدثوا أول ما الحالة تتغير | **Long polling** |
| 3 | payments + wallet | بوابة الدفع بتبلّغنا بنتيجة الكارت | **Webhooks** |
| 4 | delivery + tracking | الطيار ماشي على خريطة القاهرة | **WebSockets** |
| 5 | reviews + ratings | التقييمات الجديدة بتظهر في خلال 5 ثواني | **Short polling** (مع ETag و 304) |
| 6 | support + chat | شات الدعم: رسايل، "بيكتب…"، "اتشافت"، مين أونلاين | **WebSockets** (ميزة تانية) |
| 7 | notifications + promotions | جرس الإشعارات الشخصي + العروض بتوصل للكل | **SSE** (ميزة تانية) |
| مشترك | gateway + auth + frontend | | |

**نقطة مهمة جداً للمناقشة:** المطلوب إن كل فرد يكون عنده real-time feature مختلفة، وكل feature تستخدم طريقة من الـ 5 طرق. إحنا 7 والطرق 5، يبقى لازم طريقتين يتكرروا. اللي اتكرر اتكرر **في ميزة مختلفة وسيرفيس مختلف وبشكل مختلف**:
- **SSE** عند عضو 1 = stream **عام** لكل الزوار عن حالة المطاعم. وعند عضو 7 = stream **شخصي لكل يوزر**، محمي بالـ JWT، ووراه inbox متخزن.
- **WebSockets** عند عضو 4 = السيرفر **بيبث** مكان الطيار كل ثانية (اتجاه واحد عملياً)، مع rooms: الزبون يشوف طياره بس، والـ dispatch يشوف الكل. وعند عضو 6 = **شات ذهاب وإياب** فيه typing و seen و presence.

لو الدكتور عايز السبعة مختلفين في الطريقة نفسها، ده مستحيل بـ 5 طرق، فخلي ردك جاهز بالكلام اللي فوق.

---

## 3. الطلب بيمشي إزاي؟ (أهم حتة تفهمها)

```
المتصفح (Next.js)  →  API Gateway :4000  →  السيرفيس المطلوبة  →  الداتابيز بتاعتها
```

1. **الفرونت مايعرفش غير عنوان واحد:** الـ Gateway. مثلاً `GET /api/restaurants`.
2. **الـ Gateway** (`services/api-gateway`) بيبص على أول جزء من الـ path ويوديه للسيرفيس الصح: `/api/restaurants` → restaurants-service، `/api/orders` → orders-service… (الجدول في `registry.ts`).
   - بيعدّي كمان الـ SSE والـ long polling (connections مفتوحة لفترة طويلة) والـ WebSockets (`/ws/tracking` و `/ws/support`).
   - بيضيف `X-Request-Id`، وعامل rate limit، و**بيمسح** هيدر `x-internal-key` من أي طلب جاي من برّه.
3. **السيرفيس** شغالة بالـ building blocks بتاعة Nest (الجزء 4)، وبتكلم الداتابيز بتاعتها بس.
4. كل رد بيرجع بنفس الشكل:
   ```json
   { "success": true, "service": "orders-service", "data": { ... }, "meta": { "durationMs": 3 } }
   ```

### اللوجين (Auth Service)
- `POST /api/auth/login` بيرجع **JWT** فيه: id، الاسم، الإيميل، والـ role (customer / staff / courier / admin).
- كل السيرفيسز عندها نفس `JWT_SECRET`، فكل سيرفيس تقدر **تتأكد من التوكن لوحدها** من غير ما تسأل الـ auth كل مرة. ده اسمه stateless authentication.

### السيرفيسز بتكلم بعض إزاي؟ (Integration)
- **مباشرة** (مش عن طريق الـ Gateway) بالدالة `callService()` في `src/common/http/internal-http.ts`.
- العناوين جاية من environment variables، مثلاً `ORDERS_SERVICE_URL`.
- الطلب الداخلي بيبعت هيدر `x-internal-key`، والـ endpoint الداخلي محمي بـ `InternalKeyGuard`.
- وبما إن الـ Gateway بيشيل الهيدر ده من أي طلب جاي من برّه، **محدش من المتصفح يقدر ينادي endpoint داخلي** حتى لو عرف المفتاح.

### رحلة أوردر واحد من الأول للآخر (احفظها: دي أقوى حاجة تشرحها)
1. الزبون يضيف أكل للسلة (**carts**، عضو 2). السلة بتسأل **menus** (عضو 1) عن السعر الحقيقي و**promotions** (عضو 7) عن الكوبون.
2. يدوس Place order: **orders** (عضو 2) بيعمل **saga**: ياخد السلة ← يتأكد المطعم فاتح من **restaurants** ← ياخد السعر النهائي من **menus** ← يتأكد من الكوبون ← ياخد منطقة التوصيل من **delivery** (عضو 4) ← يسجّل الأوردر ← يخصم من **wallet** (عضو 3). لو الخصم فشل (الرصيد مش كفاية مثلاً) الأوردر نفسه بيتمسح، فمفيش أوردر من غير فلوس (ده اسمه compensation). ولو المطعم رفض الأوردر أو الزبون لغاه قبل القبول، الفلوس بترجع المحفظة أوتوماتيك.
3. لو الدفع بالكارت: **payments** (عضو 3) يعمل صفحة MockPay، والبوابة بعدين تبعت **webhook** متوقّع، و payments تبعت webhook تاني لـ orders.
4. orders يزوّد ضغط المطبخ في **restaurants** ← حالة المطعم تتغير عند كل الناس بالـ **SSE**. ويبعت إشعار لـ **notifications** (عضو 7) ← الجرس يرن بالـ **SSE**.
5. المطبخ يدوس Accept / Cook / Ready ← صفحة الأوردر عند الزبون تتحدث فوراً بالـ **long polling**.
6. عند Ready: orders ينادي **delivery** ← يختار أقرب طيار فاضي ← **tracking** يبدأ الرحلة ويبعت مكان الطيار كل ثانية بالـ **WebSockets**.
7. الطيار يوصل ← delivery يقول لـ orders "delivered".
8. الزبون يكتب تقييم في **reviews** (عضو 5)، اللي بيتأكد من orders إن الأوردر بتاعه واتوصّل فعلاً ← **ratings** يحسب المتوسط ويبعته لـ restaurants ← صفحة التقييمات عند الناس تتحدث بالـ **short polling**.
9. لو حاجة ناقصة: تذكرة في **support** (عضو 6) ← شات لايف بالـ **WebSockets** ← الموظف يرجّع الفلوس في **wallet**.

ده بيوري إن كل الـ 7 أعضاء متكاملين فعلاً، مش كل واحد شغال لوحده.

---

## 4. الـ NestJS building blocks (السبعة المطلوبين)

خد orders-service كمثال، وكل السيرفيسز نفس الفكرة:

| الحتة | يعني إيه ببساطة | فين في الكود |
|---|---|---|
| **Module** | "العلبة" اللي بتجمع الكنترولر والسيرفيس والموديل | `orders.module.ts`, `app.module.ts` |
| **Controller** | بيستقبل الـ HTTP request ويحدد الـ route | `orders.controller.ts` |
| **Service** | البيزنس لوجيك والكلام مع الداتابيز | `orders.service.ts` |
| **DTO** | شكل البيانات اللي داخلة + قواعد الـ validation (`@IsIn`, `@MaxLength`…) | `orders.dto.ts` |
| **Pipe** | بيحوّل/يتحقق من الداتا **قبل** ما توصل للكنترولر | global `ValidationPipe` + `ParseVersionPipe` |
| **Guard** | بيقرر **مسموح ولا لأ** | `JwtAuthGuard`, `RolesGuard`, `OrderAccessGuard`, `WebhookSignatureGuard` |
| **Interceptor** | بيلف حوالين الطلب: قبل وبعد (لوج، توقيت، تعديل الرد) | `LongPollInterceptor` + `ResponseEnvelopeInterceptor` |

**ترتيب التنفيذ** (سؤال مناقشة كلاسيكي): Middleware → **Guards** → **Interceptors (قبل)** → **Pipes** → **Controller** → **Service** → **Interceptors (بعد)** → Exception filter لو فيه error.

كل عضو عنده pipe و interceptor و guard **من تأليفه**، مش بس الجاهزين. الجدول الكامل في دوكيومنت كل عضو (قسم 7). أمثلة حلوة تقولها:
- `CouponCodePipe` (عضو 2 و 7): بيحوّل `yalla 20` لـ `YALLA20`.
- `LuhnCardPipe` (عضو 3): بيتأكد من رقم الكارت بخوارزمية Luhn اللي البنوك بتستخدمها.
- `CleanCommentPipe` (عضو 5): بيخفي الشتايم في التقييم (`trash` → `t***h`).
- `ETagInterceptor` (عضو 5): بيخلي الـ short polling يرجع 304 لو مفيش جديد.
- `IdempotencyInterceptor` (عضو 3): لو دست Top up مرتين ورا بعض مايتعملش دفعتين.
- `SlaInterceptor` (عضو 6): بيحسب فاضل كام دقيقة على ميعاد الرد على التذكرة.
- `ReviewEligibilityGuard` (عضو 5): مينفعش تقيّم غير أوردر بتاعك واتوصّل فعلاً.
- `WsFleetGuard` (عضو 4): خريطة كل الطيارين للطيارين والموظفين بس.

---

## 5. كل عضو بالتفصيل

### عضو 1 — Restaurants + Menus (SSE)
- **restaurants-service:** المطاعم العشرة، مكان كل واحد على خريطة القاهرة، وحالته. القاعدة: لو فيه 4 أوردرات أو أكتر في المطبخ يبقى "Busy" أوتوماتيك، ووقت التوصيل = وقت التحضير + 3 دقايق لكل أوردر + 10. الموظف يقدر يقفل المطعم أو يرجعه "auto".
- **menus-service:** 60 صنف في 4 أقسام. هو **مرجع السعر**: وقت الدفع orders بيسأله عن السعر، فمحدش يقدر يغيّر السعر من المتصفح.
- **SSE:** `GET /api/restaurants/live/stream`. أول رسالة `snapshot` بكل المطاعم، وبعدين `status` مع كل تغيير، و `ping` كل 15 ثانية عشان الاتصال مايتقفلش.
- الصفحات: `/` و `/restaurants` (ISR + SSE)، `/restaurants/[slug]` (SSR + SSE)، `/cuisines` (SSG)، `/admin/restaurants` (CSR).

### عضو 2 — Carts + Orders (Long polling)
- **carts-service:** سلة لكل زبون، ومن مطعم واحد بس (لو ضفت من مطعم تاني بيقولك 409 إلا لو وافقت تفضّي السلة). بتحسب الإجمالي والخصم كل مرة.
- **orders-service:** الـ checkout saga (اتشرحت فوق) ودورة حياة الأوردر: placed → accepted → preparing → ready → picked_up → delivered.
- **Long polling:** `GET /api/orders/:id/wait?version=N`. لو الأوردر اتغير بعد الـ version ده يرد فوراً، لو لأ يمسك الطلب لحد 25 ثانية مستني. أول ما المطبخ يدوس، الطلب المستني يترد عليه في ملّي ثواني. والهيدر `X-Long-Poll-Held-Ms` بيقول الطلب استنى قد إيه.
- الصفحات: `/cart` و `/orders` (CSR)، `/orders/[id]` (SSR + long polling)، `/kitchen` (CSR + long polling)، `/popular` (ISR)، `/how-ordering-works` (SSG).

### عضو 3 — Payments + Wallet (Webhooks)
- **payments-service:** فيه بوابة دفع وهمية اسمها MockPay ليها صفحة checkout. لما الزبون يدفع، البوابة بتبعت **webhook** لـ payments متوقّع بـ HMAC-SHA256 (`x-mockpay-signature`). payments تتأكد من التوقيع والوقت (أقل من 5 دقايق)، وتسجل الحدث مرة واحدة بس، وبعدين تبعت **webhook تاني** متوقّع (`x-sufra-signature`) لـ orders أو wallet. لو فشل بتحاول 3 مرات، وكل محاولة متسجلة.
- **wallet-service:** الرصيد والتاريخ. الخصم atomic (مستحيل الرصيد يبقى بالسالب حتى لو طلبين جم في نفس اللحظة). كل عملية ليها `reference` فريد، فمستحيل نفس المرتجع يتعمل مرتين.
- الصفحات: `/payments/methods` (SSG)، `/payments/stats` (ISR)، `/payments/[id]` (SSR، فيها **Webhook timeline**)، `/wallet` (CSR)، `/admin/webhooks` (CSR، فيها زرار "Send again" يثبت الـ idempotency).

### عضو 4 — Delivery + Tracking (WebSockets)
- **delivery-service:** 9 مناطق في القاهرة برسوم توصيل، و8 طيارين. لما الأوردر يبقى Ready يختار **أقرب طيار فاضي** (مسافة Manhattan على شبكة الشوارع).
- **tracking-service:** يرسم طريق الطيار (من مكانه للمطعم ثم للزبون)، ويحركه خطوة كل tick (العجلة خطوة، الموتوسيكل والعربية خطوتين)، ويستنى شوية عند المطعم. ويبعت المكان على **WebSocket**.
- **WebSockets:** `io(GATEWAY, { path: "/ws/tracking", auth: { token } })`. الزبون يبعت `track_order` ← السيرفر يتأكد من orders إن الأوردر بتاعه ← يدخل room الأوردر ← يستقبل `location` كل ثانية. صفحة `/dispatch` تبعت `watch_fleet` وتشوف كل الطيارين.
- الصفحات: `/track/[orderId]` (SSR + WebSockets)، `/couriers` (ISR)، `/delivery-zones` (SSG)، `/dispatch` (CSR + WebSockets).

### عضو 5 — Reviews + Ratings (Short polling)
- **reviews-service:** تقييم لكل أوردر مرة واحدة بس، ولازم الأوردر يكون بتاعك واتوصّل (verified buyer). نجوم للأكل والتوصيل والعام، tags، تعليق، "helpful"، ورد من المطعم.
- **ratings-service:** يحسب المتوسطات وتوزيع النجوم، وترتيب **Bayesian**: مطعم واخد 5 من تقييمين مش هيسبق مطعم واخد 4.6 من خمسين. ويبعت المتوسط الجديد لـ restaurants.
- **Short polling:** صفحة التقييمات بتسأل كل 5 ثواني ومعاها `If-None-Match: "v3"`. لو مفيش جديد السيرفر يرد **304** من غير body، يعني السؤال تقريباً ببلاش. تحت الملخص في الصفحة فيه عدّاد بيوري كام سؤال وكام 304.
- الصفحات: `/restaurants/[slug]/reviews` (SSR + short polling)، `/top-rated` (ISR)، `/reviews/guidelines` (SSG)، `/my-reviews` (CSR).

### عضو 6 — Support + Chat (WebSockets، ميزة تانية)
- **support-service:** التذاكر. الأولوية بتتحدد لوحدها (تأخير، حاجة ناقصة، مشكلة دفع = high)، وميعاد الرد (SLA): high خلال 5 دقايق، normal خلال 15، low خلال 60. الموظف ياخد التذكرة، يرجّع فلوس للمحفظة، ويقفلها.
- **chat-service:** الشات جوه كل تذكرة. أول ما التذكرة تتفتح فيه رد أوتوماتيك من "Sufra Assistant".
- **WebSockets:** `path: "/ws/support"`. الأحداث: `join_ticket`، `send`، `typing`، `seen` ← والسيرفر يبعت `message`، `typing`، `seen`، `presence`. كل رسالة بتعدي على guard (لازم تكون في الأوضة) و interceptor (مش أكتر من 6 رسايل في 10 ثواني) و pipe (بيشيل الـ HTML).
- الصفحات: `/support` (SSG)، `/support/status` (ISR)، `/support/tickets` (CSR)، `/support/tickets/[id]` (SSR + WebSockets)، `/agent` (CSR + WebSockets).

### عضو 7 — Notifications + Promotions (SSE، ميزة تانية)
- **notifications-service:** صندوق الإشعارات، وstream شخصي لكل يوزر. كل السيرفيسز التانية بتبعت هنا (الأوردر اتقبل، الطيار في الطريق، الفلوس رجعت، المطعم رد على تقييمك…).
- **promotions-service:** الكوبونات: نسبة أو مبلغ ثابت أو توصيل مجاني، حد أدنى، لمطعم معين، عدد استخدامات، و**مرة واحدة لكل زبون** (unique index في الداتابيز على `CODE:userId`).
- **SSE:** الجرس بيفتح `EventSource` على `/api/notifications/stream?token=<jwt>` (التوكن في الـ query لأن EventSource مايقدرش يبعت headers). أول رسالة `hello` فيها عدد غير المقروء.
- الصفحات: `/offers` (ISR)، `/offers/[code]` (SSG بـ `generateStaticParams`)، `/notifications` (SSR)، `/admin/promotions` (CSR).

---

## 6. CSR / SSR / SSG / ISR (كل عضو عنده الأربعة)

| الطريقة | الصفحة بتتعمل إمتى | في الكود | مثال عندنا |
|---|---|---|---|
| **SSG** | مرة واحدة وقت الـ build | `export const dynamic = 'force-static'` (+ `generateStaticParams`) | `/cuisines`, `/delivery-zones`, `/offers/[code]` |
| **ISR** | static، وبتتجدد في الخلفية كل X ثانية | `export const revalidate = 30` | `/restaurants`, `/couriers`, `/top-rated` |
| **SSR** | على السيرفر مع كل request | `export const dynamic = 'force-dynamic'` | `/orders/[id]`, `/track/[orderId]`, `/notifications` |
| **CSR** | في المتصفح بعد ما الصفحة تفتح | `'use client'` + `useEffect` | `/cart`, `/wallet`, `/kitchen`, `/agent` |

- في **كل صفحة** فيه tag صغير تحت على الشمال مكتوب فيه طريقة الرندر واسم العضو. افتح أي صفحة في المناقشة ووريهولهم.
- صفحة `/system` فيها جدول بكل الصفحات وطريقة رندر كل واحدة، وحالة الـ 15 سيرفيس.
- لما تعمل `npm run build` في الفرونت، Next نفسه بيطبع جدول: `○` static، `●` SSG، `ƒ` dynamic (SSR)، والعمود Revalidate = ISR. **صوّره**: ده دليل قوي.
- الصفحات الـ SSR + real-time (زي التتبع): أول رسمة من السيرفر بالداتا الحالية، وبعدين الـ client بيكمل لايف. ده بيدي سرعة وداتا صح من أول لحظة.
- ملحوظة ذكية تقولها: صفحة `/restaurants` فيها فلتر بالمطبخ، والفلتر شغال في المتصفح (`useSearchParams`) مش على السيرفر، عشان لو قريناه على السيرفر الصفحة كانت هتتحول SSR وتبطل ISR.

---

## 7. تشغيل البروجكت على جهازك (Windows)

محتاج: **Node.js 22**، و**MongoDB** (الأسهل: كلاستر Atlas مجاني، الخطوات في الجزء 8، أو تنزّل MongoDB Community).

```bash
# 1) فك الضغط وافتح الفولدر في VS Code، وافتح terminal
copy .env.example .env
#    افتح .env وحط MONGODB_URI (لو Atlas حط اللينك بتاعه)

# 2) الباك اند كله (16 تطبيق) في terminal واحد
npm install
npm run dev
#    استنى لحد ما تشوف "listening" لكل السيرفيسز

# 3) terminal تاني: داتا تجريبية
npm run seed

# 4) (اختياري) اختبار شامل، لازم يطلع 59 passed
npm run e2e

# 5) terminal تالت: الفرونت
cd frontend
copy .env.example .env.local
npm install
npm run dev
#    افتح http://localhost:3000
```

الحسابات:

| الدور | الإيميل | الباسورد |
|---|---|---|
| زبون | customer@sufra.app | Customer@123 |
| موظف مطعم ودعم | staff@sufra.app | Staff@123 |
| طيار | courier@sufra.app | Courier@123 |
| أدمن | admin@sufra.app | Admin@123 |

وفي صفحة اللوجين فيه زراير تدخل بأي واحد فيهم بضغطة.

أوامر مفيدة:
- `npm run demo:live`: يطلع 4 أوردرات جديدة ويخلي 4 طيارين يتحركوا على الخريطة (افتح `/dispatch` بحساب الطيار).
- `npm run reset -- --yes`: يمسح كل داتابيزات سفرة (بعدها شغّل السيرفيسز تاني و `npm run seed`).

روابط مفيدة: حالة السيستم `http://localhost:4000/api/status`، الـ Swagger لأي سيرفيس `http://localhost:4101/docs` (غيّر البورت)، وصفحة `http://localhost:3000/system`.

---

## 8. الرفع أونلاين (Deployment)

الخطة: **MongoDB Atlas** للداتابيز، **Render** للـ 16 سيرفيس، **Vercel** للفرونت. كله مجاني. التفاصيل الكاملة بالإنجليزي في `docs/DEPLOYMENT.md`، والملخص:

1. **Atlas:** اعمل cluster مجاني M0 ← Database Access اعمل يوزر ← Network Access اختار **Allow access from anywhere (0.0.0.0/0)** ← خد الـ connection string (من غير اسم داتابيز).
2. **GitHub:** ارفع الفولدر كله في repo (ملف `.env` مش هيترفع، ده مقصود).
3. **Render:** New ← **Blueprint** ← اختار الـ repo. هيقرا `render.yaml` ويعمل الـ 16 سيرفيس مرة واحدة. هيطلب منك:
   - `MONGODB_URI` = لينك Atlas.
   - `FRONTEND_URL` = حط `http://localhost:3000` دلوقتي وغيّره بعد Vercel.
   - باقي الأسرار (JWT وغيره) بتتعمل أوتوماتيك.
4. افتح `https://sufra-gateway.onrender.com/api/status` (أو اللينك الحقيقي من الداشبورد) ← لازم 15/15 up.
   - لو فيه سيرفيس عناوين التانيين عندها فاضية: ادخل على السيرفيس ← Environment ← حط اللينك بإيدك (الجدول في DEPLOYMENT.md بيقولك مين محتاج مين).
5. **الداتا أونلاين** من جهازك (PowerShell):
   ```powershell
   $env:GATEWAY_URL="https://sufra-gateway.onrender.com"; npm run seed
   ```
6. **الفرونت:** على **Cloudflare** (الجزء اللي جاي) أو على **Vercel**: Add New ← Project ← نفس الـ repo ← **Root Directory = `frontend`** ← Environment Variable: `NEXT_PUBLIC_GATEWAY_URL` = لينك الـ gateway ← Deploy. (في الحالتين اعمل Deploy **بعد** الـ seed عشان صفحات SSG تتبني بداتا.)
7. ارجع Render ← payments ← حط لينك الفرونت (Cloudflare أو Vercel) في `FRONTEND_URL`.

### الفرونت على Cloudflare (مجاني، من غير فيزا)
الباك اند بيفضل على Render زي ما هو، والفرونت بس اللي بيترفع على **Cloudflare Workers**. المشروع متظبط لده خلاص (الملفات `wrangler.jsonc` و `open-next.config.ts` جوه `frontend`)، وجرّبته على نسخة Cloudflare المحلية، وكل الصفحات اشتغلت، والـ ISR بيتحدّث لوحده.

الأسهل إن Cloudflare نفسه يبني المشروع من GitHub، عشان أداة البناء مش مضمونة على Windows:
1. اعملي حساب مجاني على `dash.cloudflare.com`.
2. **مخزن الكاش:** من القايمة **Storage & databases ← Workers KV ← Create instance**، سمّيه `sufra-cache`، وانسخي الـ **ID** بتاعه.
3. افتحي `frontend/wrangler.jsonc` وحطي الـ ID مكان `PASTE_YOUR_KV_NAMESPACE_ID_HERE`، واعملي commit و push. (الـ ID مش سر، عادي يترفع.)
4. **Workers & Pages ← Create application ← Import a repository** ← وصّلي GitHub واختاري الـ repo.
5. املي الخانات كده بالظبط:
   - **Project name:** `sufra` (لازم يبقى نفس الاسم اللي في `wrangler.jsonc`)
   - **Root directory:** `frontend`
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - **Build variable:** `NEXT_PUBLIC_GATEWAY_URL` = لينك الـ gateway على Render
6. **Save and Deploy**. اللينك هيبقى زي `https://sufra.<اسمك>.workers.dev`.
7. ارجعي Render ← payments-service ← Environment ← حطي اللينك ده في `FRONTEND_URL`.

من دلوقتي أي push على GitHub بيبني ويرفع لوحده. التفاصيل بالإنجليزي في `docs/CLOUDFLARE.md`.

**حاجتين خلي بالك منهم:**
- **صحّي الباك اند قبل الـ Deploy** (`npm run warmup` أو افتحي `/api/status`)، لأن صفحات SSG و ISR بتجيب الداتا وقت البناء.
- **حد الخطة المجانية:** كل طلب ليه 10 ملّي ثانية من وقت المعالج (CPU). الصفحات المتكيّشة (SSG و ISR) مش بتاخد حاجة تقريباً، لكن صفحات SSR هي اللي بتشتغل أكتر. لو صفحة طلّعت Error **1102**، الحل يا اشتراك Workers Paid بـ 5 دولار في الشهر، يا ترفعي الفرونت على Vercel بدل Cloudflare.

**لو الدكتور سأل:** "ليه الباك اند مش على Cloudflare؟" قولي: السيرفيسز سيرفرات Node شغالة على طول (WebSockets و SSE واتصالات MongoDB)، وده على Cloudflare محتاج Containers، ودي متاحة في الخطة المدفوعة بس. فحطينا كل حاجة في المكان اللي يشغّلها ببلاش: الفرونت على Cloudflare، والسيرفيسز على Render، والداتابيز على Atlas.

### قبل المناقشة بـ 5 دقايق (مهم جداً!)
السيرفيسز المجانية على Render بتنام بعد 15 دقيقة من غير استخدام، وبتاخد حوالي دقيقة تصحى. صحّيهم:
```powershell
$env:GATEWAY_URL="https://sufra-gateway.onrender.com"; npm run warmup
```
أو افتح صفحة `/system` في الموقع واستنى لحد ما تبقى 15/15.

---

## 9. سيناريو العرض في المناقشة (اعمله بالترتيب ده)

جهّز 3 نوافذ: **(أ)** زبون `customer@sufra.app` — **(ب)** Incognito بحساب `staff@sufra.app` — **(ج)** نافذة تالتة بحساب `admin@sufra.app`.

1. **الصورة الكبيرة:** افتح `/system` ← 15 سيرفيس شغالين، كل واحدة بداتابيز لوحدها، وتحت جدول الصفحات وطريقة رندر كل واحدة.
2. **عضو 1 (SSE):** في (أ) افتح `/restaurants`. في (ب) افتح `/admin/restaurants` وخلّي Koshary Corner "busy" ← في (أ) اللون والوقت بيتغيروا لوحدهم. DevTools ← Network ← طلب `stream` نوعه `eventsource`.
3. **عضو 2 (Long polling):** في (أ) افتح Koshary Corner، ضيف أكل، ادخل السلة، حط الكوبون `yalla 20` (هيتحول لـ YALLA20 لوحده)، ادفع بالمحفظة ← صفحة الأوردر. في (ب) افتح `/kitchen` ← Accept ← Start cooking ← Ready. صفحة (أ) بتمشي خطوة خطوة فوراً. DevTools: طلب `wait` بيفضل pending لحد ما المطبخ يدوس.
4. **عضو 7 (SSE):** وانت بتعمل ده، الجرس في (أ) بيعد ويطلع toasts. من (ج) `/admin/promotions` اعمل عرض جديد ← بيظهر عند الكل فوراً. ممكن كمان تدوس "Flash alert".
5. **عضو 4 (WebSockets):** بعد Ready، في (أ) يظهر "Track live" ← الخريطة: الطيار ماشي، الخط الأحمر بيطول، العدّاد بينزل لحد "Delivered". لو عايز خريطة فيها كذا طيار: `npm run demo:live` وافتح `/dispatch` في (ج).
6. **عضو 5 (Short polling):** في (ج) افتح `/restaurants/koshary-corner/reviews` وسيبها. في (أ) افتح `/my-reviews` وقيّم الأوردر اللي لسه واصل ← خلال 5 ثواني التقييم يظهر في (ج) والنجوم تتحدث. DevTools: أغلب الطلبات **304**.
7. **عضو 6 (WebSockets):** في (أ) من صفحة الأوردر دوس "Get help" ← افتح تذكرة "Missing item". في (ب) افتح `/agent` ← خد التذكرة ← اكتب ← تظهر عند (أ) فوراً، و"is typing…" و"seen" شغالين. رجّع EGP 20 ← يظهر سطر في الشات عند الاتنين، والمحفظة عند (أ) تزيد.
8. **عضو 3 (Webhooks):** في (أ) افتح `/wallet` ← Top up ← صفحة MockPay ← Pay ← صفحة الإيصال فيها **Webhook timeline** (provider → payments، و payments → wallet، الاتنين 200). من (ج) `/admin/webhooks` دوس "Send again" ← الرصيد مايتغيرش (idempotency).
9. **الكود:** افتح أي سيرفيس ووريهم الـ 7 building blocks (الجدول في دوكيومنت العضو، قسم 7) والـ Swagger على `/docs`.
10. **الاختبارات:** `npm run e2e` ← 59 اختبار ناجح بيغطوا كل طرق الـ real-time والأمان والتكامل.

لو النت وحش في المناقشة: عندك فيديو جاهز `docs/video/Sufra-live-order.mp4` بيوري أوردر من المطبخ لحد الباب، وكل الصفحات متصورة في `docs/screenshots`.

---

## 10. أسئلة متوقعة + إجابات

**إيه الفرق بين microservices و monolith؟** كل سيرفيس بتتنشر لوحدها، ليها داتابيز لوحدها، ولو واحدة وقعت الباقي شغال (لو الشات وقع، الطلبات شغالة عادي). العيب: تعقيد أكتر في التكامل والنشر.

**ليه كل سيرفيس ليها داتابيز؟** عشان محدش يقرا جداول التاني مباشرة (loose coupling)؛ التواصل بالـ API بس. عشان كده الأوردر بيحتفظ بنسخة من اسم المطعم والأصناف والسعر وقت الطلب.

**إيه فايدة الـ API Gateway؟** نقطة دخول واحدة للفرونت، بيخفي عناوين السيرفيسز، CORS في مكان واحد، rate limiting، request id، وبيمنع الوصول للـ endpoints الداخلية.

**إزاي ضمنت إن الأوردر والفلوس مايتلخبطوش؟ (Saga)** الـ checkout بيمشي خطوة خطوة على كذا سيرفيس. بنسجّل الأوردر الأول، وبعدين نخصم من المحفظة؛ لو الخصم فشل بنمسح الأوردر (compensation). ولو المطعم رفض أو الزبون لغى، بنعمل refund ليه reference فريد فمستحيل يتعمل مرتين. مفيش distributed transaction بين داتابيزات مختلفة، فده الحل الطبيعي في microservices.

**الفرق بين SSE و WebSockets؟** SSE اتجاه واحد (سيرفر ← عميل)، HTTP عادي، reconnect أوتوماتيك، نص بس. WebSockets اتجاهين، بروتوكول مختلف بعد الـ upgrade، مناسب للشات والتفاعل.

**ليه التتبع WebSockets مش SSE، مع إنه اتجاه واحد تقريباً؟** لأن الزبون والـ dispatch بيبعتوا أوامر (`track_order` و `watch_fleet`) والسيرفر بيرد بـ acknowledgement، وبنستخدم rooms وصلاحيات على مستوى الرسالة (WsFleetGuard). ده كله جاهز في socket.io.

**الفرق بين short و long polling؟** short: بتسأل كل فترة ثابتة حتى لو مفيش جديد (وإحنا خففناه بالـ ETag و 304). long: بتسأل والسيرفر يمسك الطلب لحد ما يحصل جديد ← طلبات أقل وتحديث فوري.

**Webhook يعني إيه؟** "متتصلش بيا، أنا هتصل بيك": السيستم التاني بينادي URL عندك لما يحصل حدث. بنأمّنه بتوقيع HMAC + timestamp، وبنعالجه idempotent لأن الطرف التاني ممكن يبعت نفس الحدث مرتين.

**Idempotency يعني إيه؟** إن تنفيذ نفس العملية مرتين يدي نفس النتيجة كأنها اتنفذت مرة. عندنا: `processed_events` (payments)، `reference` فريد لكل حركة محفظة، `Idempotency-Key` header (top up)، `redemptionKey` (الكوبون مرة لكل زبون)، `orderId` فريد في التقييمات.

**إزاي منعت إن الرصيد يبقى بالسالب لو طلبين جم مع بعض؟** الخصم عملية واحدة atomic في MongoDB: `$inc` بشرط إن الرصيد ≥ المبلغ. لو الشرط مش متحقق مفيش حاجة بتتخصم. الداتابيز هي اللي بتضمن، مش الكود، فمفيش race condition.

**Guard ولا Interceptor ولا Pipe؟** Guard = مسموح/ممنوع. Pipe = تحويل وتحقق من الـ input. Interceptor = منطق حوالين التنفيذ (قبل وبعد) زي اللوج وتعديل الرد والـ ETag.

**لو السيرفيس شغالة على أكتر من instance؟** الـ listeners بتوع long polling و SSE في الميموري؛ مع أكتر من instance نحط Redis pub/sub ورا نفس الـ interface (`OrderEventsService`)، ونفس الكلام لـ socket.io (Redis adapter).

**ليه SSG للمطابخ و ISR للمطاعم؟** أنواع المطابخ مش بتتغير تقريباً ← SSG. قايمة المطاعم بتتغير كام مرة في اليوم ← ISR كل 30 ثانية، والحالة اللحظية بتيجي بالـ SSE. صفحة الأوردر محتاجة الحالة الحالية بالظبط ← SSR + long polling.

**الـ JWT متخزن فين؟** في cookie عشان صفحات SSR تقدر تقراه على السيرفر (`cookies()`)، وعشان الـ client يبعته Bearer ولـ socket.io. (في production حقيقي ممكن نخليه HttpOnly ونعمل proxy.)

---

## 11. حاجات لازم تعملها قبل التسليم

- [ ] في أول كل دوكيومنت عضو (`docs/member-*.md`) غيّر `<name>` و `<student id>` لاسم ورقم كل واحد.
- [ ] بعد الرفع، غيّر اللينكات في قسم 9 في كل دوكيومنت للينكات الحقيقية (Render بيدي `https://<name>.onrender.com`).
- [ ] صوّر جدول الـ build بتاع Next وحطه في الدوكيومنت لو حابب.
- [ ] جرّب سيناريو المناقشة كامل مرة على اللينكات الأونلاين.
- [ ] قبلها بـ 5 دقايق: `npm run warmup`.
