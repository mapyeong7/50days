from __future__ import annotations

from contextlib import redirect_stdout
from datetime import datetime, timedelta
import io
import os
from pathlib import Path
from threading import Lock
from typing import Any
from zoneinfo import ZoneInfo

import pandas as pd
from dotenv import dotenv_values

from app.services.kospi_repository import (
    load_fresh_history,
    load_latest_history,
    save_history,
)
from app.utils.market_status import get_market_status


KOSPI_INDEX_CODE = "1001"
LOOKBACK_DAYS = 365 * 10 + 120
KST = ZoneInfo("Asia/Seoul")
BACKEND_DIR = Path(__file__).resolve().parents[2]

_cache: dict[str, Any] = {"date": None, "data": None}
_cache_lock = Lock()


class KospiDataError(RuntimeError):
    pass


def get_kospi_history(force_refresh: bool = False) -> list[dict[str, Any]]:
    today = _today_kst().strftime("%Y-%m-%d")
    _load_backend_env()

    if not force_refresh:
        with _cache_lock:
            if _cache["date"] == today and _cache["data"] is not None:
                return _copy_records(_cache["data"])

        stored = load_fresh_history(today)
        if stored is not None:
            _set_memory_cache(today, stored)
            return _copy_records(stored)

    try:
        raw = _fetch_raw_kospi()
    except KospiDataError:
        stale = load_latest_history()
        if stale is not None:
            _set_memory_cache(today, stale)
            return _copy_records(stale)
        raise

    data = _build_history(raw)
    save_history(today, data)

    _set_memory_cache(today, data)

    return _copy_records(data)


def get_latest_kospi() -> dict[str, Any] | None:
    history = get_kospi_history()
    if not history:
        return None
    return history[-1]


def _today_kst() -> datetime:
    return datetime.now(KST)


def _fetch_raw_kospi() -> pd.DataFrame:
    now = _today_kst()
    end_date = now.strftime("%Y%m%d")
    start_date = (now - timedelta(days=LOOKBACK_DAYS)).strftime("%Y%m%d")
    try:
        stock = _load_pykrx_stock()
        df = stock.get_index_ohlcv_by_date(start_date, end_date, KOSPI_INDEX_CODE)
    except Exception as exc:  # pykrx can raise network, auth, and parsing errors.
        raise KospiDataError(_pykrx_error_message()) from exc

    return df


def _load_pykrx_stock():
    _load_backend_env()
    _remove_placeholder_krx_credentials()

    cache_dir = BACKEND_DIR / ".cache" / "matplotlib"
    cache_dir.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("MPLCONFIGDIR", str(cache_dir))

    with redirect_stdout(io.StringIO()):
        from pykrx import stock

    return stock


def _load_backend_env() -> None:
    for key, value in dotenv_values(BACKEND_DIR / ".env").items():
        if value is not None and value.strip():
            os.environ[key] = value


def _remove_placeholder_krx_credentials() -> None:
    placeholders = {
        "본인_ID",
        "본인_비밀번호",
        "YOUR_KRX_ID",
        "YOUR_KRX_PASSWORD",
        "your_krx_id",
        "your_krx_password",
    }

    for key in ("KRX_ID", "KRX_PW"):
        value = os.environ.get(key)
        if value and value.strip() in placeholders:
            os.environ.pop(key, None)


def _pykrx_error_message() -> str:
    has_credentials = bool(os.environ.get("KRX_ID") and os.environ.get("KRX_PW"))
    if has_credentials:
        return "pykrx에서 KOSPI 데이터를 가져오지 못했습니다. KRX 인증정보 또는 KRX 응답 상태를 확인하세요."

    return (
        "pykrx에서 KOSPI 데이터를 가져오지 못했습니다. 현재 pykrx/KRX 환경에서는 "
        "KRX_ID, KRX_PW 인증정보가 필요할 수 있습니다."
    )


def _build_history(df: pd.DataFrame) -> list[dict[str, Any]]:
    if df.empty:
        return []

    working = df.reset_index()

    date_col = "날짜" if "날짜" in working.columns else working.columns[0]
    if "종가" not in working.columns:
        raise KospiDataError("pykrx 응답에서 종가 컬럼을 찾지 못했습니다.")

    result = working[[date_col, "종가"]].rename(
        columns={date_col: "date", "종가": "close"}
    )
    result = result.copy()
    result["date"] = pd.to_datetime(result["date"], errors="coerce")
    result["close"] = pd.to_numeric(result["close"], errors="coerce")
    result = result.dropna(subset=["date", "close"]).sort_values("date")

    result["ma50"] = result["close"].rolling(window=50).mean()
    result["deviation50"] = result["close"] / result["ma50"] * 100
    result = result.dropna(subset=["ma50", "deviation50"]).copy()

    if result.empty:
        return []

    result["status"] = result["deviation50"].apply(get_market_status)
    result["date"] = result["date"].dt.strftime("%Y-%m-%d")

    for column in ("close", "ma50", "deviation50"):
        result[column] = result[column].round(2)

    return result[["date", "close", "ma50", "deviation50", "status"]].to_dict(
        orient="records"
    )


def _copy_records(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [record.copy() for record in records]


def _set_memory_cache(cache_date: str, data: list[dict[str, Any]]) -> None:
    with _cache_lock:
        _cache["date"] = cache_date
        _cache["data"] = _copy_records(data)
