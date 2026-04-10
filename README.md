# 🏠 پلتفرم املاین (Amline) - نسخه 8.0 Enterprise

## معرفی

پلتفرم هوشمند معاملات ملکی با پشتیبانی از 6 نوع قرارداد، 3 پنل تخصصی، و یکپارچگی با سامانه‌های دولتی.

## ویژگی‌های اصلی

- ✅ 6 نوع قرارداد (اجاره، فروش، معاوضه، ساخت، پیش‌فروش، اجاره به شرط تملیک)
- ✅ پنل کاربر، مشاور، ادمین
- ✅ امضای دیجیتال OTP-based
- ✅ کد رهگیری خودنویس
- ✅ کیف پول هوشمند
- ✅ چت و اسناد اشتراکی
- ✅ اپ موبایل React Native
- ✅ PWA با قابلیت آفلاین

## تکنولوژی‌ها

- **Backend:** FastAPI, PostgreSQL, Redis, Celery
- **Frontend:** React, Vite, TailwindCSS, PWA
- **Mobile:** React Native
- **Infra:** Docker, Kubernetes, Jaeger, ELK, Prometheus

## نصب و راه‌اندازی

### پیش‌نیازها

- Docker & Docker Compose
- Node.js 18+
- Python 3.11+

### راه‌اندازی با Docker Compose (توسعه)

```bash
git clone <repo>
cd Amline_pro
cp backend/.env.example backend/.env
docker-compose up -d
docker-compose exec backend alembic upgrade head
```

### استقرار production

```bash
cp backend/.env.prod.example backend/.env
# مقادیر را تنظیم کنید، سپس:
docker-compose -f docker-compose.prod.yml up -d
docker-compose -f docker-compose.prod.yml exec backend alembic upgrade head
```

جزئیات بیشتر: [DEPLOYMENT.md](./DEPLOYMENT.md)

### راه‌اندازی Frontend (توسعه محلی)

```bash
cd frontend
npm install
npm run dev
```

### راه‌اندازی Mobile App

```bash
cd AmlineMobile
npm install
npx react-native run-android
```

## مستندات API

Swagger UI: `http://localhost:8000/docs`

## Contributors

- Amline Team

## License

Proprietary - All rights reserved
