from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = Field(examples=["ok"])


class KospiDataPoint(BaseModel):
    date: str = Field(examples=["2026-06-17"])
    close: float = Field(examples=[3012.45])
    ma50: float = Field(examples=[2875.3])
    deviation50: float = Field(examples=[104.77])
    status: str = Field(examples=["정상"])
