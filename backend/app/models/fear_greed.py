from pydantic import BaseModel, Field


class FearGreedPoint(BaseModel):
    date: str = Field(examples=["2026-06-18"])
    spxPrice: float = Field(examples=[5900.25])
    ndxPrice: float = Field(examples=[19200.5])
    spxScore: float = Field(examples=[64.2])
    ndxScore: float = Field(examples=[67.8])
    spxOscillator: float = Field(examples=[1.25])
    ndxOscillator: float = Field(examples=[1.48])
    vix: float = Field(examples=[14.2])
    riskAppetite: float = Field(examples=[0.84])
    bondSpread: float = Field(examples=[0.38])


class FearGreedLatest(FearGreedPoint):
    spxLabel: str = Field(examples=["탐욕"])
    ndxLabel: str = Field(examples=["탐욕"])


class FearGreedResponse(BaseModel):
    updatedAt: str = Field(examples=["2026-06-18T00:00:00+00:00"])
    refreshedForDate: str = Field(examples=["2026-06-18"])
    latest: FearGreedLatest
    series: list[FearGreedPoint]
    errors: list[str] = Field(default_factory=list)
