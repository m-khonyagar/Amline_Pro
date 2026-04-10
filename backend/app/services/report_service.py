"""
سرویس گزارش‌گیری - Excel (openpyxl) و CSV fallback
"""
import io
import csv
import json
from datetime import date, datetime
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func

from app.models.contract import Contract, ContractStatus
from app.models.user import User
from app.models.audit_log import AuditLog


REPORT_HEADERS = {
    "contracts": ["شماره قرارداد", "مالک", "مستاجر", "آدرس", "اجاره", "ودیعه", "وضعیت", "تاریخ ایجاد"],
    "users":     ["شناسه", "موبایل", "نام", "نقش", "امتیاز اعتماد", "فعال", "تاریخ ثبت"],
    "financial": ["ماه", "تعداد قرارداد", "مجموع اجاره", "مجموع ودیعه", "کمیسیون"],
    "audit_logs":["زمان", "کاربر", "عملیات", "نوع منبع", "شناسه منبع", "IP"],
}


class ReportService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def _fetch_report_data(
        self,
        report_type: str,
        start_date: date,
        end_date: date,
        filters: Optional[dict] = None,
    ) -> list[list]:
        if report_type == "contracts":
            return await self._contracts_data(start_date, end_date, filters)
        elif report_type == "users":
            return await self._users_data(start_date, end_date)
        elif report_type == "financial":
            return await self._financial_data(start_date, end_date)
        elif report_type == "audit_logs":
            return await self._audit_data(start_date, end_date, filters)
        return []

    async def _contracts_data(self, start_date: date, end_date: date, filters=None) -> list:
        q = select(Contract).where(
            and_(
                func.date(Contract.created_at) >= start_date,
                func.date(Contract.created_at) <= end_date,
            )
        )
        if filters and filters.get("status"):
            q = q.where(Contract.status == filters["status"])
        result = await self.db.execute(q.order_by(Contract.created_at.desc()))
        rows = []
        for c in result.scalars().all():
            rows.append([
                c.contract_number, str(c.owner_id), str(c.tenant_id),
                c.property_address[:50], c.rent_amount, c.deposit_amount,
                c.status.value, c.created_at.strftime("%Y-%m-%d"),
            ])
        return rows

    async def _users_data(self, start_date: date, end_date: date) -> list:
        q = select(User).where(
            and_(
                func.date(User.created_at) >= start_date,
                func.date(User.created_at) <= end_date,
            )
        )
        result = await self.db.execute(q.order_by(User.created_at.desc()))
        return [
            [str(u.id), u.mobile, u.full_name or "", u.role.value,
             u.trust_score, u.is_active, u.created_at.strftime("%Y-%m-%d")]
            for u in result.scalars().all()
        ]

    async def _financial_data(self, start_date: date, end_date: date) -> list:
        q = select(
            func.date_trunc("month", Contract.created_at).label("month"),
            func.count(Contract.id).label("count"),
            func.sum(Contract.rent_amount).label("total_rent"),
            func.sum(Contract.deposit_amount).label("total_deposit"),
            func.sum(Contract.commission_amount).label("total_commission"),
        ).where(
            and_(
                func.date(Contract.created_at) >= start_date,
                func.date(Contract.created_at) <= end_date,
                Contract.status != ContractStatus.DRAFT,
            )
        ).group_by("month").order_by("month")
        result = await self.db.execute(q)
        return [
            [str(row.month)[:7], row.count, row.total_rent or 0,
             row.total_deposit or 0, row.total_commission or 0]
            for row in result.all()
        ]

    async def _audit_data(self, start_date: date, end_date: date, filters=None) -> list:
        q = select(AuditLog).where(
            and_(
                func.date(AuditLog.timestamp) >= start_date,
                func.date(AuditLog.timestamp) <= end_date,
            )
        ).order_by(AuditLog.timestamp.desc()).limit(5000)
        if filters and filters.get("action"):
            q = q.where(AuditLog.action == filters["action"])
        result = await self.db.execute(q)
        return [
            [log.timestamp.strftime("%Y-%m-%d %H:%M"), str(log.user_id or ""),
             log.action, log.resource_type, log.resource_id or "", log.ip_address or ""]
            for log in result.scalars().all()
        ]

    def _get_headers(self, report_type: str) -> list[str]:
        return REPORT_HEADERS.get(report_type, ["col1", "col2", "col3"])

    async def generate_csv(self, report_type: str, start_date: date, end_date: date, filters=None) -> bytes:
        """تولید CSV - همیشه در دسترس"""
        data = await self._fetch_report_data(report_type, start_date, end_date, filters)
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(self._get_headers(report_type))
        writer.writerows(data)
        return output.getvalue().encode("utf-8-sig")  # BOM برای Excel فارسی

    async def generate_excel(self, report_type: str, start_date: date, end_date: date, filters=None) -> bytes:
        """تولید Excel با openpyxl"""
        try:
            from openpyxl import Workbook
            from openpyxl.styles import Font, PatternFill, Alignment

            data = await self._fetch_report_data(report_type, start_date, end_date, filters)
            wb = Workbook()
            ws = wb.active
            ws.title = report_type[:31]

            headers = self._get_headers(report_type)
            for col, header in enumerate(headers, 1):
                cell = ws.cell(row=1, column=col, value=header)
                cell.font = Font(bold=True, color="FFFFFF")
                cell.fill = PatternFill(start_color="0B6E4F", end_color="0B6E4F", fill_type="solid")
                cell.alignment = Alignment(horizontal="center")

            for row_idx, record in enumerate(data, 2):
                for col_idx, value in enumerate(record, 1):
                    ws.cell(row=row_idx, column=col_idx, value=value)

            # auto-fit
            for col in ws.columns:
                max_len = max((len(str(cell.value or "")) for cell in col), default=10)
                ws.column_dimensions[col[0].column_letter].width = min(max_len + 2, 50)

            output = io.BytesIO()
            wb.save(output)
            return output.getvalue()

        except ImportError:
            # fallback به CSV اگر openpyxl نصب نیست
            return await self.generate_csv(report_type, start_date, end_date, filters)

    async def generate_pdf(self, report_type: str, start_date: date, end_date: date, filters=None) -> bytes:
        """تولید PDF با reportlab"""
        try:
            from reportlab.pdfgen import canvas
            from reportlab.lib.pagesizes import A4

            data = await self._fetch_report_data(report_type, start_date, end_date, filters)
            output = io.BytesIO()
            c = canvas.Canvas(output, pagesize=A4)
            width, height = A4

            c.setFont("Helvetica-Bold", 14)
            c.drawString(50, height - 50, f"Report: {report_type}")
            c.setFont("Helvetica", 10)
            c.drawString(50, height - 70, f"Period: {start_date} to {end_date}")

            y = height - 100
            headers = self._get_headers(report_type)
            c.setFont("Helvetica-Bold", 9)
            col_w = min(80, int((width - 100) / max(len(headers), 1)))
            for i, h in enumerate(headers):
                c.drawString(50 + i * col_w, y, str(h)[:12])
            y -= 15

            c.setFont("Helvetica", 8)
            for record in data[:200]:
                if y < 50:
                    c.showPage()
                    y = height - 50
                for i, val in enumerate(record):
                    c.drawString(50 + i * col_w, y, str(val)[:12])
                y -= 12

            c.save()
            return output.getvalue()

        except ImportError:
            return await self.generate_csv(report_type, start_date, end_date, filters)
