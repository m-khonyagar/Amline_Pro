"""
seed_blog.py - ایجاد داده‌های اولیه بلاگ
اجرا: docker-compose exec backend python /app/scripts/seed_blog.py
"""
import asyncio
import sys
sys.path.insert(0, "/app")

from app.core.database import AsyncSessionLocal
from app.models.blog import BlogCategory, BlogPost
from sqlalchemy import select


DEFAULT_CATEGORIES = [
    {"name": "اخبار", "slug": "news", "icon": "newspaper", "order": 1,
     "description": "آخرین اخبار بازار مسکن"},
    {"name": "راهنما", "slug": "guide", "icon": "book", "order": 2,
     "description": "راهنمای خرید، فروش و اجاره ملک"},
    {"name": "قوانین", "slug": "rules", "icon": "scale", "order": 3,
     "description": "قوانین و مقررات ملکی"},
    {"name": "بازار ملک", "slug": "market", "icon": "chart", "order": 4,
     "description": "تحلیل و بررسی بازار مسکن"},
    {"name": "مقالات تخصصی", "slug": "expert", "icon": "star", "order": 5,
     "description": "مقالات تخصصی کارشناسان"},
]

SAMPLE_POSTS = [
    {
        "title": "راهنمای کامل اجاره آپارتمان در تهران",
        "slug": "rent-apartment-tehran-guide",
        "summary": "همه چیزی که باید قبل از اجاره آپارتمان در تهران بدانید",
        "content": "<p>اجاره آپارتمان در تهران نیازمند آگاهی از قوانین و بازار است...</p>",
        "tags": ["اجاره", "تهران", "راهنما"],
        "read_time_minutes": 8,
        "is_published": True,
        "meta_title": "راهنمای اجاره آپارتمان تهران",
        "meta_description": "راهنمای جامع اجاره آپارتمان در تهران",
        "category_slug": "guide",
    },
    {
        "title": "قانون موجر و مستاجر ۱۳۷۶ چه می‌گوید؟",
        "slug": "landlord-tenant-law-1376",
        "summary": "بررسی کامل قانون روابط موجر و مستاجر مصوب ۱۳۷۶",
        "content": "<p>قانون روابط موجر و مستاجر مصوب ۱۳۷۶ یکی از مهم‌ترین قوانین ملکی است...</p>",
        "tags": ["قانون", "موجر", "مستاجر"],
        "read_time_minutes": 12,
        "is_published": True,
        "meta_title": "قانون موجر و مستاجر ۱۳۷۶",
        "meta_description": "بررسی قانون روابط موجر و مستاجر",
        "category_slug": "rules",
    },
]


async def seed():
    async with AsyncSessionLocal() as db:
        # ایجاد دسته‌بندی‌ها
        created_cats = 0
        cat_map = {}
        for cat_data in DEFAULT_CATEGORIES:
            existing = await db.execute(
                select(BlogCategory).where(BlogCategory.slug == cat_data["slug"])
            )
            if not existing.scalar_one_or_none():
                cat = BlogCategory(**cat_data)
                db.add(cat)
                await db.flush()
                cat_map[cat_data["slug"]] = cat.id
                created_cats += 1
            else:
                existing_cat = (await db.execute(
                    select(BlogCategory).where(BlogCategory.slug == cat_data["slug"])
                )).scalar_one()
                cat_map[cat_data["slug"]] = existing_cat.id

        # ایجاد مقالات نمونه
        created_posts = 0
        for post_data in SAMPLE_POSTS:
            existing = await db.execute(
                select(BlogPost).where(BlogPost.slug == post_data["slug"])
            )
            if not existing.scalar_one_or_none():
                cat_slug = post_data.pop("category_slug", None)
                from datetime import datetime, timezone
                post_data["published_at"] = datetime.now(timezone.utc) if post_data.get("is_published") else None
                # نیاز به author_id داریم - از اولین admin استفاده می‌کنیم
                from app.models.user import User, UserRole
                admin = (await db.execute(
                    select(User).where(User.role == UserRole.admin).limit(1)
                )).scalar_one_or_none()
                if admin:
                    post = BlogPost(
                        author_id=admin.id,
                        category_id=cat_map.get(cat_slug),
                        **post_data,
                    )
                    db.add(post)
                    created_posts += 1

        await db.commit()
        print(f"✅ Seed complete: {created_cats} categories, {created_posts} posts created")


if __name__ == "__main__":
    asyncio.run(seed())
