from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.models.kospi import HealthResponse, KospiDataPoint
from app.services.kospi_service import (
    KospiDataError,
    get_kospi_history,
    get_latest_kospi,
)


app = FastAPI(title="KOSPI MA50 Deviation API")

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
