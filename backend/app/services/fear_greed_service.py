from __future__ import annotations

from datetime import datetime, timezone
import math
import os
from pathlib import Path
from threading import Lock
from typing import Any, Callable, Iterable
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd
from dotenv import dotenv_values

from app.services.fear_greed_repository import (
    load_fresh_fear_greed,
    load_latest_fear_greed,
    save_fear_greed,
)


DEFAULT_START_DATE = "2024-01-01"
TICKERS = ["^GSPC", "^IXIC", "^VIX", "^TNX", "^FVX", "HYG", "IEF"]
RENAME_COLUMNS = {
    "^GSPC": "S&P500",
    "^IXIC": "NASDAQ",
    "^VIX": "VIX",
    "^TNX": "10Y",
    "^FVX": "5Y",
}
REQUIRED_COLUMNS = ["S&P500", "NASDAQ", "VIX", "10Y", "5Y", "HYG", "IEF"]
KST = ZoneInfo("Asia/Seoul")
BACKEND_DIR = Path(__file__).resolve().parents[2]

MarketDataProvider = Callable[[str], pd.DataFrame]

_cache: dict[str, Any] = {"date": None, "data": None}
_cache_lock = Lock()


class FearGreedDataError(RuntimeError):
    pass


def get_fear_greed(
    force_refresh: bool = False,
    data_provider: MarketDataProvider | None = None,
) -> dict[str, Any]:
    _load_backend_env()
    today = _today_kst().strftime("%Y-%m-%d")
    using_default_provider = data_provider is None

    if not force_refresh and using_default_provider:
        cached = _load_cached_payload(today)
        if cached is not None:
            return cached

    provider = data_provider or _download_market_data

    try:
        raw_data = provider(DEFAULT_START_DATE)
        indicators = build_indicators(raw_data)
        payload = _build_response(indicators, refreshed_for_date=today, errors=[])
    except Exception as exc:
        if using_default_provider:
            stale = load_latest_fear_greed()
            if stale is not None:
                payload = _copy_payload(stale)
                payload["errors"] = _compact_errors(
                    payload.get("errors", []) + [f"fear-greed refresh failed: {exc}"]
                )
                _set_memory_cache(today, payload)
                return payload
        if isinstance(exc, FearGreedDataError):
            raise
        raise FearGreedDataError(f"Fear & Greed 데이터를 가져오지 못했습니다: {exc}") from exc

    if using_default_provider and payload["series"]:
        save_fear_greed(today, payload)
        _set_memory_cache(today, payload)

    return _copy_payload(payload)


def build_indicators(data: pd.DataFrame) -> pd.DataFrame:
    working = data.copy()
    _validate_required_columns(working)

    working = calculate_fear_greed(working, "S&P500", "SPX")
    working = calculate_fear_greed(working, "NASDAQ", "NDX")

    return working


def calculate_rsi(df: pd.DataFrame, column: str, window: int = 10) -> pd.Series:
    delta = df[column].diff()
    gain = delta.where(delta > 0, 0.0).rolling(window).mean()
    loss = (-delta.where(delta < 0, 0.0)).rolling(window).mean()

    rs = gain / loss.replace(0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    rsi = rsi.mask((loss == 0) & (gain > 0), 100.0)
    rsi = rsi.mask((loss == 0) & (gain == 0), 50.0)

    return rsi


def calculate_macd_histogram(df: pd.DataFrame, column: str) -> pd.Series:
    short_ema = df[column].ewm(span=12, adjust=False).mean()
    long_ema = df[column].ewm(span=26, adjust=False).mean()
    macd = short_ema - long_ema
    signal = macd.ewm(span=9, adjust=False).mean()

    return macd - signal


def minmax_scale_columns(df: pd.DataFrame, columns: Iterable[str]) -> pd.DataFrame:
    cols = list(columns)
    valid = df[cols].dropna()

    if valid.empty:
        return df

    scaled = valid.copy()

    for col in cols:
        vmin = valid[col].min()
        vmax = valid[col].max()

        if pd.isna(vmin) or pd.isna(vmax):
            scaled[col] = np.nan
        elif vmax == vmin:
            scaled[col] = 0.5
        else:
            scaled[col] = (valid[col] - vmin) / (vmax - vmin)

    df.loc[valid.index, cols] = scaled

    return df


def calculate_fear_greed(df: pd.DataFrame, index_col: str, label: str) -> pd.DataFrame:
    df[f"{label}_125MA"] = df[index_col].rolling(125).mean()
    df[f"{label}_Momentum"] = (
        (df[index_col] - df[f"{label}_125MA"]) / df[f"{label}_125MA"] * 100.0
    )

    df[f"{label}_RSI"] = calculate_rsi(df, index_col)
    df[f"{label}_BondSpread"] = df["10Y"] - df["5Y"]
    df[f"{label}_VIX"] = df["VIX"]
    df[f"{label}_RiskAppetite"] = df["Risk_Appetite"]

    cols = [
        f"{label}_Momentum",
        f"{label}_RSI",
        f"{label}_BondSpread",
        f"{label}_VIX",
        f"{label}_RiskAppetite",
    ]

    df = minmax_scale_columns(df, cols)
    df[f"{label}_FGI"] = (
        df[f"{label}_Momentum"] * 0.2
        + df[f"{label}_RiskAppetite"] * 0.2
        + (1.0 - df[f"{label}_VIX"]) * 0.2
        + df[f"{label}_BondSpread"] * 0.2
        + df[f"{label}_RSI"] * 0.2
    )
    df[f"{label}_Oscillator"] = calculate_macd_histogram(df, f"{label}_FGI")

    return df


def _download_market_data(start_date: str) -> pd.DataFrame:
    try:
        import yfinance as yf
    except ImportError as exc:
        raise FearGreedDataError(
            "yfinance package is not installed. Run pip install -r requirements.txt."
        ) from exc

    raw = yf.download(
        TICKERS,
        start=start_date,
        auto_adjust=True,
        progress=False,
        group_by="column",
        threads=True,
        timeout=20,
    )
    data = _extract_close_prices(raw)
    data = data.rename(columns=RENAME_COLUMNS)
    _validate_required_columns(data)
    data = data.dropna(subset=REQUIRED_COLUMNS)
    data["Risk_Appetite"] = data["HYG"] / data["IEF"]

    return data


def _extract_close_prices(raw: pd.DataFrame) -> pd.DataFrame:
    if raw.empty:
        raise FearGreedDataError("Yahoo Finance returned no data.")

    if isinstance(raw.columns, pd.MultiIndex):
        if "Close" not in raw.columns.get_level_values(0):
            raise FearGreedDataError("Downloaded data does not contain Close prices.")
        return raw["Close"].copy()

    if "Close" not in raw.columns:
        raise FearGreedDataError("Downloaded data does not contain Close prices.")

    return raw[["Close"]].copy()


def _build_response(
    data: pd.DataFrame,
    refreshed_for_date: str,
    errors: list[str],
) -> dict[str, Any]:
    series = _build_series(data)
    if not series:
        raise FearGreedDataError("Fear & Greed 계산에 필요한 유효 데이터가 없습니다.")

    latest_point = series[-1]
    latest = {
        **latest_point,
        "spxLabel": _score_label(latest_point["spxScore"]),
        "ndxLabel": _score_label(latest_point["ndxScore"]),
    }

    return {
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "refreshedForDate": refreshed_for_date,
        "latest": latest,
        "series": series,
        "errors": _compact_errors(errors),
    }


def _build_series(data: pd.DataFrame) -> list[dict[str, Any]]:
    subset = data.dropna(
        subset=[
            "S&P500",
            "NASDAQ",
            "SPX_FGI",
            "NDX_FGI",
            "SPX_Oscillator",
            "NDX_Oscillator",
            "VIX",
            "Risk_Appetite",
            "SPX_BondSpread",
        ]
    ).copy()

    if subset.empty:
        return []

    records = []
    for index, row in subset.iterrows():
        date = pd.Timestamp(index).strftime("%Y-%m-%d")
        records.append(
            {
                "date": date,
                "spxPrice": _round_float(row["S&P500"], 2),
                "ndxPrice": _round_float(row["NASDAQ"], 2),
                "spxScore": _round_float(row["SPX_FGI"] * 100, 2),
                "ndxScore": _round_float(row["NDX_FGI"] * 100, 2),
                "spxOscillator": _round_float(row["SPX_Oscillator"] * 100, 3),
                "ndxOscillator": _round_float(row["NDX_Oscillator"] * 100, 3),
                "vix": _round_float(row["VIX"], 2),
                "riskAppetite": _round_float(row["Risk_Appetite"], 4),
                "bondSpread": _round_float(row["SPX_BondSpread"], 4),
            }
        )

    return records


def _load_cached_payload(today: str) -> dict[str, Any] | None:
    with _cache_lock:
        if _cache["date"] == today and _cache["data"] is not None:
            return _copy_payload(_cache["data"])

    stored = load_fresh_fear_greed(today)
    if stored is None:
        return None

    _set_memory_cache(today, stored)
    return _copy_payload(stored)


def _set_memory_cache(cache_date: str, data: dict[str, Any]) -> None:
    with _cache_lock:
        _cache["date"] = cache_date
        _cache["data"] = _copy_payload(data)


def _copy_payload(payload: dict[str, Any]) -> dict[str, Any]:
    copied = {
        "updatedAt": payload["updatedAt"],
        "refreshedForDate": payload["refreshedForDate"],
        "latest": payload["latest"].copy(),
        "series": [record.copy() for record in payload["series"]],
        "errors": list(payload.get("errors", [])),
    }
    return copied


def _today_kst() -> datetime:
    return datetime.now(KST)


def _load_backend_env() -> None:
    for key, value in dotenv_values(BACKEND_DIR / ".env").items():
        if value is not None and value.strip():
            os.environ[key] = value


def _validate_required_columns(data: pd.DataFrame) -> None:
    missing_cols = [col for col in REQUIRED_COLUMNS if col not in data.columns]
    if missing_cols:
        raise FearGreedDataError(f"Missing required columns: {missing_cols}")
    if "Risk_Appetite" not in data.columns:
        data["Risk_Appetite"] = data["HYG"] / data["IEF"]


def _round_float(value: Any, digits: int) -> float:
    numeric = float(value)
    if not math.isfinite(numeric):
        raise FearGreedDataError("Fear & Greed 계산 결과에 유효하지 않은 숫자가 있습니다.")
    return round(numeric, digits)


def _score_label(score: float) -> str:
    if score < 25:
        return "극단적 공포"
    if score < 45:
        return "공포"
    if score <= 55:
        return "중립"
    if score <= 75:
        return "탐욕"
    return "극단적 탐욕"


def _compact_errors(errors: list[str]) -> list[str]:
    compacted: list[str] = []
    for error in errors:
        if error and error not in compacted:
            compacted.append(error)
    return compacted
