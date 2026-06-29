from typing import Literal

from pydantic import BaseModel, Field


DividendMarket = Literal["US", "JP"]


class DividendContinuityItem(BaseModel):
    market: DividendMarket = Field(examples=["US"])
    ticker: str = Field(examples=["AAPL"])
    sourceTicker: str = Field(examples=["AAPL"])
    companyName: str = Field(examples=["Apple"])
    localName: str | None = Field(default=None, examples=["花王 (Kao)"])
    tier: str = Field(examples=["KING"])
    tierLabel: str = Field(examples=["50년+"])
    rank: int = Field(examples=[1])
    dividendGrowthText: str = Field(examples=["72"])
    dividendGrowthYears: int | None = Field(default=None, examples=[72])
    annualDividendText: str | None = Field(default=None, examples=["$2.02"])
    sourceYieldText: str | None = Field(default=None, examples=["2.7%"])
    sourceYieldPct: float | None = Field(default=None, examples=[2.7])
    sector: str = Field(examples=["필수소비재"])
    note: str | None = Field(default=None)
    sourceStatus: str | None = Field(default=None, examples=["2026.3 예상"])
    price: float | None = Field(default=None, examples=[185.64])
    priceDate: str | None = Field(default=None, examples=["2026-06-18"])
    currency: str = Field(examples=["USD"])
    annualDividendTtm: float | None = Field(default=None, examples=[1.04])
    recentYieldPct: float | None = Field(default=None, examples=[0.56])
    forwardAnnualDividend: float | None = Field(default=None, examples=[1.08])
    forwardYieldPct: float | None = Field(default=None, examples=[0.58])
    manualOverride: bool = Field(default=False, examples=[False])
    manualUpdatedAt: str | None = Field(default=None)
    dataStatus: str = Field(examples=["정상"])
    updatedAt: str = Field(examples=["2026-06-19T00:00:00+00:00"])


class DividendContinuitySummary(BaseModel):
    market: DividendMarket
    itemCount: int
    normalCount: int
    issueCount: int
    averageRecentYieldPct: float | None = None
    averageForwardYieldPct: float | None = None
    maxDividendGrowthYears: int | None = None
    updatedAt: str


class DividendContinuityResponse(BaseModel):
    market: DividendMarket
    updatedAt: str
    summary: DividendContinuitySummary
    errors: list[str]
    items: list[DividendContinuityItem]


class DividendManualOverrideRequest(BaseModel):
    companyName: str | None = Field(default=None, examples=["Apple"])
    sector: str | None = Field(default=None, examples=["정보기술"])
    tier: str | None = Field(default=None, examples=["수동"])
    dividendGrowthYears: int | None = Field(default=None, ge=0, examples=[10])
    price: float | None = Field(default=None, gt=0, examples=[77.11])
    priceDate: str | None = Field(default=None, examples=["2026-06-18"])
    currency: str | None = Field(default=None, examples=["USD"])
    annualDividendTtm: float | None = Field(default=None, ge=0, examples=[2.02])
    forwardAnnualDividend: float | None = Field(default=None, ge=0, examples=[2.02])


class DividendManualOverrideResponse(BaseModel):
    market: DividendMarket
    ticker: str
    companyName: str | None = None
    sector: str | None = None
    tier: str | None = None
    dividendGrowthYears: int | None = None
    price: float | None = None
    priceDate: str | None = None
    currency: str | None = None
    annualDividendTtm: float | None = None
    forwardAnnualDividend: float | None = None
    updatedAt: str
