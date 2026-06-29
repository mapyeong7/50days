from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import datetime, timezone
import math
from threading import Lock
from typing import Any, Callable, Literal
from zoneinfo import ZoneInfo

import pandas as pd

from app.services.dividend_continuity_repository import (
    delete_manual_override,
    load_fresh_dividend_continuity,
    load_manual_overrides,
    save_dividend_continuity,
    save_manual_override,
)
from app.services.dividend_continuity_seed import (
    StaticDividendCompany,
    build_jp_sector,
    load_dividend_seed,
    split_jp_company_business,
)


DividendMarket = Literal["US", "JP"]
QuoteProvider = Callable[[list[str], DividendMarket], tuple[dict[str, "QuoteData"], list[str]]]

KST = ZoneInfo("Asia/Seoul")
DEFAULT_CURRENCY: dict[DividendMarket, str] = {"US": "USD", "JP": "JPY"}
TIER_ORDER: dict[DividendMarket, dict[str, int]] = {
    "US": {"KING": 0, "ARISTOCRAT": 1, "CONTENDER": 2},
    "JP": {"S": 0, "A": 1, "B": 2, "C": 3, "D": 4, "참고": 5},
}

_cache: dict[tuple[DividendMarket, str], dict[str, Any]] = {}
_cache_lock = Lock()


@dataclass(frozen=True)
class QuoteData:
    price: float | None = None
    price_date: str | None = None
    currency: str | None = None
    annual_dividend_ttm: float | None = None
    forward_annual_dividend: float | None = None
    error: str | None = None


def get_dividend_continuity(
    market: DividendMarket,
    force_refresh: bool = False,
    quote_provider: QuoteProvider | None = None,
) -> dict[str, Any]:
    today = _today_kst().strftime("%Y-%m-%d")
    using_default_provider = quote_provider is None

    if not force_refresh and using_default_provider:
        cached = _load_cached_payload(market, today)
        if cached is not None:
            return _with_manual_overrides(cached, market)

    seed = load_dividend_seed(market)
    provider = quote_provider or _fetch_yfinance_quotes
    source_tickers = _unique_source_tickers(seed.records)
    quotes, quote_errors = provider(source_tickers, market)
    payload = _build_response(market, seed.records, quotes, seed.warnings + quote_errors)

    if using_default_provider and _has_market_data(payload):
        save_dividend_continuity(market, today, payload)
        _set_memory_cache(market, today, payload)

    return _with_manual_overrides(payload, market)


def upsert_manual_dividend_override(
    market: DividendMarket, ticker: str, override: dict[str, Any]
) -> dict[str, Any]:
    normalized_ticker = _normalize_ticker(market, ticker)
    cleaned = _clean_manual_override(override)
    if not any(value is not None for value in cleaned.values()):
        raise ValueError("At least one manual value is required.")
    return save_manual_override(market, normalized_ticker, cleaned)


def remove_manual_dividend_override(market: DividendMarket, ticker: str) -> bool:
    normalized_ticker = _normalize_ticker(market, ticker)
    return delete_manual_override(market, normalized_ticker)


def _load_cached_payload(market: DividendMarket, today: str) -> dict[str, Any] | None:
    cache_key = (market, today)
    with _cache_lock:
        cached = _cache.get(cache_key)
        if cached is not None:
            return _copy_payload(cached)

    stored = load_fresh_dividend_continuity(market, today)
    if stored is None:
        return None

    _set_memory_cache(market, today, stored)
    return _copy_payload(stored)


def _build_response(
    market: DividendMarket,
    records: list[StaticDividendCompany],
    quotes: dict[str, QuoteData],
    errors: list[str],
) -> dict[str, Any]:
    updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    items = [
        _build_item(record, quotes.get(record.source_ticker), updated_at)
        for record in records
    ]
    items.sort(key=_sort_key)
    summary = _build_summary(market, items, updated_at)

    return {
        "market": market,
        "updatedAt": updated_at,
        "summary": summary,
        "errors": _compact_errors(errors),
        "items": items,
    }


def _build_item(
    record: StaticDividendCompany, quote: QuoteData | None, updated_at: str
) -> dict[str, Any]:
    price = _round_or_none(quote.price if quote else None)
    annual_dividend_ttm = _round_or_none(quote.annual_dividend_ttm if quote else None)
    forward_annual_dividend = _round_or_none(
        quote.forward_annual_dividend if quote else None
    )
    recent_yield_pct = _yield_pct(annual_dividend_ttm, price)
    forward_yield_pct = _yield_pct(forward_annual_dividend, price)

    return {
        "market": record.market,
        "ticker": record.ticker,
        "sourceTicker": record.source_ticker,
        "companyName": record.company_name,
        "localName": record.local_name,
        "tier": record.tier,
        "tierLabel": record.tier_label,
        "rank": record.rank,
        "dividendGrowthText": record.dividend_growth_text,
        "dividendGrowthYears": record.dividend_growth_years,
        "annualDividendText": record.annual_dividend_text,
        "sourceYieldText": record.source_yield_text,
        "sourceYieldPct": record.source_yield_pct,
        "sector": record.sector,
        "note": record.note,
        "sourceStatus": record.source_status,
        "price": price,
        "priceDate": quote.price_date if quote else None,
        "currency": (quote.currency if quote and quote.currency else DEFAULT_CURRENCY[record.market]),
        "annualDividendTtm": annual_dividend_ttm,
        "recentYieldPct": recent_yield_pct,
        "forwardAnnualDividend": forward_annual_dividend,
        "forwardYieldPct": forward_yield_pct,
        "manualOverride": False,
        "manualUpdatedAt": None,
        "dataStatus": _data_status(quote, price, annual_dividend_ttm, forward_annual_dividend),
        "updatedAt": updated_at,
    }


def _build_summary(
    market: DividendMarket, items: list[dict[str, Any]], updated_at: str
) -> dict[str, Any]:
    recent_yields = [item["recentYieldPct"] for item in items if item["recentYieldPct"] is not None]
    forward_yields = [item["forwardYieldPct"] for item in items if item["forwardYieldPct"] is not None]
    growth_years = [
        item["dividendGrowthYears"]
        for item in items
        if item["dividendGrowthYears"] is not None
    ]
    normal_count = sum(1 for item in items if item["dataStatus"] == "정상")

    return {
        "market": market,
        "itemCount": len(items),
        "normalCount": normal_count,
        "issueCount": len(items) - normal_count,
        "averageRecentYieldPct": _average(recent_yields),
        "averageForwardYieldPct": _average(forward_yields),
        "maxDividendGrowthYears": max(growth_years) if growth_years else None,
        "updatedAt": updated_at,
    }


def _fetch_yfinance_quotes(
    source_tickers: list[str], market: DividendMarket
) -> tuple[dict[str, QuoteData], list[str]]:
    try:
        import yfinance as yf
    except ImportError:
        return {}, ["yfinance package is not installed. Run pip install -r requirements.txt."]

    errors: list[str] = []
    downloaded = None
    try:
        downloaded = yf.download(
            source_tickers,
            period="1y",
            interval="1d",
            actions=True,
            auto_adjust=False,
            group_by="ticker",
            progress=False,
            threads=True,
            timeout=15,
        )
    except Exception as exc:  # yfinance raises network and upstream parsing errors.
        errors.append(f"yfinance download failed: {exc}")

    info_quotes, info_errors = _fetch_ticker_info_quotes(yf, source_tickers)
    errors.extend(info_errors)

    quotes: dict[str, QuoteData] = {}
    for source_ticker in source_tickers:
        download_quote = _quote_from_download(downloaded, source_ticker)
        info_quote = info_quotes.get(source_ticker, QuoteData())

        price = download_quote.price or info_quote.price
        annual_dividend_ttm = (
            download_quote.annual_dividend_ttm
            if download_quote.annual_dividend_ttm is not None
            else info_quote.annual_dividend_ttm
        )
        merged_error = _merge_quote_error(download_quote, info_quote, price)

        merged = QuoteData(
            price=price,
            price_date=download_quote.price_date or info_quote.price_date,
            currency=info_quote.currency or download_quote.currency or DEFAULT_CURRENCY[market],
            annual_dividend_ttm=annual_dividend_ttm,
            forward_annual_dividend=info_quote.forward_annual_dividend,
            error=merged_error,
        )
        quotes[source_ticker] = merged

    return quotes, errors


def _fetch_ticker_info_quotes(
    yf: Any, source_tickers: list[str]
) -> tuple[dict[str, QuoteData], list[str]]:
    max_workers = min(8, max(1, len(source_tickers)))
    quotes: dict[str, QuoteData] = {}
    errors: list[str] = []

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = {
            executor.submit(_quote_from_ticker_info, yf, source_ticker): source_ticker
            for source_ticker in source_tickers
        }
        for future in as_completed(futures):
            source_ticker = futures[future]
            try:
                quote, error = future.result()
            except Exception as exc:
                quote = QuoteData(error=f"{source_ticker}: {exc}")
                error = f"{source_ticker}: {exc}"
            quotes[source_ticker] = quote
            if error:
                errors.append(error)

    return quotes, errors


def _quote_from_download(downloaded: Any, source_ticker: str) -> QuoteData:
    frame = _extract_ticker_frame(downloaded, source_ticker)
    if frame is None or frame.empty:
        return QuoteData(error=f"{source_ticker}: no downloaded price data.")

    price, price_date = _latest_column_value(frame, ["Close", "Adj Close"])
    dividend_ttm = _dividend_sum(frame)
    return QuoteData(
        price=price,
        price_date=price_date,
        annual_dividend_ttm=dividend_ttm,
        error=None if price is not None else f"{source_ticker}: price column is empty.",
    )


def _quote_from_ticker_info(yf: Any, source_ticker: str) -> tuple[QuoteData, str | None]:
    try:
        ticker = yf.Ticker(source_ticker)
    except Exception as exc:
        error = f"{source_ticker}: ticker initialization failed: {exc}"
        return QuoteData(error=error), error

    errors: list[str] = []

    try:
        fast_info = _mapping_or_empty(getattr(ticker, "fast_info", {}))
    except Exception as exc:
        fast_info = {}
        errors.append(f"fast_info failed: {exc}")

    try:
        info = _mapping_or_empty(ticker.get_info())
    except Exception as exc:
        info = {}
        errors.append(f"info failed: {exc}")

    try:
        dividends = ticker.get_dividends(period="1y")
    except Exception as exc:
        dividends = None
        errors.append(f"dividends failed: {exc}")

    price = _first_number(
        fast_info,
        ["last_price", "lastPrice", "regularMarketPrice", "previousClose"],
    )
    if price is None:
        price = _first_number(
            info,
            ["currentPrice", "regularMarketPrice", "previousClose"],
        )

    annual_dividend_ttm = _series_sum(dividends)
    currency = _first_text(fast_info, ["currency"]) or _first_text(info, ["currency"])
    forward_annual_dividend = _first_number(
        info,
        [
            "dividendRate",
            "forwardAnnualDividendRate",
            "forwardAnnualDividend",
            "trailingAnnualDividendRate",
        ],
    )

    quote = QuoteData(
        price=price,
        currency=currency,
        annual_dividend_ttm=annual_dividend_ttm,
        forward_annual_dividend=forward_annual_dividend,
        error=None if price is not None or not errors else "; ".join(errors),
    )
    error = f"{source_ticker}: {'; '.join(errors)}" if errors else None
    return quote, error


def _extract_ticker_frame(downloaded: Any, source_ticker: str) -> pd.DataFrame | None:
    if downloaded is None or not isinstance(downloaded, pd.DataFrame) or downloaded.empty:
        return None

    if isinstance(downloaded.columns, pd.MultiIndex):
        top_level = downloaded.columns.get_level_values(0)
        if source_ticker in top_level:
            return downloaded[source_ticker]

        second_level = downloaded.columns.get_level_values(1)
        if source_ticker in second_level:
            return downloaded.xs(source_ticker, axis=1, level=1)

    return downloaded


def _latest_column_value(
    frame: pd.DataFrame, column_names: list[str]
) -> tuple[float | None, str | None]:
    for column_name in column_names:
        if column_name not in frame.columns:
            continue

        series = pd.to_numeric(frame[column_name], errors="coerce").dropna()
        if series.empty:
            continue

        value = _safe_float(series.iloc[-1])
        if value is None:
            continue

        date = _format_index_date(series.index[-1])
        return value, date

    return None, None


def _dividend_sum(frame: pd.DataFrame) -> float | None:
    if "Dividends" not in frame.columns:
        return None
    return _series_sum(frame["Dividends"])


def _series_sum(series: Any) -> float | None:
    if series is None:
        return None
    try:
        numeric = pd.to_numeric(series, errors="coerce").dropna()
    except Exception:
        return None
    numeric = numeric[numeric > 0]
    if numeric.empty:
        return 0.0
    return _safe_float(numeric.sum())


def _mapping_or_empty(value: Any) -> dict[str, Any]:
    if value is None:
        return {}
    if isinstance(value, dict):
        return value
    if hasattr(value, "items"):
        try:
            return dict(value.items())
        except Exception:
            return {}
    return {}


def _first_number(mapping: dict[str, Any], keys: list[str]) -> float | None:
    for key in keys:
        if key not in mapping:
            continue
        value = _safe_float(mapping[key])
        if value is not None:
            return value
    return None


def _first_text(mapping: dict[str, Any], keys: list[str]) -> str | None:
    for key in keys:
        value = mapping.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def _safe_float(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(number):
        return None
    return number


def _safe_int(value: Any) -> int | None:
    try:
        number = int(value)
    except (TypeError, ValueError):
        return None
    if number < 0:
        return None
    return number


def _format_index_date(value: Any) -> str | None:
    if hasattr(value, "date"):
        return value.date().isoformat()
    text = str(value)
    return text[:10] if text else None


def _data_status(
    quote: QuoteData | None,
    price: float | None,
    annual_dividend_ttm: float | None,
    forward_annual_dividend: float | None,
) -> str:
    if quote is None or quote.error:
        return "수집 실패"
    if price is None:
        return "가격 없음"
    if annual_dividend_ttm is None or annual_dividend_ttm <= 0:
        return "배당 없음"
    if forward_annual_dividend is None:
        return "예상배당 없음"
    return "정상"


def _with_manual_overrides(payload: dict[str, Any], market: DividendMarket) -> dict[str, Any]:
    working = _copy_payload(payload)
    if market == "JP":
        _normalize_legacy_jp_company_fields(working["items"])

    overrides = load_manual_overrides(market)
    if not overrides:
        working["summary"] = _build_summary(
            market, working["items"], working["updatedAt"]
        )
        return working

    applied_tickers: set[str] = set()
    for item in working["items"]:
        override = overrides.get(item["ticker"])
        if override is None:
            continue
        _apply_manual_override(item, override)
        applied_tickers.add(item["ticker"])

    for ticker, override in overrides.items():
        if ticker in applied_tickers:
            continue
        working["items"].append(
            _build_manual_item(market, ticker, override, working["updatedAt"])
        )

    working["items"].sort(key=_sort_key)
    working["summary"] = _build_summary(market, working["items"], working["updatedAt"])
    return working


def _normalize_legacy_jp_company_fields(items: list[dict[str, Any]]) -> None:
    for item in items:
        company_name, business_description = split_jp_company_business(
            item.get("companyName")
        )
        if not business_description:
            continue
        item["companyName"] = company_name
        item["sector"] = build_jp_sector(item.get("sector") or "", business_description)


def _apply_manual_override(item: dict[str, Any], override: dict[str, Any]) -> None:
    for key in ("companyName", "sector", "tier", "dividendGrowthYears"):
        if override.get(key) is not None:
            item[key] = override[key]
    if override.get("tier") is not None:
        item["tierLabel"] = item.get("tierLabel") or "수동 수정"
    if override.get("dividendGrowthYears") is not None:
        item["dividendGrowthText"] = str(override["dividendGrowthYears"])

    for key in (
        "price",
        "priceDate",
        "currency",
        "annualDividendTtm",
        "forwardAnnualDividend",
    ):
        if override.get(key) is not None:
            item[key] = override[key]

    item["price"] = _round_or_none(item.get("price"))
    item["annualDividendTtm"] = _round_or_none(item.get("annualDividendTtm"))
    item["forwardAnnualDividend"] = _round_or_none(item.get("forwardAnnualDividend"))
    item["recentYieldPct"] = _yield_pct(item["annualDividendTtm"], item["price"])
    item["forwardYieldPct"] = _yield_pct(item["forwardAnnualDividend"], item["price"])
    item["manualOverride"] = True
    item["manualUpdatedAt"] = override.get("updatedAt")
    item["dataStatus"] = "수동 입력"


def _build_manual_item(
    market: DividendMarket,
    ticker: str,
    override: dict[str, Any],
    updated_at: str,
) -> dict[str, Any]:
    price = _round_or_none(_safe_float(override.get("price")))
    annual_dividend_ttm = _round_or_none(_safe_float(override.get("annualDividendTtm")))
    forward_annual_dividend = _round_or_none(
        _safe_float(override.get("forwardAnnualDividend"))
    )
    dividend_growth_years = _safe_int(override.get("dividendGrowthYears"))

    return {
        "market": market,
        "ticker": ticker,
        "sourceTicker": _manual_source_ticker(market, ticker),
        "companyName": override.get("companyName") or ticker,
        "localName": None,
        "tier": override.get("tier") or "수동",
        "tierLabel": "수동 추가",
        "rank": 9999,
        "dividendGrowthText": (
            str(dividend_growth_years) if dividend_growth_years is not None else "-"
        ),
        "dividendGrowthYears": dividend_growth_years,
        "annualDividendText": None,
        "sourceYieldText": None,
        "sourceYieldPct": None,
        "sector": override.get("sector") or "수동 추가",
        "note": None,
        "sourceStatus": None,
        "price": price,
        "priceDate": override.get("priceDate"),
        "currency": override.get("currency") or DEFAULT_CURRENCY[market],
        "annualDividendTtm": annual_dividend_ttm,
        "recentYieldPct": _yield_pct(annual_dividend_ttm, price),
        "forwardAnnualDividend": forward_annual_dividend,
        "forwardYieldPct": _yield_pct(forward_annual_dividend, price),
        "manualOverride": True,
        "manualUpdatedAt": override.get("updatedAt"),
        "dataStatus": "수동 입력",
        "updatedAt": updated_at,
    }


def _clean_manual_override(override: dict[str, Any]) -> dict[str, Any]:
    currency = override.get("currency")
    cleaned_currency = currency.strip().upper() if isinstance(currency, str) else None
    return {
        "companyName": _clean_text(override.get("companyName")),
        "sector": _clean_text(override.get("sector")),
        "tier": _clean_text(override.get("tier")),
        "dividendGrowthYears": _safe_int(override.get("dividendGrowthYears")),
        "price": _safe_float(override.get("price")),
        "priceDate": _clean_text(override.get("priceDate")),
        "currency": cleaned_currency or None,
        "annualDividendTtm": _safe_float(override.get("annualDividendTtm")),
        "forwardAnnualDividend": _safe_float(override.get("forwardAnnualDividend")),
    }


def _normalize_ticker(market: DividendMarket, ticker: str) -> str:
    normalized = ticker.strip().upper()
    if market == "JP" and normalized.endswith(".T"):
        normalized = normalized[:-2]
    if not normalized:
        raise ValueError("Ticker is required.")
    return normalized


def _manual_source_ticker(market: DividendMarket, ticker: str) -> str:
    if market == "JP":
        return ticker if ticker.endswith(".T") else f"{ticker}.T"
    return ticker.replace(".", "-")


def _clean_text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    text = value.strip()
    return text or None


def _yield_pct(dividend: float | None, price: float | None) -> float | None:
    if dividend is None or price is None or price <= 0:
        return None
    return round(dividend / price * 100, 2)


def _average(values: list[float]) -> float | None:
    if not values:
        return None
    return round(sum(values) / len(values), 2)


def _round_or_none(value: float | None, digits: int = 2) -> float | None:
    if value is None:
        return None
    return round(value, digits)


def _sort_key(item: dict[str, Any]) -> tuple[int, int, float, int]:
    tier_rank = TIER_ORDER[item["market"]].get(item["tier"], 999)
    growth_years = item["dividendGrowthYears"] or 0
    recent_yield = item["recentYieldPct"] or -1
    return (tier_rank, -growth_years, -recent_yield, item["rank"])


def _merge_quote_error(
    download_quote: QuoteData, info_quote: QuoteData, price: float | None
) -> str | None:
    if price is not None:
        return None
    return download_quote.error or info_quote.error


def _unique_source_tickers(records: list[StaticDividendCompany]) -> list[str]:
    return list(dict.fromkeys(record.source_ticker for record in records))


def _compact_errors(errors: list[str], limit: int = 15) -> list[str]:
    compacted = list(dict.fromkeys(error for error in errors if error))
    if len(compacted) <= limit:
        return compacted
    remaining = len(compacted) - limit
    return compacted[:limit] + [f"...and {remaining} more data warnings."]


def _has_market_data(payload: dict[str, Any]) -> bool:
    return any(item.get("price") is not None for item in payload.get("items", []))


def _today_kst() -> datetime:
    return datetime.now(KST)


def _copy_payload(payload: dict[str, Any]) -> dict[str, Any]:
    return {
        **payload,
        "summary": payload["summary"].copy(),
        "errors": list(payload["errors"]),
        "items": [item.copy() for item in payload["items"]],
    }


def _set_memory_cache(
    market: DividendMarket, refreshed_for_date: str, payload: dict[str, Any]
) -> None:
    with _cache_lock:
        _cache[(market, refreshed_for_date)] = _copy_payload(payload)
