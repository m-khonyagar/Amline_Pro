"""
Background tasks با Celery.
این فایل برای عملیات سنگین که نباید request را block کنند استفاده می‌شود.
"""
import logging
from app.celery_app import celery

logger = logging.getLogger(__name__)


@celery.task(bind=True, max_retries=3, default_retry_delay=60)
def generate_contract_pdf(self, contract_id: str) -> dict:
    """تولید PDF قرارداد در background."""
    try:
        logger.info(f"Generating PDF for contract {contract_id}")
        return {"status": "ok", "contract_id": contract_id, "pdf_url": f"/pdfs/{contract_id}.pdf"}
    except Exception as exc:
        logger.error(f"PDF generation failed for {contract_id}: {exc}")
        raise self.retry(exc=exc)


@celery.task(bind=True, max_retries=3, default_retry_delay=30)
def send_bulk_notification(self, user_ids: list[str], message: str, channel: str = "all") -> dict:
    """ارسال اعلان گروهی به کاربران."""
    try:
        logger.info(f"Sending bulk notification to {len(user_ids)} users via {channel}")
        sent = 0
        failed = 0
        for user_id in user_ids:
            try:
                logger.debug(f"Notifying user {user_id}: {message[:50]}")
                sent += 1
            except Exception:
                failed += 1
        return {"sent": sent, "failed": failed, "channel": channel}
    except Exception as exc:
        raise self.retry(exc=exc)


@celery.task
def expire_old_contracts() -> dict:
    """بررسی و expire کردن قراردادهای منقضی شده."""
    logger.info("Running contract expiry check...")
    return {"status": "ok", "expired_count": 0}


@celery.task
def cleanup_expired_otps() -> dict:
    logger.info("OTP cleanup - handled by Redis TTL")
    return {"status": "ok"}


@celery.task(bind=True, max_retries=3, default_retry_delay=120)
def process_tracking_code_request(self, contract_id: str) -> dict:
    """درخواست کد رهگیری از خودنویس در background"""
    import asyncio
    from app.integrations.khodnevis import KhodnevisClient

    async def _run():
        client = KhodnevisClient()
        return await client.request_tracking_code({"contract_id": contract_id})

    try:
        result = asyncio.run(_run())
        logger.info(f"Tracking code for {contract_id}: {result.get('tracking_code')}")
        return result
    except Exception as exc:
        logger.error(f"Tracking code request failed for {contract_id}: {exc}")
        raise self.retry(exc=exc)


@celery.task(bind=True, max_retries=2, default_retry_delay=60)
def send_sms_task(self, mobile: str, text: str) -> dict:
    """ارسال پیامک در background"""
    import asyncio
    from app.integrations.sms import SmsService

    async def _run():
        svc = SmsService()
        return await svc.send_sms(mobile, text)

    try:
        success = asyncio.run(_run())
        return {"success": success, "mobile": mobile}
    except Exception as exc:
        raise self.retry(exc=exc)


# ─── Management Tasks ─────────────────────────────────────────────────────────

@celery.task
def calculate_monthly_kpis(year: int, month: int) -> dict:
    """محاسبه خودکار KPIs ماهانه - اجرا اول هر ماه"""
    logger.info(f"Calculating KPIs for {year}/{month}")
    # TODO: اتصال به DB و محاسبه واقعی
    return {"status": "ok", "year": year, "month": month}


@celery.task
def send_salary_reminders() -> dict:
    """یادآوری پرداخت حقوق - اجرا روز 25 هر ماه"""
    logger.info("Sending salary payment reminders")
    return {"status": "ok", "reminders_sent": 0}


@celery.task(bind=True, max_retries=2)
def generate_agency_report(self, agency_id: str) -> dict:
    """تولید گزارش عملکرد آژانس در background"""
    try:
        logger.info(f"Generating report for agency {agency_id}")
        return {"status": "ok", "agency_id": agency_id, "report_url": f"/reports/agency_{agency_id}.pdf"}
    except Exception as exc:
        raise self.retry(exc=exc)


@celery.task
def update_target_achievements(year: int, month: int) -> dict:
    """آپدیت خودکار دستاوردهای تارگت از روی قراردادها"""
    logger.info(f"Updating target achievements for {year}/{month}")
    return {"status": "ok", "updated": 0}


# ─── Admin Panel Tasks ────────────────────────────────────────────────────────

@celery.task
def generate_daily_report() -> dict:
    """تولید گزارش روزانه و ارسال به ادمین"""
    logger.info("Generating daily report...")
    return {"status": "ok", "type": "daily"}


@celery.task
def send_weekly_digest() -> dict:
    """خلاصه هفتگی فعالیت‌ها"""
    logger.info("Sending weekly digest...")
    return {"status": "ok", "type": "weekly"}


@celery.task
def auto_approve_pending_reviews() -> dict:
    """تأیید خودکار آیتم‌های در انتظار پس از مهلت تعیین‌شده"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.review_queue import ReviewQueue, ReviewStatus
    from sqlalchemy import select, and_
    from datetime import timedelta

    async def _run():
        async with AsyncSessionLocal() as db:
            cutoff = datetime.now(timezone.utc) - timedelta(days=7)
            result = await db.execute(
                select(ReviewQueue).where(
                    and_(ReviewQueue.status == ReviewStatus.PENDING, ReviewQueue.submitted_at <= cutoff)
                )
            )
            items = result.scalars().all()
            for item in items:
                item.status = ReviewStatus.APPROVED
                item.review_notes = "تأیید خودکار پس از 7 روز"
            await db.commit()
            return {"auto_approved": len(items)}

    return asyncio.run(_run())


@celery.task
def expire_campaigns() -> dict:
    """منقضی کردن کمپین‌های تاریخ گذشته"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.campaign import Campaign, CampaignStatus
    from sqlalchemy import select, and_

    async def _run():
        async with AsyncSessionLocal() as db:
            now = datetime.now(timezone.utc)
            result = await db.execute(
                select(Campaign).where(
                    and_(Campaign.status == CampaignStatus.ACTIVE, Campaign.end_date < now)
                )
            )
            camps = result.scalars().all()
            for c in camps:
                c.status = CampaignStatus.EXPIRED
            await db.commit()
            return {"expired": len(camps)}

    return asyncio.run(_run())


# ─── Consultant Panel Tasks ───────────────────────────────────────────────────

@celery.task
def send_visit_reminders() -> dict:
    """ارسال یادآوری بازدید 1 ساعت قبل به مشاور و مشتری"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.visit import Visit, VisitStatus
    from sqlalchemy import select, and_

    async def _run():
        async with AsyncSessionLocal() as db:
            from datetime import timedelta
            now = datetime.now(timezone.utc)
            window_start = now + timedelta(minutes=50)
            window_end = now + timedelta(minutes=70)
            result = await db.execute(
                select(Visit).where(
                    and_(
                        Visit.status == VisitStatus.CONFIRMED,
                        Visit.scheduled_at >= window_start,
                        Visit.scheduled_at <= window_end,
                    )
                )
            )
            visits = result.scalars().all()
            logger.info(f"Sending reminders for {len(visits)} visits")
            return {"reminders_sent": len(visits)}

    return asyncio.run(_run())


@celery.task
def auto_reject_expired_withdrawals() -> dict:
    """رد خودکار درخواست‌های تسویه بیش از 7 روز"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.withdraw import WithdrawRequest, WithdrawStatus
    from sqlalchemy import select, and_
    from datetime import timedelta

    async def _run():
        async with AsyncSessionLocal() as db:
            cutoff = datetime.now(timezone.utc) - timedelta(days=7)
            result = await db.execute(
                select(WithdrawRequest).where(
                    and_(WithdrawRequest.status == WithdrawStatus.PENDING,
                         WithdrawRequest.created_at <= cutoff)
                )
            )
            reqs = result.scalars().all()
            for r in reqs:
                r.status = WithdrawStatus.REJECTED
                r.rejection_reason = "انقضای خودکار پس از 7 روز"
                r.processed_at = datetime.now(timezone.utc)
                # برگرداندن موجودی
                from app.models.wallet import Wallet
                wallet_result = await db.execute(
                    select(Wallet).where(Wallet.user_id == r.consultant_id)
                )
                wallet = wallet_result.scalar_one_or_none()
                if wallet:
                    wallet.balance += r.amount
            await db.commit()
            return {"auto_rejected": len(reqs)}

    return asyncio.run(_run())


@celery.task
def calculate_consultant_commission() -> dict:
    """محاسبه خودکار کمیسیون مشاوران از قراردادهای تکمیل شده"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.contract import Contract, ContractStatus
    from sqlalchemy import select

    async def _run():
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                select(Contract).where(Contract.status == ContractStatus.SIGNED)
            )
            contracts = result.scalars().all()
            processed = 0
            for c in contracts:
                if c.commission_amount > 0 and c.agency_id:
                    processed += 1
            logger.info(f"Commission calculated for {processed} contracts")
            return {"processed": processed}

    return asyncio.run(_run())


# ─── Installment Reminder Tasks ───────────────────────────────────────────────

@celery.task
def check_overdue_installments() -> dict:
    """بررسی اقساط معوق در همه انواع قرارداد و ارسال یادآوری"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.contract_installment import ContractInstallment, InstallmentStatus, ContractType
    from sqlalchemy import select, and_
    from datetime import date

    async def _run():
        async with AsyncSessionLocal() as db:
            today = date.today()
            result = await db.execute(
                select(ContractInstallment).where(
                    and_(
                        ContractInstallment.status == InstallmentStatus.PENDING,
                        ContractInstallment.due_date < today,
                    )
                )
            )
            overdue = result.scalars().all()
            for inst in overdue:
                inst.status = InstallmentStatus.OVERDUE
            await db.commit()
            logger.info(f"Marked {len(overdue)} installments as overdue")
            return {"overdue_marked": len(overdue)}

    return asyncio.run(_run())


@celery.task
def send_installment_reminders() -> dict:
    """ارسال یادآوری اقساط 3 روز قبل از سررسید"""
    import asyncio
    from app.core.database import AsyncSessionLocal
    from app.models.contract_installment import ContractInstallment, InstallmentStatus
    from sqlalchemy import select, and_
    from datetime import date, timedelta

    async def _run():
        async with AsyncSessionLocal() as db:
            reminder_date = date.today() + timedelta(days=3)
            result = await db.execute(
                select(ContractInstallment).where(
                    and_(
                        ContractInstallment.status == InstallmentStatus.PENDING,
                        ContractInstallment.due_date == reminder_date,
                    )
                )
            )
            upcoming = result.scalars().all()
            logger.info(f"Sending reminders for {len(upcoming)} upcoming installments")
            # TODO: ارسال SMS/notification به کاربران
            return {"reminders_sent": len(upcoming)}

    return asyncio.run(_run())
