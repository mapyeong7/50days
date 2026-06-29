from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path
import re
from typing import Literal


DividendMarket = Literal["US", "JP"]

BACKEND_DIR = Path(__file__).resolve().parents[2]
SEED_FILES: dict[DividendMarket, Path] = {
    "US": BACKEND_DIR / "app" / "data" / "dividend_continuity_us.tsv",
    "JP": BACKEND_DIR / "app" / "data" / "dividend_continuity_jp.tsv",
}


@dataclass(frozen=True)
class StaticDividendCompany:
    market: DividendMarket
    ticker: str
    source_ticker: str
    company_name: str
    local_name: str | None
    tier: str
    tier_label: str
    rank: int
    dividend_growth_text: str
    dividend_growth_years: int | None
    annual_dividend_text: str | None
    source_yield_text: str | None
    source_yield_pct: float | None
    sector: str
    note: str | None
    source_status: str | None


@dataclass(frozen=True)
class SeedLoadResult:
    records: list[StaticDividendCompany]
    warnings: list[str]


def load_dividend_seed(market: DividendMarket) -> SeedLoadResult:
    return parse_dividend_seed(market, SEED_FILES[market])


def parse_dividend_seed(market: DividendMarket, path: Path) -> SeedLoadResult:
    with path.open(encoding="utf-8", newline="") as seed_file:
        reader = csv.DictReader(seed_file, delimiter="\t")
        raw_rows = list(reader)

    records: list[StaticDividendCompany] = []
    tier_row_counts: dict[str, int] = {}
    missing_annual_dividend = 0
    missing_source_status = 0

    for row in raw_rows:
        if market == "US":
            record = _parse_us_row(row, tier_row_counts)
        else:
            record = _parse_jp_row(row, tier_row_counts)

        if record.annual_dividend_text is None:
            missing_annual_dividend += 1
        if record.source_status is None and market == "JP":
            missing_source_status += 1
        records.append(record)

    warnings = _build_validation_warnings(market, records)
    if missing_annual_dividend:
        warnings.append(
            f"{market} seed: annual dividend is blank for {missing_annual_dividend} rows."
        )
    if missing_source_status:
        warnings.append(
            f"{market} seed: source status is blank for {missing_source_status} rows."
        )

    return SeedLoadResult(records=records, warnings=warnings)


def parse_percent(value: str | None) -> float | None:
    if not value:
        return None
    text = value.strip()
    if not text or text == "-":
        return None
    match = re.search(r"-?\d+(?:\.\d+)?", text.replace(",", ""))
    if match is None:
        return None
    return float(match.group(0))


def parse_growth_years(value: str | None) -> int | None:
    if not value:
        return None
    numbers = [int(match) for match in re.findall(r"\d+", value)]
    if not numbers:
        return None
    return max(numbers)


def split_jp_company_business(value: str | None) -> tuple[str, str | None]:
    text = (value or "").strip()
    if not text:
        return "", None
    if "/" not in text:
        return text, None

    company_name, business_description = (
        part.strip() for part in text.split("/", maxsplit=1)
    )
    return company_name, business_description or None


def build_jp_sector(industry: str, business_description: str | None) -> str:
    cleaned_industry = industry.strip()
    if not business_description:
        return cleaned_industry
    if not cleaned_industry:
        return business_description
    if business_description in cleaned_industry:
        return cleaned_industry
    return f"{business_description} · {cleaned_industry}"


def _parse_us_row(
    row: dict[str, str], tier_row_counts: dict[str, int]
) -> StaticDividendCompany:
    raw_tier = row["Tier"].strip()
    tier, tier_label = _normalize_us_tier(raw_tier)
    ticker = row["티커"].strip()
    rank = _next_rank(tier, row.get("순위"), tier_row_counts)
    annual_dividend_text = _nullable_text(row.get("연간 배당($)"))

    return StaticDividendCompany(
        market="US",
        ticker=ticker,
        source_ticker=_source_ticker_for_us(ticker),
        company_name=row["기업명"].strip(),
        local_name=None,
        tier=tier,
        tier_label=tier_label,
        rank=rank,
        dividend_growth_text=row["연속 증배(년)"].strip(),
        dividend_growth_years=parse_growth_years(row.get("연속 증배(년)")),
        annual_dividend_text=annual_dividend_text,
        source_yield_text=_nullable_text(row.get("배당 수익률")),
        source_yield_pct=parse_percent(row.get("배당 수익률")),
        sector=row["섹터"].strip(),
        note=_nullable_text(row.get("비고")),
        source_status=None,
    )


def _parse_jp_row(
    row: dict[str, str], tier_row_counts: dict[str, int]
) -> StaticDividendCompany:
    tier = row["Tier"].strip()
    ticker = row["종목코드"].strip()
    rank = _next_rank(tier, row.get("순위"), tier_row_counts)
    company_name, business_description = split_jp_company_business(
        row["기업명(한국어/업종)"]
    )

    return StaticDividendCompany(
        market="JP",
        ticker=ticker,
        source_ticker=f"{ticker}.T",
        company_name=company_name,
        local_name=_nullable_text(row.get("기업명(일본어)")),
        tier=tier,
        tier_label=row["Tier 구분"].strip(),
        rank=rank,
        dividend_growth_text=row["배당증가기간"].strip(),
        dividend_growth_years=parse_growth_years(row.get("배당증가기간")),
        annual_dividend_text=_nullable_text(row.get("연간 주당배당금")),
        source_yield_text=_nullable_text(row.get("배당수익률")),
        source_yield_pct=parse_percent(row.get("배당수익률")),
        sector=build_jp_sector(row["업종"], business_description),
        note=None,
        source_status=_nullable_text(row.get("상태(확정/예상)")),
    )


def _normalize_us_tier(raw_tier: str) -> tuple[str, str]:
    if raw_tier.startswith("KING"):
        return "KING", "50년+"
    if raw_tier.startswith("ARISTOCRAT"):
        return "ARISTOCRAT", "25~49년"
    if raw_tier.startswith("CONTENDER"):
        return "CONTENDER", "10~24년"
    return raw_tier, raw_tier


def _source_ticker_for_us(ticker: str) -> str:
    return ticker.replace(".", "-")


def _next_rank(
    tier: str, raw_rank: str | None, tier_row_counts: dict[str, int]
) -> int:
    tier_row_counts[tier] = tier_row_counts.get(tier, 0) + 1
    parsed_rank = _parse_int(raw_rank)
    return parsed_rank if parsed_rank is not None else tier_row_counts[tier]


def _parse_int(value: str | None) -> int | None:
    if not value:
        return None
    text = value.strip()
    if not text:
        return None
    try:
        return int(text)
    except ValueError:
        return None


def _nullable_text(value: str | None) -> str | None:
    if value is None:
        return None
    text = value.strip()
    if not text or text == "-":
        return None
    return text


def _build_validation_warnings(
    market: DividendMarket, records: list[StaticDividendCompany]
) -> list[str]:
    counts: dict[str, int] = {}
    for record in records:
        counts[record.ticker] = counts.get(record.ticker, 0) + 1

    return [
        f"{market} seed: duplicate ticker {ticker} appears {count} times."
        for ticker, count in sorted(counts.items())
        if count > 1
    ]
