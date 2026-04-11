"""
Admin Panel یکپارچه - کنترل کامل پلتفرم
شامل: مالی، آژانس، اعلان، محتوا، امنیت، گزارش
"""
import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, update
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_admin, get_current_active_user
from app.models.user import User, UserRole
from app.models.wallet import Wallet, WalletTransaction, TransactionType
from app.models.withdraw import WithdrawRequest, WithdrawStatus
from app.models.agency import Agency, AgencyMember, AgencyStatus
from app.models.notification import Notification, NotificationType
from app.models.rating import Rating
from app.models.property import Property, PropertyStatus
from app.models.audit_log import AuditLog
from app.models.setting import SystemSetting
from app.services.user_notification import UserNotificationService

router = APIRouter(tags=["Admin Panel"])


async def _audit(db, admin_id, action, resource_type, resource_id=None, details=None):
    db.add(AuditLog(user_id=admin_id, action=action, resource_type=resource_type,
                    resource_id=resource_id, details=details))


# ═══════════════════════════════════════════════════════════════════════════════
# 1. FINANCIAL MANAGEMENT - مدیریت مالی
# ═══════════════════════════════════════════════════════════════════════════════

@router.get("/admin/finance/wallets")
async def list_wallets(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    min_balance: Optional[int] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """لیست کیف پول‌های کاربران"""
    q = select(Wallet)
    if min_balance:
        q = q.where(Wallet.balance >= min_balance)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Wallet.balance.desc()).offset((page - 1) * limit).limit(limit)
    wallets = (await db.execute(q)).scalars().all()
    return {
        "wallets": [{"id": str(w.id), "user_id": str(w.user_id),
                     "balance": w.balance, "currency": w.currency} for w in wallets],
        "total": total, "page": page,
    }


@router.get("/admin/finance/transactions")
async def list_transactions(
    user_id: Optional[uuid.UUID] = None,
    tx_type: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """لیست تراکنش‌های مالی"""
    q = select(WalletTransaction)
    if user_id:
        wallet_r = await db.execute(select(Wallet).where(Wallet.user_id == user_id))
        wallet = wallet_r.scalar_one_or_none()
        if wallet:
            q = q.where(WalletTransaction.wallet_id == wallet.id)
    if tx_type:
        q = q.where(WalletTransaction.type == tx_type)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(WalletTransaction.created_at.desc()).offset((page - 1) * limit).limit(limit)
    txs = (await db.execute(q)).scalars().all()
    return {
        "transactions": [{"id": str(t.id), "wallet_id": str(t.wallet_id),
                          "amount": t.amount, "type": t.type.value,
                          "description": t.description,
                          "created_at": t.created_at.isoformat()} for t in txs],
        "total": total,
    }


class AdminWalletAdjust(BaseModel):
    user_id: uuid.UUID
    amount: int
    description: str
    tx_type: str = "credit"  # credit | debit


@router.post("/admin/finance/wallet-adjust")
async def admin_wallet_adjust(
    body: AdminWalletAdjust,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """تنظیم دستی موجودی کیف پول (شارژ/کسر)"""
    wallet_r = await db.execute(select(Wallet).where(Wallet.user_id == body.user_id))
    wallet = wallet_r.scalar_one_or_none()
    if not wallet:
        wallet = Wallet(user_id=body.user_id)
        db.add(wallet)
        await db.flush()

    if body.tx_type == "credit":
        wallet.balance += body.amount
    else:
        if wallet.balance < body.amount:
            raise HTTPException(status_code=400, detail="موجودی کافی نیست")
        wallet.balance -= body.amount

    tx = WalletTransaction(
        wallet_id=wallet.id, amount=body.amount,
        type=TransactionType.CREDIT if body.tx_type == "credit" else TransactionType.DEBIT,
        description=f"[ادمین] {body.description}",
        reference_id=f"admin_{current_user.id}",
    )
    db.add(tx)
    await _audit(db, current_user.id, "admin_wallet_adjust", "wallet",
                 str(wallet.id), {"amount": body.amount, "type": body.tx_type})
    await db.flush()
    return {"new_balance": wallet.balance, "tx_id": str(tx.id)}


@router.get("/admin/finance/summary")
async def finance_summary(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """خلاصه مالی پلتفرم"""
    total_balance = (await db.execute(select(func.sum(Wallet.balance)))).scalar_one() or 0
    total_wallets = (await db.execute(select(func.count(Wallet.id)))).scalar_one()
    total_credits = (await db.execute(
        select(func.sum(WalletTransaction.amount)).where(WalletTransaction.type == TransactionType.CREDIT)
    )).scalar_one() or 0
    total_debits = (await db.execute(
        select(func.sum(WalletTransaction.amount)).where(WalletTransaction.type == TransactionType.DEBIT)
    )).scalar_one() or 0
    pending_withdrawals = (await db.execute(
        select(func.sum(WithdrawRequest.amount)).where(WithdrawRequest.status == WithdrawStatus.PENDING)
    )).scalar_one() or 0
    return {
        "total_balance": total_balance,
        "total_wallets": total_wallets,
        "total_credits": total_credits,
        "total_debits": total_debits,
        "pending_withdrawals": pending_withdrawals,
    }


# ═══════════════════════════════════════════════════════════════════════════════
# 2. AGENCY MANAGEMENT - مدیریت آژانس‌ها
# ═══════════════════════════════════════════════════════════════════════════════

class AgencyStatusUpdate(BaseModel):
    status: AgencyStatus
    reason: Optional[str] = None


@router.get("/admin/agencies")
async def admin_list_agencies(
    agency_status: Optional[AgencyStatus] = Query(None, alias="status"),
    search: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Agency)
    if agency_status:
        q = q.where(Agency.status == agency_status)
    if search:
        q = q.where(or_(Agency.name.ilike(f"%{search}%"),
                        Agency.registration_number.ilike(f"%{search}%")))
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Agency.created_at.desc()).offset((page - 1) * limit).limit(limit)
    agencies = (await db.execute(q)).scalars().all()
    return {
        "agencies": [{"id": str(a.id), "name": a.name, "status": a.status,
                      "registration_number": a.registration_number,
                      "commission_rate": a.commission_rate,
                      "hierarchy_level": a.hierarchy_level,
                      "created_at": a.created_at.isoformat()} for a in agencies],
        "total": total, "page": page,
    }


@router.patch("/admin/agencies/{agency_id}/status")
async def update_agency_status(
    agency_id: uuid.UUID,
    body: AgencyStatusUpdate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Agency).where(Agency.id == agency_id))
    agency = result.scalar_one_or_none()
    if not agency:
        raise HTTPException(status_code=404, detail="آژانس یافت نشد")
    old_status = agency.status
    agency.status = body.status
    await _audit(db, current_user.id, "update_agency_status", "agency", str(agency_id),
                 {"old": old_status.value, "new": body.status.value, "reason": body.reason})
    await db.flush()
    return {"id": str(agency.id), "status": agency.status}


@router.patch("/admin/agencies/{agency_id}/commission")
async def update_agency_commission(
    agency_id: uuid.UUID,
    commission_rate: float = Query(..., ge=0, le=10),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Agency).where(Agency.id == agency_id))
    agency = result.scalar_one_or_none()
    if not agency:
        raise HTTPException(status_code=404, detail="آژانس یافت نشد")
    agency.commission_rate = commission_rate
    await _audit(db, current_user.id, "update_agency_commission", "agency",
                 str(agency_id), {"commission_rate": commission_rate})
    await db.flush()
    return {"id": str(agency.id), "commission_rate": agency.commission_rate}


@router.get("/admin/agencies/{agency_id}/members")
async def get_agency_members(
    agency_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AgencyMember, User)
        .join(User, AgencyMember.user_id == User.id)
        .where(AgencyMember.agency_id == agency_id)
    )
    rows = result.all()
    return {"members": [
        {"user_id": str(r.User.id), "mobile": r.User.mobile,
         "full_name": r.User.full_name, "role": r.AgencyMember.role,
         "is_active": r.AgencyMember.is_active}
        for r in rows
    ]}


# ═══════════════════════════════════════════════════════════════════════════════
# 3. NOTIFICATION BROADCAST - اعلان‌های گروهی
# ═══════════════════════════════════════════════════════════════════════════════

class BroadcastNotification(BaseModel):
    title: str
    body: str
    target: str = "all"          # all | role:admin | role:agent | role:user | user:{id}
    action_url: Optional[str] = None
    data: Optional[dict] = None


@router.post("/admin/notifications/broadcast")
async def broadcast_notification(
    body: BroadcastNotification,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """ارسال اعلان گروهی به کاربران"""
    q = select(User).where(User.is_active == True)
    if body.target.startswith("role:"):
        role_val = body.target.split(":")[1]
        q = q.where(User.role == role_val)
    elif body.target.startswith("user:"):
        uid = body.target.split(":")[1]
        q = q.where(User.id == uid)

    users = (await db.execute(q)).scalars().all()
    notif_svc = UserNotificationService(db)
    sent = 0
    for user in users:
        await notif_svc.send_system(user.id, title=body.title, body=body.body,
                                    data=body.data)
        sent += 1

    await _audit(db, current_user.id, "broadcast_notification", "notification",
                 details={"target": body.target, "sent": sent})
    await db.flush()
    return {"sent": sent, "target": body.target}


@router.get("/admin/notifications")
async def admin_list_notifications(
    user_id: Optional[uuid.UUID] = None,
    is_read: Optional[bool] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Notification)
    if user_id:
        q = q.where(Notification.user_id == user_id)
    if is_read is not None:
        q = q.where(Notification.is_read == is_read)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Notification.created_at.desc()).offset((page - 1) * limit).limit(limit)
    notifs = (await db.execute(q)).scalars().all()
    return {
        "notifications": [{"id": str(n.id), "user_id": str(n.user_id),
                           "type": n.type, "title": n.title,
                           "is_read": n.is_read,
                           "created_at": n.created_at.isoformat()} for n in notifs],
        "total": total,
    }


# ═══════════════════════════════════════════════════════════════════════════════
# 4. RATING MODERATION - مدیریت امتیازها
# ═══════════════════════════════════════════════════════════════════════════════

@router.get("/admin/ratings")
async def admin_list_ratings(
    reviewee_id: Optional[uuid.UUID] = None,
    is_verified: Optional[bool] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Rating)
    if reviewee_id:
        q = q.where(Rating.reviewee_id == reviewee_id)
    if is_verified is not None:
        q = q.where(Rating.is_verified == is_verified)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Rating.created_at.desc()).offset((page - 1) * limit).limit(limit)
    ratings = (await db.execute(q)).scalars().all()
    return {
        "ratings": [{"id": str(r.id), "reviewer_id": str(r.reviewer_id),
                     "reviewee_id": str(r.reviewee_id),
                     "overall_score": r.overall_score, "comment": r.comment,
                     "is_verified": r.is_verified, "is_public": r.is_public,
                     "created_at": r.created_at.isoformat()} for r in ratings],
        "total": total,
    }


@router.patch("/admin/ratings/{rating_id}/hide")
async def hide_rating(
    rating_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Rating).where(Rating.id == rating_id))
    rating = result.scalar_one_or_none()
    if not rating:
        raise HTTPException(status_code=404, detail="امتیاز یافت نشد")
    rating.is_public = False
    rating.is_verified = False
    await _audit(db, current_user.id, "hide_rating", "rating", str(rating_id))
    await db.flush()
    return {"message": "امتیاز مخفی شد"}


@router.delete("/admin/ratings/{rating_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_rating(
    rating_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Rating).where(Rating.id == rating_id))
    rating = result.scalar_one_or_none()
    if not rating:
        raise HTTPException(status_code=404, detail="امتیاز یافت نشد")
    await db.delete(rating)
    await _audit(db, current_user.id, "delete_rating", "rating", str(rating_id))
    await db.flush()


# ═══════════════════════════════════════════════════════════════════════════════
# 5. PROPERTY MODERATION - مدیریت ملک‌ها
# ═══════════════════════════════════════════════════════════════════════════════

@router.get("/admin/properties")
async def admin_list_properties(
    prop_status: Optional[str] = Query(None, alias="status"),
    city: Optional[str] = None,
    owner_id: Optional[uuid.UUID] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Property)
    if prop_status:
        q = q.where(Property.status == prop_status)
    if city:
        q = q.where(Property.city == city)
    if owner_id:
        q = q.where(Property.owner_id == owner_id)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Property.created_at.desc()).offset((page - 1) * limit).limit(limit)
    props = (await db.execute(q)).scalars().all()
    return {
        "properties": [{"id": str(p.id), "address": p.address, "city": p.city,
                        "property_type": p.property_type, "status": p.status,
                        "owner_id": str(p.owner_id), "area": p.area,
                        "rent_price": p.rent_price,
                        "created_at": p.created_at.isoformat()} for p in props],
        "total": total, "page": page,
    }


@router.patch("/admin/properties/{property_id}/status")
async def admin_update_property_status(
    property_id: uuid.UUID,
    new_status: PropertyStatus = Query(..., alias="status"),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Property).where(Property.id == property_id))
    prop = result.scalar_one_or_none()
    if not prop:
        raise HTTPException(status_code=404, detail="ملک یافت نشد")
    prop.status = new_status
    await _audit(db, current_user.id, "update_property_status", "property",
                 str(property_id), {"status": new_status.value})
    await db.flush()
    return {"id": str(prop.id), "status": prop.status}


@router.delete("/admin/properties/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_delete_property(
    property_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Property).where(Property.id == property_id))
    prop = result.scalar_one_or_none()
    if not prop:
        raise HTTPException(status_code=404, detail="ملک یافت نشد")
    await db.delete(prop)
    await _audit(db, current_user.id, "delete_property", "property", str(property_id))
    await db.flush()


# ═══════════════════════════════════════════════════════════════════════════════
# 6. SYSTEM CONFIGURATION - تنظیمات سیستم
# ═══════════════════════════════════════════════════════════════════════════════

class FeatureFlag(BaseModel):
    key: str
    enabled: bool
    description: Optional[str] = None


@router.get("/admin/system/feature-flags")
async def get_feature_flags(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """دریافت feature flags سیستم"""
    result = await db.execute(
        select(SystemSetting).where(SystemSetting.key.like("feature_%"))
    )
    flags = result.scalars().all()
    return {"flags": [{"key": f.key, "value": f.value, "description": f.description}
                      for f in flags]}


@router.put("/admin/system/feature-flags/{key}")
async def set_feature_flag(
    key: str,
    body: FeatureFlag,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    flag_key = f"feature_{key}" if not key.startswith("feature_") else key
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == flag_key))
    setting = result.scalar_one_or_none()
    if setting:
        setting.value = {"enabled": body.enabled}
        setting.updated_by = current_user.id
    else:
        db.add(SystemSetting(key=flag_key,
                             value={"enabled": body.enabled},
                             description=body.description,
                             updated_by=current_user.id))
    await _audit(db, current_user.id, "set_feature_flag", "setting",
                 flag_key, {"enabled": body.enabled})
    await db.flush()
    return {"key": flag_key, "enabled": body.enabled}


@router.post("/admin/system/maintenance")
async def toggle_maintenance(
    enabled: bool,
    message: str = "سیستم در حال تعمیر است",
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """فعال/غیرفعال کردن حالت تعمیرات"""
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == "maintenance_mode"))
    setting = result.scalar_one_or_none()
    if setting:
        setting.value = {"value": enabled, "message": message}
        setting.updated_by = current_user.id
    else:
        db.add(SystemSetting(key="maintenance_mode",
                             value={"value": enabled, "message": message},
                             updated_by=current_user.id))
    await _audit(db, current_user.id, "toggle_maintenance", "system",
                 details={"enabled": enabled})
    await db.flush()
    return {"maintenance_mode": enabled, "message": message}


# ═══════════════════════════════════════════════════════════════════════════════
# 7. ANALYTICS DASHBOARD - داشبورد تحلیلی
# ═══════════════════════════════════════════════════════════════════════════════

@router.get("/admin/analytics/overview")
async def analytics_overview(
    days: int = Query(30, ge=1, le=365),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """داشبورد تحلیلی کامل پلتفرم"""
    from app.models.contract import Contract, ContractStatus
    from app.models.support import SupportTicket, TicketStatus

    since = datetime.now(timezone.utc) - timedelta(days=days)

    # کاربران
    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    new_users = (await db.execute(
        select(func.count(User.id)).where(User.created_at >= since)
    )).scalar_one()
    active_users = (await db.execute(
        select(func.count(User.id)).where(User.is_active == True)
    )).scalar_one()

    # قراردادها
    total_contracts = (await db.execute(select(func.count(Contract.id)))).scalar_one()
    new_contracts = (await db.execute(
        select(func.count(Contract.id)).where(Contract.created_at >= since)
    )).scalar_one()
    signed_contracts = (await db.execute(
        select(func.count(Contract.id)).where(Contract.status == ContractStatus.SIGNED)
    )).scalar_one()

    # مالی
    total_balance = (await db.execute(select(func.sum(Wallet.balance)))).scalar_one() or 0
    pending_withdrawals = (await db.execute(
        select(func.count(WithdrawRequest.id)).where(WithdrawRequest.status == WithdrawStatus.PENDING)
    )).scalar_one()

    # پشتیبانی
    open_tickets = (await db.execute(
        select(func.count(SupportTicket.id)).where(
            SupportTicket.status.in_([TicketStatus.OPEN, TicketStatus.IN_PROGRESS])
        )
    )).scalar_one()

    # آژانس‌ها
    total_agencies = (await db.execute(select(func.count(Agency.id)))).scalar_one()
    pending_agencies = (await db.execute(
        select(func.count(Agency.id)).where(Agency.status == AgencyStatus.PENDING)
    )).scalar_one()

    # ملک‌ها
    total_properties = (await db.execute(select(func.count(Property.id)))).scalar_one()

    return {
        "period_days": days,
        "users": {"total": total_users, "new": new_users, "active": active_users},
        "contracts": {"total": total_contracts, "new": new_contracts, "signed": signed_contracts},
        "finance": {"total_balance": total_balance, "pending_withdrawals": pending_withdrawals},
        "support": {"open_tickets": open_tickets},
        "agencies": {"total": total_agencies, "pending": pending_agencies},
        "properties": {"total": total_properties},
    }


@router.get("/admin/analytics/user-growth")
async def user_growth(
    days: int = Query(30, ge=7, le=365),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """رشد کاربران روزانه"""
    result = await db.execute(
        select(
            func.date(User.created_at).label("day"),
            func.count(User.id).label("count"),
        )
        .where(User.created_at >= datetime.now(timezone.utc) - timedelta(days=days))
        .group_by("day")
        .order_by("day")
    )
    return {"growth": [{"day": str(r.day), "count": r.count} for r in result.all()]}


@router.get("/admin/analytics/contract-stats")
async def contract_stats(
    days: int = Query(30, ge=7, le=365),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """آمار قراردادها"""
    from app.models.contract import Contract, ContractStatus
    result = await db.execute(
        select(Contract.status, func.count(Contract.id).label("count"))
        .group_by(Contract.status)
    )
    by_status = {str(r.status): r.count for r in result.all()}

    revenue = (await db.execute(
        select(func.sum(Contract.commission_amount))
        .where(Contract.status != ContractStatus.DRAFT)
    )).scalar_one() or 0

    return {"by_status": by_status, "total_commission": revenue}


# ═══════════════════════════════════════════════════════════════════════════════
# 8. USER MANAGEMENT EXTENDED - مدیریت پیشرفته کاربران
# ═══════════════════════════════════════════════════════════════════════════════

@router.post("/admin/users/{user_id}/reset-password-otp")
async def send_reset_otp(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """ارسال OTP بازنشانی برای کاربر"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")
    from app.core.redis_client import get_redis
    from app.services.otp import OTPService
    from app.core.config import get_settings
    redis = await get_redis()
    otp_svc = OTPService(redis, get_settings().kavenegar_api_key)
    await otp_svc.send_otp(user.mobile)
    await _audit(db, current_user.id, "admin_send_otp", "user", str(user_id))
    await db.flush()
    return {"message": f"OTP به {user.mobile} ارسال شد"}


@router.post("/admin/users/{user_id}/force-logout")
async def force_logout(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """خروج اجباری کاربر (حذف refresh token)"""
    from app.core.redis_client import get_redis
    redis = await get_redis()
    await redis.delete(f"refresh_token:{user_id}")
    await _audit(db, current_user.id, "force_logout", "user", str(user_id))
    await db.flush()
    return {"message": "کاربر از سیستم خارج شد"}


@router.get("/admin/users/{user_id}/activity")
async def user_activity(
    user_id: uuid.UUID,
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """فعالیت‌های اخیر کاربر"""
    result = await db.execute(
        select(AuditLog)
        .where(AuditLog.user_id == user_id)
        .order_by(AuditLog.timestamp.desc())
        .limit(limit)
    )
    logs = result.scalars().all()
    return {"activities": [
        {"action": l.action, "resource_type": l.resource_type,
         "resource_id": l.resource_id, "timestamp": l.timestamp.isoformat()}
        for l in logs
    ]}


# ═══════════════════════════════════════════════════════════════════════════════
# 9. WITHDRAW MANAGEMENT - مدیریت تسویه حساب
# ═══════════════════════════════════════════════════════════════════════════════

@router.get("/admin/withdrawals")
async def admin_list_withdrawals(
    wd_status: Optional[WithdrawStatus] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(WithdrawRequest)
    if wd_status:
        q = q.where(WithdrawRequest.status == wd_status)
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(WithdrawRequest.created_at.asc()).offset((page - 1) * limit).limit(limit)
    reqs = (await db.execute(q)).scalars().all()
    return {
        "withdrawals": [{"id": str(r.id), "consultant_id": str(r.consultant_id),
                         "amount": r.amount, "sheba_number": r.sheba_number,
                         "status": r.status,
                         "created_at": r.created_at.isoformat()} for r in reqs],
        "total": total, "page": page,
    }


class WithdrawProcessBody(BaseModel):
    action: str  # approve | reject
    rejection_reason: Optional[str] = None
    bank_ref_id: Optional[str] = None


@router.post("/admin/withdrawals/{request_id}/process")
async def process_withdrawal(
    request_id: uuid.UUID,
    body: WithdrawProcessBody,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WithdrawRequest).where(WithdrawRequest.id == request_id))
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="درخواست یافت نشد")
    if req.status != WithdrawStatus.PENDING:
        raise HTTPException(status_code=400, detail="این درخواست قبلاً پردازش شده است")

    req.processed_by = current_user.id
    req.processed_at = datetime.now(timezone.utc)

    if body.action == "approve":
        req.status = WithdrawStatus.COMPLETED
        req.bank_ref_id = body.bank_ref_id
    else:
        req.status = WithdrawStatus.REJECTED
        req.rejection_reason = body.rejection_reason
        # برگرداندن موجودی
        wallet_r = await db.execute(select(Wallet).where(Wallet.user_id == req.consultant_id))
        wallet = wallet_r.scalar_one_or_none()
        if wallet:
            wallet.balance += req.amount

    notif_svc = UserNotificationService(db)
    status_text = "تأیید" if body.action == "approve" else "رد"
    await notif_svc.send_system(
        req.consultant_id,
        title=f"درخواست تسویه {status_text} شد",
        body=f"درخواست {req.amount:,} ریال {status_text} شد.",
        data={"request_id": str(request_id)},
    )
    await _audit(db, current_user.id, f"withdrawal_{body.action}", "withdraw",
                 str(request_id), {"amount": req.amount})
    await db.flush()
    return {"status": req.status, "message": f"درخواست {status_text} شد"}
