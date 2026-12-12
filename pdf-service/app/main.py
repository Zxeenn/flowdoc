import os
import secrets

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse, Response

from .models import RenderRequest
from .render import render_pdf

MAX_BODY_BYTES = 1_000_000

# Interactive docs are disabled: this service is internal and secret-protected.
app = FastAPI(title="FlowDoc PDF service", docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def limit_body(request: Request, call_next):
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "Payload too large"}, status_code=413)
    if request.method in {"POST", "PUT", "PATCH"} and not length:
        body = await request.body()
        if len(body) > MAX_BODY_BYTES:
            return JSONResponse({"detail": "Payload too large"}, status_code=413)
    return await call_next(request)


def require_secret(x_service_secret: str | None = Header(default=None)) -> None:
    expected = os.environ.get("PDF_SERVICE_SECRET")
    if not expected:
        raise HTTPException(status_code=503, detail="Service secret is not configured")
    if not x_service_secret or not secrets.compare_digest(x_service_secret.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/render", dependencies=[Depends(require_secret)])
def render(req: RenderRequest) -> Response:  # sync def -> runs in FastAPI's threadpool
    try:
        pdf = render_pdf(req)
    except Exception:  # never leak internals to callers
        raise HTTPException(status_code=500, detail="Failed to render PDF")
    return Response(content=pdf, media_type="application/pdf", headers={"Cache-Control": "no-store"})
