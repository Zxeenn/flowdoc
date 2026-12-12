import os

os.environ["PDF_SERVICE_SECRET"] = "test-secret"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)
AUTH = {"x-service-secret": "test-secret"}


def payload(**over):
    base = {
        "template": {
            "name": "Quote", "currency": "USD",
            "fields": [
                {"id": "client", "type": "text", "label": "Client", "required": True},
                {"id": "notes", "type": "textarea", "label": "Notes"},
                {"id": "agree", "type": "checkbox", "label": "Agreed"},
                {"id": "items", "type": "line_items", "label": "Items"},
                {"id": "sig", "type": "signature", "label": "Signature"},
            ],
        },
        "values": {"client": "Acme <b>& Co</b>", "notes": "Line1\nLine2", "agree": True,
                   "items": [{"description": f"Item {i}", "quantity": 2, "unit_price": 12.5} for i in range(3)]},
        "branding": {"company_name": "Widgets Inc", "accent_color": "#0f766e", "footer_text": "Thanks!"},
        "document": {"id": "d1", "title": "Quote for Acme"},
    }
    base.update(over)
    return base


def test_health_is_public():
    r = client.get("/health")
    assert r.status_code == 200 and r.json() == {"status": "ok"}


def test_render_requires_secret():
    assert client.post("/render", json=payload()).status_code == 401
    assert client.post("/render", json=payload(), headers={"x-service-secret": "wrong"}).status_code == 401


def test_render_returns_pdf():
    r = client.post("/render", json=payload(), headers=AUTH)
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content.startswith(b"%PDF")


def test_many_line_items_paginate():
    from io import BytesIO

    from pypdf import PdfReader

    items = [{"description": f"Item {i}", "quantity": 1, "unit_price": 1} for i in range(200)]
    r = client.post("/render", json=payload(values={"client": "X", "items": items}), headers=AUTH)
    assert r.status_code == 200
    reader = PdfReader(BytesIO(r.content))
    assert len(reader.pages) >= 3  # 200 rows must spill onto several pages
    text = " ".join(p.extract_text() for p in reader.pages)
    assert "Page 2 of" in text and "Total" in text and "$200.00" in text


def test_validation_rejects_bad_color_and_missing_fields():
    bad = payload(branding={"accent_color": "red; background:url(x)"})
    assert client.post("/render", json=bad, headers=AUTH).status_code == 422
    assert client.post("/render", json={"template": {}}, headers=AUTH).status_code == 422


def test_oversized_payload_rejected():
    r = client.post("/render", content=b"x" * 1_100_000, headers={**AUTH, "content-type": "application/json"})
    assert r.status_code == 413
