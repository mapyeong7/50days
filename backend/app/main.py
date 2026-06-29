from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.models.dividend_continuity import (
    DividendContinuityResponse,
    DividendMarket,
    DividendManualOverrideRequest,
    DividendManualOverrideResponse,
)
from app.models.fear_greed import FearGreedResponse
from app.models.kospi import HealthResponse, KospiDataPoint
from app.services.dividend_continuity_service import (
    get_dividend_continuity,
    remove_manual_dividend_override,
    upsert_manual_dividend_override,
)
from app.services.fear_greed_service import FearGreedDataError, get_fear_greed
from app.services.kospi_service import (
    KospiDataError,
    get_kospi_history,
    get_latest_kospi,
)


app = FastAPI(title="Market Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", response_model=HealthResponse)
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/kospi/latest", response_model=KospiDataPoint)
def latest_kospi() -> dict[str, object]:
    try:
        latest = get_latest_kospi()
    except KospiDataError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    if latest is None:
        raise HTTPException(status_code=404, detail="KOSPI data not found")

    return latest


@app.get("/api/kospi/history", response_model=list[KospiDataPoint])
def kospi_history() -> list[dict[str, object]]:
    try:
        data = get_kospi_history()
    except KospiDataError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    if not data:
        raise HTTPException(status_code=404, detail="KOSPI data not found")

    return data


@app.get("/api/dividend-continuity", response_model=DividendContinuityResponse)
def dividend_continuity(
    market: DividendMarket = Query(default="US"),
    force: bool = Query(default=False),
) -> dict[str, object]:
    return get_dividend_continuity(market=market, force_refresh=force)


@app.get("/api/fear-greed", response_model=FearGreedResponse)
def fear_greed(force: bool = Query(default=False)) -> dict[str, object]:
    try:
        return get_fear_greed(force_refresh=force)
    except FearGreedDataError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.put(
    "/api/dividend-continuity/{market}/{ticker}/manual",
    response_model=DividendManualOverrideResponse,
)
def save_dividend_manual_override(
    market: DividendMarket,
    ticker: str,
    override: DividendManualOverrideRequest,
) -> dict[str, object]:
    try:
        return upsert_manual_dividend_override(
            market=market,
            ticker=ticker,
            override=override.model_dump(),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/dividend-continuity/{market}/{ticker}/manual")
def delete_dividend_manual_override(
    market: DividendMarket,
    ticker: str,
) -> dict[str, object]:
    try:
        deleted = remove_manual_dividend_override(market=market, ticker=ticker)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {"market": market, "ticker": ticker, "deleted": deleted}
