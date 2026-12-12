# FlowDoc PDF service
`GET /health` (public) · `POST /render` (requires `X-Service-Secret`) → `application/pdf`.
Payload: `{template:{name,description?,currency,fields[]}, values:{}, branding:{company_name?,accent_color,footer_text?}, document:{id?,title,generated_at?}}`.
Run: `docker build -t flowdoc-pdf . && docker run -p 8000:8000 -e PDF_SERVICE_SECRET=... flowdoc-pdf`. Tests: `pip install -r requirements-dev.txt && pytest`.
