import uuid
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, update, delete
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user, get_current_admin
from app.models.user import User
from app.models.blog import BlogPost, BlogCategory, BlogComment

router = APIRouter(tags=["Blog"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class PostCreate(BaseModel):
    title: str
    slug: str
    summary: Optional[str] = None
    content: str
    featured_image: Optional[str] = None
    gallery_images: List[str] = []
    category_id: Optional[uuid.UUID] = None
    tags: List[str] = []
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None
    read_time_minutes: int = 5
    is_published: bool = False


class PostUpdate(BaseModel):
    title: Optional[str] = None
    summary: Optional[str] = None
    content: Optional[str] = None
    featured_image: Optional[str] = None
    gallery_images: Optional[List[str]] = None
    category_id: Optional[uuid.UUID] = None
    tags: Optional[List[str]] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None
    read_time_minutes: Optional[int] = None
    is_published: Optional[bool] = None


class CategoryCreate(BaseModel):
    name: str
    slug: str
    description: Optional[str] = None
    icon: Optional[str] = None
    order: int = 0


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


class CommentCreate(BaseModel):
    content: str
    parent_id: Optional[uuid.UUID] = None


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _post_out(p: BlogPost, include_content: bool = False) -> dict:
    out = {
        "id": str(p.id), "title": p.title, "slug": p.slug,
        "summary": p.summary, "featured_image": p.featured_image,
        "gallery_images": p.gallery_images or [],
        "category_id": str(p.category_id) if p.category_id else None,
        "author_id": str(p.author_id),
        "view_count": p.view_count, "like_count": p.like_count,
        "comment_count": p.comment_count,
        "read_time_minutes": p.read_time_minutes,
        "is_published": p.is_published, "tags": p.tags,
        "meta_title": p.meta_title, "meta_description": p.meta_description,
        "meta_keywords": p.meta_keywords,
        "published_at": p.published_at.isoformat() if p.published_at else None,
        "created_at": p.created_at.isoformat(),
    }
    if include_content:
        out["content"] = p.content
    return out


def _cat_out(c: BlogCategory) -> dict:
    return {
        "id": str(c.id), "name": c.name, "slug": c.slug,
        "description": c.description, "icon": c.icon,
        "order": c.order, "is_active": c.is_active,
    }


def _comment_out(c: BlogComment) -> dict:
    return {
        "id": str(c.id), "user_id": str(c.user_id),
        "content": c.content, "is_approved": c.is_approved,
        "parent_id": str(c.parent_id) if c.parent_id else None,
        "created_at": c.created_at.isoformat(),
    }


# ─── Public: Categories ───────────────────────────────────────────────────────

@router.get("/blog/categories")
async def get_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(BlogCategory).where(BlogCategory.is_active == True).order_by(BlogCategory.order)
    )
    return {"categories": [_cat_out(c) for c in result.scalars().all()]}


# ─── Public: Posts ────────────────────────────────────────────────────────────

@router.get("/blog/posts")
async def get_blog_posts(
    category: Optional[str] = Query(None, description="slug دسته‌بندی"),
    tag: Optional[str] = None,
    search: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    q = select(BlogPost).where(BlogPost.is_published == True)

    if category:
        cat_r = await db.execute(select(BlogCategory).where(BlogCategory.slug == category))
        cat = cat_r.scalar_one_or_none()
        if cat:
            q = q.where(BlogPost.category_id == cat.id)

    if search:
        q = q.where(or_(
            BlogPost.title.ilike(f"%{search}%"),
            BlogPost.summary.ilike(f"%{search}%"),
        ))

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(BlogPost.published_at.desc()).offset((page - 1) * limit).limit(limit)
    posts = (await db.execute(q)).scalars().all()

    return {
        "posts": [_post_out(p) for p in posts],
        "total": total, "page": page,
        "pages": (total + limit - 1) // limit,
    }


@router.get("/blog/posts/featured")
async def get_featured_posts(
    limit: int = Query(3, ge=1, le=10),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(BlogPost).where(BlogPost.is_published == True)
        .order_by(BlogPost.view_count.desc()).limit(limit)
    )
    return {"featured_posts": [_post_out(p) for p in result.scalars().all()]}


@router.get("/blog/posts/recent")
async def get_recent_posts(
    limit: int = Query(5, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(BlogPost).where(BlogPost.is_published == True)
        .order_by(BlogPost.published_at.desc()).limit(limit)
    )
    return {"recent_posts": [_post_out(p) for p in result.scalars().all()]}


@router.get("/blog/posts/{slug}")
async def get_blog_post(slug: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(BlogPost).where(and_(BlogPost.slug == slug, BlogPost.is_published == True))
    )
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")

    post.view_count += 1
    await db.flush()

    # مقالات مرتبط
    related = []
    if post.category_id:
        rel_r = await db.execute(
            select(BlogPost).where(and_(
                BlogPost.category_id == post.category_id,
                BlogPost.id != post.id,
                BlogPost.is_published == True,
            )).limit(3)
        )
        related = [_post_out(p) for p in rel_r.scalars().all()]

    out = _post_out(post, include_content=True)
    out["related_posts"] = related
    return out


# ─── Public: Comments ─────────────────────────────────────────────────────────

@router.get("/blog/posts/{post_id}/comments")
async def get_post_comments(post_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(BlogComment).where(and_(
            BlogComment.post_id == post_id,
            BlogComment.is_approved == True,
            BlogComment.parent_id == None,
        )).order_by(BlogComment.created_at.asc())
    )
    return {"comments": [_comment_out(c) for c in result.scalars().all()]}


@router.post("/blog/posts/{post_id}/comments", status_code=status.HTTP_201_CREATED)
async def add_comment(
    post_id: uuid.UUID,
    body: CommentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    post_r = await db.execute(
        select(BlogPost).where(and_(BlogPost.id == post_id, BlogPost.is_published == True))
    )
    if not post_r.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")

    comment = BlogComment(post_id=post_id, user_id=current_user.id,
                          content=body.content, parent_id=body.parent_id)
    db.add(comment)
    await db.flush()
    return {"id": str(comment.id), "message": "نظر شما پس از تأیید نمایش داده می‌شود"}


@router.post("/blog/posts/{post_id}/like")
async def like_post(
    post_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogPost).where(BlogPost.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")
    post.like_count += 1
    await db.flush()
    return {"like_count": post.like_count}


# ─── Admin: Categories ────────────────────────────────────────────────────────

@router.get("/admin/blog/categories")
async def admin_list_categories(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogCategory).order_by(BlogCategory.order))
    return {"categories": [_cat_out(c) for c in result.scalars().all()]}


@router.post("/admin/blog/categories", status_code=status.HTTP_201_CREATED)
async def create_category(
    body: CategoryCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    cat = BlogCategory(**body.model_dump())
    db.add(cat)
    await db.flush()
    await db.refresh(cat)
    return _cat_out(cat)


@router.put("/admin/blog/categories/{cat_id}")
async def update_category(
    cat_id: uuid.UUID,
    body: CategoryUpdate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogCategory).where(BlogCategory.id == cat_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="دسته‌بندی یافت نشد")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(cat, field, value)
    await db.flush()
    return _cat_out(cat)


@router.delete("/admin/blog/categories/{cat_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    cat_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogCategory).where(BlogCategory.id == cat_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="دسته‌بندی یافت نشد")
    await db.delete(cat)
    await db.flush()


# ─── Admin: Posts ─────────────────────────────────────────────────────────────

@router.get("/admin/blog/posts")
async def admin_list_posts(
    is_published: Optional[bool] = None,
    category_id: Optional[uuid.UUID] = None,
    search: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(BlogPost)
    if is_published is not None:
        q = q.where(BlogPost.is_published == is_published)
    if category_id:
        q = q.where(BlogPost.category_id == category_id)
    if search:
        q = q.where(BlogPost.title.ilike(f"%{search}%"))

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(BlogPost.created_at.desc()).offset((page - 1) * limit).limit(limit)
    posts = (await db.execute(q)).scalars().all()
    return {"posts": [_post_out(p) for p in posts], "total": total, "page": page}


@router.post("/admin/blog/posts", status_code=status.HTTP_201_CREATED)
async def create_post(
    body: PostCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    data = body.model_dump()
    if data.get("is_published") and not data.get("published_at"):
        data["published_at"] = datetime.now(timezone.utc)
    post = BlogPost(author_id=current_user.id, **data)
    db.add(post)
    await db.flush()
    await db.refresh(post)
    return _post_out(post, include_content=True)


@router.put("/admin/blog/posts/{post_id}")
async def update_post(
    post_id: uuid.UUID,
    body: PostUpdate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogPost).where(BlogPost.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(post, field, value)
    if body.is_published and not post.published_at:
        post.published_at = datetime.now(timezone.utc)
    await db.flush()
    return _post_out(post, include_content=True)


@router.delete("/admin/blog/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(
    post_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogPost).where(BlogPost.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")
    await db.delete(post)
    await db.flush()


@router.patch("/admin/blog/posts/{post_id}/publish")
async def publish_post(
    post_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogPost).where(BlogPost.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")
    post.is_published = True
    post.published_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "مقاله منتشر شد", "published_at": post.published_at.isoformat()}


@router.patch("/admin/blog/posts/{post_id}/unpublish")
async def unpublish_post(
    post_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogPost).where(BlogPost.id == post_id))
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="مقاله یافت نشد")
    post.is_published = False
    await db.flush()
    return {"message": "مقاله از حالت انتشار خارج شد"}


# ─── Admin: Comments ──────────────────────────────────────────────────────────

@router.get("/admin/blog/comments")
async def admin_list_comments(
    is_approved: Optional[bool] = None,
    post_id: Optional[uuid.UUID] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(BlogComment)
    if is_approved is not None:
        q = q.where(BlogComment.is_approved == is_approved)
    if post_id:
        q = q.where(BlogComment.post_id == post_id)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(BlogComment.created_at.desc()).offset((page - 1) * limit).limit(limit)
    comments = (await db.execute(q)).scalars().all()
    return {"comments": [_comment_out(c) for c in comments], "total": total, "page": page}


@router.patch("/admin/blog/comments/{comment_id}/approve")
async def approve_comment(
    comment_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogComment).where(BlogComment.id == comment_id))
    comment = result.scalar_one_or_none()
    if not comment:
        raise HTTPException(status_code=404, detail="نظر یافت نشد")
    comment.is_approved = True
    await db.flush()
    return {"message": "نظر تأیید شد"}


@router.delete("/admin/blog/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BlogComment).where(BlogComment.id == comment_id))
    comment = result.scalar_one_or_none()
    if not comment:
        raise HTTPException(status_code=404, detail="نظر یافت نشد")
    await db.delete(comment)
    await db.flush()
