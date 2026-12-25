<div dir="rtl">

# CodeNomad Font Studio

**ابزار محلی‌محور (Local-First) برای مدیریت فونت، بررسی کیفیت تایپوگرافی فارسی/عربی/RTL و مدیریت تایپوگرافی برند.**

[English (README.md)](./README.md) · فارسی

![License: MIT](https://img.shields.io/badge/license-MIT-0057FF.svg)
![Version](https://img.shields.io/badge/version-v0.1.0-0B1020.svg)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933.svg)
![Python](https://img.shields.io/badge/python-%3E%3D3.10-3776AB.svg)
![Zero Telemetry](https://img.shields.io/badge/privacy-local--first%20%7C%20zero%20telemetry-22C55E.svg)

---

## تصاویر محیط برنامه

| کاتالوگ و شروع سریع | آزمایشگاه برند (RTL و پیش‌نمایش ۹:۱۶ / ۱۶:۹) |
|---|---|
| ![Catalog & Onboarding](./docs/screenshots/catalog-onboarding.png) | ![Brand Lab RTL](./docs/screenshots/brand-lab-rtl.png) |

*در تصاویر بالا فقط از برندهای نمایشی و فونت‌های سیستم استفاده شده است و هیچ فایل فونت خصوصی توزیع نمی‌شود.*

---

## چرا تایپوگرافی فارسی در این ابزار محور اصلی است؟

بسیاری از ابزارهای مدیریت فونت، پشتیبانی از **فارسی، عربی و متن‌های راست‌به‌چپ (RTL)** را جدی نمی‌گیرند. **CodeNomad Font Studio** به‌طور ویژه برای ارزیابی واقعی تایپوگرافی فارسی طراحی شده است:

- بررسی دقیق حروف اختصاصی فارسی: **`پ، چ، ژ، گ، ک، ی`**
- بررسی **اعداد فارسی (`۰–۹`)** و نیم‌فاصله (**`ZWNJ / U+200C`**) و نشانه‌گذاری فارسی (`،` `؛` `؟` `«»`)
- تحلیل جداول **`GSUB` و `GPOS`** و اسکریپت `arab` / زبان `FAR `
- **تاکید صادقانه بر Shaping:** وجود گلیف‌ها هرگز به معنای شکل‌دهی (Shaping) صحیح فارسی نیست؛ بنابراین متن‌های واقعی فارسی، نیم‌فاصله‌ها، متن ترکیبی RTL/LTR و لیگاتور `لا` در محیط مرورگر قابل بررسی بصری هستند.
- کنترل محورهای **Variable Font** (مانند `wght` و `opsz`) روی فونت‌های فارسی متغیر.
- پیش‌نمایش واقعی قاب‌های ویدئویی **عمودی ۹:۱۶** (Reels/Shorts) و **افقی ۱۶:۹** (YouTube).

---

## قابلیت‌های کلیدی

- **استخراج متادیتا با FontTools:** خانواده، نام PostScript، وزن، حالت، فرمت، حجم و محورهای متغیر.
- **تشخیص فایل‌های تکراری:** تشخیص دقیق با **SHA-256** و همچنین شناسایی گروه‌های مشابه منطقی (خانواده + وزن + استایل) بدون حذف خودکار فایل‌ها.
- **عملکرد سریع روی آرشیوهای بزرگ:** صفحه‌بندی ۲۴تایی و بارگذاری تنبل (`FontFace` On-Demand + Cache) تا بیش از ۱,۰۰۰ فونت روان بماند.
- **مقایسه هم‌زمان تا ۴ فونت:** بررسی تیتر، متن بدنه، زیرنویس و اعداد در کنار جدول ویژگی‌های OpenType.
- **آزمایشگاه برند (Brand Lab):** شامل ۶ برند فرضی آماده + امکان **ساخت، ویرایش، کپی، ایمپورت، اکسپورت و حذف** برندهای دلخواه، ویرایش پالت رنگی و تخصیص ۶ نقش تایپوگرافی (`primary`, `secondary`, `headline`, `body`, `subtitle`, `numerical`).
- **علاقه‌مندی‌ها، شورت‌لیست‌ها و بکاپ/بازیابی:** ذخیره کاملاً محلی داخل پوشه `data/` (در `.gitignore`).
- **خروجی‌های متنوع:** JSON و CSV اینونتوری، گزارش تکراری‌ها، گزارش برندها، و **خروجی اختیاری سازگار با Remotion**.
- **بدون فونت تجاری یا نامعتبر داخلی:** هیچ فایل فونتی در مخزن منتشر نمی‌شود؛ لینک مخازن رسمی فونت‌های آزاد (SIL OFL) در [sample-fonts/README.md](./sample-fonts/README.md) قرار دارد.

---

## معماری

</div>

```mermaid
flowchart LR
  UI["رابط کاربری مرورگر (app/)<br/>بدون درخواست خارجی"] <-->|localhost 127.0.0.1| SRV["سرور ایمن Node.js<br/>scripts/server.mjs<br/>(Host/CSRF/CSP/Magic Bytes)"]
  SRV --> FS["فایل‌های محلی<br/>data/user-fonts/<br/>sample-fonts/"]
  SRV --> DATA["تنظیمات محلی<br/>data/brands.json<br/>data/studio-state.json"]
  SRV -->|spawn بدون shell| PY["اسکنر پایتون<br/>scripts/inventory.py<br/>(FontTools + Brotli)"]
  PY --> REP["گزارش‌ها<br/>data/reports/*.json, *.csv"]
  REP --> SRV
```

<div dir="rtl">

---

## نصب و اجرای سریع

> **وضعیت تست پلتفرم‌ها:** پلتفرم تاییدشده فعلی **Windows (Node 26, Python 3.15)** است. **macOS و Linux تا زمان پاس شدن تست‌های CI تاییدنشده (unverified) هستند.**

### پیش‌نیازها
- **Node.js** نسخه `20` یا بالاتر
- **Python** نسخه `3.10` یا بالاتر (به همراه `venv` و `pip`)

### ویندوز (PowerShell)
</div>

```powershell
git clone https://github.com/CodeNomadSV/codenomad-font-studio.git
cd codenomad-font-studio
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm start
```

<div dir="rtl">

### macOS / Linux
</div>

```bash
git clone https://github.com/CodeNomadSV/codenomad-font-studio.git
cd codenomad-font-studio
python3 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt
npm start
```

<div dir="rtl">

سپس آدرس زیر را در مرورگر باز کنید: **`http://127.0.0.1:4173`**

---

## حریم خصوصی، امنیت و لایسنس

- **کاملاً محلی و آفلاین:** سرور به‌صورت پیش‌فرض فقط روی `127.0.0.1` بالا می‌آید. هیچ فونت، داده یا تله‌متری به سرور خارجی ارسال نمی‌شود.
- **کنترل‌های امنیتی:** اعتبارسنجی هدر `Host`، محافظت در برابر `CSRF`، هدرهای `CSP`، جلوگیری از `Path Traversal`، بررسی **Magic Bytes** فایل‌های فونت آپلودشده و محدودیت حجم `20 MB` برای هر فایل.
- **تفاوت متادیتا با مجوز قانونی:** متادیتای لایسنس داخل فونت صرفاً اطلاع‌رسانی است (`legalVerification: "not-verified-by-tool"`) و اثبات قانونی حق استفاده تجاری یا بازنشر نیست.

---

## محدودیت‌های شناخته‌شده

- شکل‌دهی (Shaping) فارسی به‌صورت خودکار تایید نمی‌شود و نیازمند بررسی بصری است.
- فایل‌های مجموعه‌ای `.ttc` و فونت‌های قدیمی `.fon` اینونتوری می‌شوند اما در مرورگر به‌صورت مستقیم پیش‌نمایش داده نمی‌شوند.
- محیط UI در نسخه `v0.1.0` انگلیسی است، اما تمام پیش‌نمایش‌ها و تست‌های تایپوگرافی از فارسی، عربی و RTL کامل پشتیبانی می‌کنند.

---

## نقشه راه آینده (ML — برنامه‌ریزی‌شده، خارج از نسخه v0.1.0)

- موتور هوشمند پیشنهاد و جفت‌سازی فونت (فارسی–فارسی، فارسی–لاتین، لاتین–لاتین)، جستجوی شباهت بصری و امتیازدهی سازگاری — **در نسخه `v0.1.0` پیاده‌سازی نشده است**؛ جزئیات در [docs/ML_ROADMAP.md](./docs/ML_ROADMAP.md).
- گزارش خطا و پیشنهاد: [GitHub Issues](https://github.com/CodeNomadSV/codenomad-font-studio/issues)

---

## مجوز انتشار

کد منبع اصلی تحت مجوز **MIT** — کپی‌رایت ۲۰۲۶ **CodeNomad** منتشر می‌شود. برای جزئیات به [LICENSE](./LICENSE) و [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) مراجعه کنید.

</div>
