from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup
from weasyprint import HTML

from .models import RenderRequest

SYMBOLS = {"USD": "$", "EUR": "€", "GBP": "£", "JPY": "¥", "CAD": "CA$", "AUD": "A$"}
MAX_LINE_ITEMS = 500

_env = Environment(loader=FileSystemLoader(Path(__file__).parent / "templates"), autoescape=select_autoescape(["html"]))


def _css_str(value: Any) -> Markup:
    """Make text safe inside a CSS string literal (also blocks </style> breakouts)."""
    cleaned = "".join(ch for ch in str(value or "") if ch not in '"\\<>{}\n\r')
    return Markup(cleaned)


_env.filters["css_str"] = _css_str


def _dec(v: Any) -> Decimal:
    try:
        d = Decimal(str(v))
        return d if d.is_finite() else Decimal(0)
    except (InvalidOperation, ValueError):
        return Decimal(0)


def money(v: Any, currency: str) -> str:
    sym = SYMBOLS.get(currency)
    amount = f"{_dec(v):,.2f}"
    return f"{sym}{amount}" if sym else f"{currency} {amount}"


def number(v: Any) -> str:
    d = _dec(v)
    text = f"{d:,.4f}".rstrip("0").rstrip(".")
    return text or "0"


def _rows(req: RenderRequest) -> list[dict[str, Any]]:
    cur = req.template.currency
    rows: list[dict[str, Any]] = []
    for f in req.template.fields:
        v = req.values.get(f.id)
        if f.type == "signature":
            rows.append({"kind": "signature", "label": f.label})
        elif f.type == "line_items":
            items = [i for i in (v if isinstance(v, list) else []) if isinstance(i, dict)][:MAX_LINE_ITEMS]
            lines, total = [], Decimal(0)
            for it in items:
                q, p = _dec(it.get("quantity")), _dec(it.get("unit_price"))
                total += q * p
                lines.append({"description": str(it.get("description", "")), "quantity": number(q), "unit_price": money(p, cur), "amount": money(q * p, cur)})
            if lines:
                rows.append({"kind": "items", "label": f.label, "lines": lines, "total": money(total, cur)})
        elif v in (None, "") and f.type != "checkbox":
            continue
        elif f.type == "checkbox":
            rows.append({"kind": "text", "label": f.label, "value": "Yes" if v is True else "No"})
        elif f.type == "currency":
            rows.append({"kind": "text", "label": f.label, "value": money(v, cur)})
        elif f.type == "number":
            rows.append({"kind": "text", "label": f.label, "value": number(v)})
        else:
            rows.append({"kind": "multiline" if f.type == "textarea" else "text", "label": f.label, "value": str(v)})
    return rows


def _deny_fetch(url: str, *args: Any, **kwargs: Any):
    raise ValueError("External resource loading is disabled")


def render_pdf(req: RenderRequest) -> bytes:
    generated = req.document.generated_at or datetime.now(timezone.utc)
    html = _env.get_template("document.html").render(
        title=req.document.title,
        template_name=req.template.name,
        description=req.template.description,
        company=req.branding.company_name or "",
        accent=req.branding.accent_color,
        footer=req.branding.footer_text or "",
        generated=generated.strftime("%Y-%m-%d"),
        rows=_rows(req),
    )
    return HTML(string=html, url_fetcher=_deny_fetch).write_pdf()
