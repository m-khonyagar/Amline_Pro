# راهنمای استقرار پلتفرم املاین

## استقرار روی سرور

### 1. پیش‌نیازهای سرور

- Ubuntu 22.04 LTS (یا مشابه)
- Docker & Docker Compose
- Nginx (در صورت استفاده از reverse proxy خارج از Compose)
- SSL Certificate (Let's Encrypt) برای دامنهٔ واقعی

### 2. Clone پروژه

```bash
git clone https://github.com/amline/Amline_pro.git
cd Amline_pro
```

### 3. تنظیم متغیرهای محیطی

```bash
cp backend/.env.prod.example backend/.env
# ویرایش فایل .env با مقادیر واقعی (رمز DB، JWT، کلیدهای بیرونی)
nano backend/.env
```

قبل از استقرار، **`frontend/dist`** باید وجود داشته باشد:

```bash
cd frontend && npm ci && npm run build && cd ..
```

### 4. اجرا با Docker Compose (production)

```bash
docker-compose -f docker-compose.prod.yml up -d --build
```

پیکربندی nginx در این حالت از `docker/nginx.compose.conf` استفاده می‌کند (HTTP روی پورت ۸۰، استاتیک Vite و پروکسی `/api/` به بک‌اند).

### 5. اجرای Migration

```bash
docker-compose -f docker-compose.prod.yml exec backend alembic upgrade head
```

### 6. تنظیم SSL با Certbot (خارج از Compose یا همراه با nginx رسمی)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d api.amline.ir -d amline.ir
```

برای TLS کامل، می‌توانید از پیکربندی‌های `nginx/conf.d` در همین مخزن (با حجم‌های certbot) استفاده کنید و `docker-compose.prod.yml` را با آن هم‌راستا کنید.

### 7. مانیتورینگ (در صورت راه‌اندازی جداگانه)

- Grafana: `http://monitoring.amline.ir` (طبق زیرساخت شما)
- Jaeger: `http://tracing.amline.ir`
- Kibana: `http://logs.amline.ir`

## عیب‌یابی

### Backend متصل نمی‌شود

```bash
docker-compose -f docker-compose.prod.yml logs backend
```

### Database migration failed

```bash
docker-compose -f docker-compose.prod.yml exec backend alembic current
docker-compose -f docker-compose.prod.yml exec backend alembic history
```

### Redis connection error

```bash
docker-compose -f docker-compose.prod.yml exec redis redis-cli ping
```

### Nginx صفحهٔ خالی یا 502

- وجود `frontend/dist` را بررسی کنید.
- سرویس `backend` باید healthy باشد: `curl http://localhost:8000/health`
