from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

HEX_COLOR = r"^#[0-9a-fA-F]{6}$"


class FieldSpec(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(pattern=r"^[a-z][a-z0-9_]{0,39}$")
    type: Literal["text", "textarea", "number", "date", "select", "checkbox", "currency", "line_items", "signature"]
    label: str = Field(min_length=1, max_length=120)
    required: bool = False


class TemplateMeta(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str = Field(min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    currency: str = Field(default="USD", pattern=r"^[A-Z]{3}$")
    fields: list[FieldSpec] = Field(max_length=60)


class Branding(BaseModel):
    model_config = ConfigDict(extra="ignore")
    company_name: Optional[str] = Field(default=None, max_length=120)
    accent_color: str = Field(default="#1d4ed8", pattern=HEX_COLOR)
    footer_text: Optional[str] = Field(default=None, max_length=200)


class DocMeta(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: Optional[str] = Field(default=None, max_length=64)
    title: str = Field(min_length=1, max_length=160)
    generated_at: Optional[datetime] = None


class RenderRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    template: TemplateMeta
    values: dict[str, Any] = Field(max_length=1_000)
    branding: Branding = Field(default_factory=Branding)
    document: DocMeta
