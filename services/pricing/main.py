"""FastAPI pricing and commission engine for the MarketSphere marketplace (A05/A06)."""

from __future__ import annotations

import os
from typing import Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

app = FastAPI(
    title="MarketSphere Pricing Service",
    version="1.0.0",
    description="Pricing rules, seller commissions, and product recommendations.",
)

PROMO_CODES: dict[str, float] = {"SPHERE10": 10.0, "WELCOME5": 5.0}
DEFAULT_COMMISSION_RATE = 10.0


class PromoRequest(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    subtotal: float = Field(ge=0, le=1_000_000)

    @field_validator("code")
    @classmethod
    def code_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("code must not be blank")
        return value.strip().upper()


class PromoResponse(BaseModel):
    valid: bool
    percent_off: float
    discount: float
    total: float


class CommissionRequest(BaseModel):
    gross_amount: float = Field(ge=0, le=1_000_000)
    commission_rate: Optional[float] = Field(default=None, ge=0, le=100)


class CommissionResponse(BaseModel):
    gross_amount: float
    commission_rate: float
    commission_amount: float
    seller_net: float


class RecommendationRequest(BaseModel):
    product_name: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=60)
    limit: int = Field(default=3, ge=1, le=10)


class Recommendation(BaseModel):
    product_name: str
    category: str
    reason: str


class RecommendationResponse(BaseModel):
    recommendations: list[Recommendation]


def require_api_key(api_key: str = Header(alias="X-API-Key")) -> str:
    expected = os.environ.get("PRICING_API_KEY", "")
    if not expected:
        return api_key
    if api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid API key")
    return api_key


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/pricing/promo", response_model=PromoResponse)
def apply_promo(payload: PromoRequest, _api_key: str = Depends(require_api_key)) -> PromoResponse:
    percent_off = PROMO_CODES.get(payload.code, 0.0)
    discount = round(payload.subtotal * percent_off / 100, 2)
    total = round(payload.subtotal - discount, 2)
    return PromoResponse(valid=percent_off > 0, percent_off=percent_off, discount=discount, total=total)


@app.post("/commissions/calculate", response_model=CommissionResponse)
def calculate_commission(
    payload: CommissionRequest, _api_key: str = Depends(require_api_key)
) -> CommissionResponse:
    rate = payload.commission_rate if payload.commission_rate is not None else DEFAULT_COMMISSION_RATE
    commission = round(payload.gross_amount * rate / 100, 2)
    return CommissionResponse(
        gross_amount=payload.gross_amount,
        commission_rate=rate,
        commission_amount=commission,
        seller_net=round(payload.gross_amount - commission, 2),
    )


@app.post("/recommendations", response_model=RecommendationResponse)
def recommendations(
    payload: RecommendationRequest, _api_key: str = Depends(require_api_key)
) -> RecommendationResponse:
    catalog: list[tuple[str, str]] = [
        ("Arc Desk Lamp", "Home"),
        ("Cloud Knit Blanket", "Home"),
        ("Studio Carryall", "Travel"),
        ("Transit Pack 24L", "Travel"),
        ("Sora Runner", "Style"),
        ("Cobra Phone Stand", "Desk"),
    ]
    same_category = [c for c in catalog if c[1] == payload.category and c[0] != payload.product_name]
    picks = same_category[: payload.limit]
    return RecommendationResponse(
        recommendations=[
            Recommendation(product_name=name, category=category, reason=f"More from {category}")
            for name, category in picks
        ]
    )
