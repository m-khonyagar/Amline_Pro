"""
سرویس اعلان‌های کاربر - ذخیره در DB + ارسال real-time از طریق WebSocket
"""
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.notification import Notification, NotificationType
from app.websocket.manager import manager


class UserNotificationService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def _create(self, user_id: uuid.UUID, ntype: NotificationType, title: str, body: str,
                      data: dict = None, action_url: str = None) -> Notification:
        notif = Notification(
            user_id=user_id, type=ntype, title=title, body=body,
            data=data, action_url=action_url,
        )
        self.db.add(notif)
        await self.db.flush()

        # ارسال real-time
        await manager.send_to_user(str(user_id), {
            "type": "notification",
            "id": str(notif.id),
            "notif_type": ntype.value,
            "title": title,
            "body": body,
            "data": data,
            "action_url": action_url,
        })
        return notif

    async def send_contract_update(self, user_id: uuid.UUID, contract_id: uuid.UUID, status: str):
        await self._create(
            user_id, NotificationType.CONTRACT_UPDATE,
            title="وضعیت قرارداد تغییر کرد",
            body=f"قرارداد شما به وضعیت «{status}» تغییر یافت.",
            data={"contract_id": str(contract_id), "status": status},
            action_url=f"/contracts/{contract_id}",
        )

    async def send_payment_confirmation(self, user_id: uuid.UUID, amount: int, ref_id: str = ""):
        await self._create(
            user_id, NotificationType.PAYMENT,
            title="پرداخت تأیید شد",
            body=f"پرداخت {amount:,} ریال با موفقیت انجام شد.",
            data={"amount": amount, "ref_id": ref_id},
            action_url="/wallet",
        )

    async def send_ticket_response(self, user_id: uuid.UUID, ticket_id: uuid.UUID):
        await self._create(
            user_id, NotificationType.TICKET_REPLY,
            title="پاسخ جدید به تیکت شما",
            body="پشتیبانی به تیکت شما پاسخ داد.",
            data={"ticket_id": str(ticket_id)},
            action_url=f"/support/tickets/{ticket_id}",
        )

    async def send_rating_request(self, user_id: uuid.UUID, contract_id: uuid.UUID):
        await self._create(
            user_id, NotificationType.RATING_REQUEST,
            title="لطفاً به مشاور امتیاز دهید",
            body="قرارداد شما به پایان رسید. نظر شما برای ما مهم است.",
            data={"contract_id": str(contract_id)},
            action_url=f"/ratings/new?contract={contract_id}",
        )

    async def send_review_result(self, user_id: uuid.UUID, item_type: str, status: str, notes: str = ""):
        await self._create(
            user_id, NotificationType.REVIEW_RESULT,
            title=f"نتیجه بررسی {item_type}",
            body=f"آیتم شما «{status}» شد. {notes}",
            data={"item_type": item_type, "status": status},
        )

    async def send_system(self, user_id: uuid.UUID, title: str, body: str, data: dict = None):
        await self._create(user_id, NotificationType.SYSTEM, title=title, body=body, data=data)
