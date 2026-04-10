# املاین UI

فرانت‌اند پنل کاربری املاین با **React 18**، **TypeScript**، **Vite**، **TailwindCSS**، **React Router v6**، **TanStack Query v5** و **Axios**.

## ساختار پوشه

فقط همین پوشه **`frontend/`** ریشهٔ پروژهٔ Vite است.

اگر هنوز پوشهٔ خالی **`frontend/amline-ui`** را می‌بینید: محتویات قبلاً به **`frontend/`** منتقل شده است. آن پوشهٔ خالی را **بعد از بستن Cursor/ترمینال**هایی که مسیر را قفل کرده‌اند با Explorer یا `rmdir /s /q frontend\amline-ui` حذف کنید.

## پیش‌نیاز

- Node.js 18 یا جدیدتر
- npm یا yarn

## نصب و اجرا

```bash
cd E:/CTO/Amline_pro/frontend
npm install
npm run dev
```

برنامه روی پورت **3000** است. پروکسی `/api` به `http://localhost:8000` تنظیم شده است.

## بیلد

```bash
npm run build
npm run preview
```

## ساختار اصلی

- `src/pages/` — صفحات
- `src/components/` — UI و لایه‌بندی
- `src/lib/` — API، تاریخ شمسی، ویزارد قرارداد
- `src/contexts/` — تم، احراز هویت، Toast

## ذخیره‌سازی محلی

- `amline_token` — JWT دسترسی
- `amline_refresh_token` — توکن تازه‌سازی
- `amline_theme_pref` — تم
- `amline_contract_wizard_draft` — پیش‌نویس ویزارد
- `amline_advisor_registered` — آنبوردینگ مشاور
