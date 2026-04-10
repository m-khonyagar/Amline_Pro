import re
import uuid
from typing import Dict, Any, List, Optional
from sqlalchemy import String, Text, Integer, ForeignKey, JSON, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin


class SpreadsheetCell(Base, UUIDMixin):
    __tablename__ = "spreadsheet_cells"

    spreadsheet_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("collaborative_documents.id"), nullable=False, index=True
    )
    row: Mapped[int] = mapped_column(Integer, nullable=False)
    col: Mapped[int] = mapped_column(Integer, nullable=False)
    value: Mapped[str | None] = mapped_column(Text, nullable=True)
    formula: Mapped[str | None] = mapped_column(String(500), nullable=True)
    formatted_value: Mapped[str | None] = mapped_column(String(500), nullable=True)
    dependencies: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    __table_args__ = (UniqueConstraint("spreadsheet_id", "row", "col", name="uq_cell_pos"),)


# ─── Formula Engine ───────────────────────────────────────────────────────────

class FormulaEngine:
    """
    موتور فرمول Excel-like.
    پشتیبانی از: SUM, AVERAGE, MIN, MAX, COUNT, IF, CONCAT
    """

    FUNCTIONS = {
        "SUM": lambda args: sum(float(a) for a in args if _is_num(a)),
        "AVERAGE": lambda args: sum(float(a) for a in args if _is_num(a)) / max(1, sum(1 for a in args if _is_num(a))),
        "MIN": lambda args: min(float(a) for a in args if _is_num(a)),
        "MAX": lambda args: max(float(a) for a in args if _is_num(a)),
        "COUNT": lambda args: sum(1 for a in args if _is_num(a)),
        "COUNTA": lambda args: sum(1 for a in args if a not in (None, "")),
        "CONCAT": lambda args: "".join(str(a) for a in args if a is not None),
    }

    @staticmethod
    def col_letter_to_index(letter: str) -> int:
        result = 0
        for ch in letter.upper():
            result = result * 26 + (ord(ch) - ord("A") + 1)
        return result - 1

    @staticmethod
    def cell_ref_to_rc(ref: str) -> tuple[int, int]:
        """A1 → (row=0, col=0)"""
        m = re.match(r"([A-Z]+)(\d+)", ref.upper())
        if not m:
            raise ValueError(f"Invalid cell ref: {ref}")
        col = FormulaEngine.col_letter_to_index(m.group(1))
        row = int(m.group(2)) - 1
        return row, col

    @classmethod
    def evaluate(cls, formula: str, cells: Dict[str, Any]) -> Any:
        """
        ارزیابی فرمول.
        cells: dict با کلید "A1", "B2", ... و مقدار عددی یا متنی
        """
        if not formula.startswith("="):
            return formula

        expr = formula[1:].strip()

        # جایگزینی رفرنس‌های سلول
        def replace_ref(m):
            ref = m.group(0).upper()
            val = cells.get(ref, 0)
            return str(val) if val is not None else "0"

        # range مثل A1:B3
        def expand_range(range_str: str) -> List[Any]:
            parts = range_str.split(":")
            if len(parts) != 2:
                return []
            r1, c1 = cls.cell_ref_to_rc(parts[0])
            r2, c2 = cls.cell_ref_to_rc(parts[1])
            result = []
            for r in range(min(r1, r2), max(r1, r2) + 1):
                for c in range(min(c1, c2), max(c1, c2) + 1):
                    col_letter = chr(ord("A") + c)
                    ref = f"{col_letter}{r + 1}"
                    result.append(cells.get(ref, 0))
            return result

        # پردازش توابع
        func_pattern = re.compile(r"([A-Z]+)\(([^)]*)\)")
        match = func_pattern.match(expr)
        if match:
            func_name = match.group(1)
            args_str = match.group(2)

            if func_name in cls.FUNCTIONS:
                # بررسی range
                if ":" in args_str:
                    args = expand_range(args_str.strip())
                else:
                    raw_args = [a.strip() for a in args_str.split(",")]
                    args = []
                    for a in raw_args:
                        ref_m = re.match(r"^[A-Z]+\d+$", a.upper())
                        if ref_m:
                            args.append(cells.get(a.upper(), 0))
                        else:
                            args.append(a.strip('"\''))

                try:
                    return cls.FUNCTIONS[func_name](args)
                except Exception:
                    return "#ERROR"

        # IF(condition, true_val, false_val)
        if expr.upper().startswith("IF("):
            inner = expr[3:-1]
            parts = inner.split(",", 2)
            if len(parts) == 3:
                cond_str = re.sub(r"[A-Z]+\d+", replace_ref, parts[0].strip())
                try:
                    cond = eval(cond_str, {"__builtins__": {}})
                    return parts[1].strip().strip('"\'') if cond else parts[2].strip().strip('"\'')
                except Exception:
                    return "#ERROR"

        # عبارت ساده با رفرنس سلول
        simple = re.sub(r"[A-Z]+\d+", replace_ref, expr)
        try:
            return eval(simple, {"__builtins__": {}})
        except Exception:
            return "#ERROR"


def _is_num(v) -> bool:
    try:
        float(v)
        return True
    except (TypeError, ValueError):
        return False
