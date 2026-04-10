import uuid
from datetime import datetime, date
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func, distinct

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.user import User
from app.models.audit_log import AuditLog
from app.services.report_service import ReportService

router = APIRouter(tags=["Admin Audit"])


@router.get("/audit-logs")
async def get_audit_logs(
    action: Optional[str] = None,
    user_id: Optional[uuid.UUID] = None,
    resource_type: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(AuditLog)
    if action:
        q = q.where(AuditLog.action == action)
    if user_id:
        q = q.where(AuditLog.user_id == user_id)
    if resource_type:
        q = q.where(AuditLog.resource_type == resource_type)
    if start_date:
        q = q.where(AuditLog.timestamp >= start_date)
    if end_date:
        q = q.where(AuditLog.timestamp <= end_date)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(AuditLog.timestamp.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    logs = result.scalars().all()

    # unique actions برای فیلتر UI
    actions_result = await db.execute(select(distinct(AuditLog.action)).limit(100))
    unique_actions = [r[0] for r in actions_result.all()]

    return {
        "logs": [
            {
                "id": str(log.id), "user_id": str(log.user_id) if log.user_id else None,
                "action": log.action, "resource_type": log.resource_type,
                "resource_id": log.resource_id, "ip_address": log.ip_address,
                "timestamp": log.timestamp.isoformat(),
                "details": log.details,
            }
            for log in logs
        ],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
        "available_actions": unique_actions,
    }


@router.get("/audit-logs/export")
async def export_audit_logs(
    start_date: date,
    end_date: date,
    fmt: str = Query("csv", alias="format", regex="^(csv|excel|pdf)$"),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    service = ReportService(db)

    if fmt == "excel":
        content = await service.generate_excel("audit_logs", start_date, end_date)
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename = f"audit_logs_{start_date}_{end_date}.xlsx"
    elif fmt == "pdf":
        content = await service.generate_pdf("audit_logs", start_date, end_date)
        media_type = "application/pdf"
        filename = f"audit_logs_{start_date}_{end_date}.pdf"
    else:
        content = await service.generate_csv("audit_logs", start_date, end_date)
        media_type = "text/csv"
        filename = f"audit_logs_{start_date}_{end_date}.csv"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
