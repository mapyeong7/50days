from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3
from typing import Any, Iterator, Literal


DividendMarket = Literal["US", "JP"]

BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = BACKEND_DIR / "data" / "dividend_continuity.sqlite3"


def load_fresh_dividend_continuity(
    market: DividendMarket, refreshed_for_date: str
) -> dict[str, Any] | None:
    with _connect() as conn:
        _ensure_schema(conn)
        row = conn.execute(
            """
            SELECT refreshed_for_date, payload_json
            FROM dividend_continuity_refresh
            WHERE market = ?
            """,
            (market,),
        ).fetchone()

        if row is None or row["refreshed_for_date"] != refreshed_for_date:
            return None

        return json.loads(row["payload_json"])


def save_dividend_continuity(
    market: DividendMarket, refreshed_for_date: str, payload: dict[str, Any]
) -> None:
    with _connect() as conn:
        _ensure_schema(conn)
        updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        latest_price_date = _latest_price_date(payload)
        row_count = len(payload.get("items", []))

        conn.execute(
            """
            INSERT INTO dividend_continuity_refresh (
                market,
                refreshed_for_date,
                latest_price_date,
                row_count,
                updated_at,
                payload_json
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(market) DO UPDATE SET
                refreshed_for_date = excluded.refreshed_for_date,
                latest_price_date = excluded.latest_price_date,
                row_count = excluded.row_count,
                updated_at = excluded.updated_at,
                payload_json = excluded.payload_json
            """,
            (
                market,
                refreshed_for_date,
                latest_price_date,
                row_count,
                updated_at,
                json.dumps(payload, ensure_ascii=False),
            ),
        )


def load_manual_overrides(market: DividendMarket) -> dict[str, dict[str, Any]]:
    with _connect() as conn:
        _ensure_schema(conn)
        rows = conn.execute(
            """
            SELECT
                ticker,
                company_name,
                sector,
                tier,
                dividend_growth_years,
                price,
                price_date,
                currency,
                annual_dividend_ttm,
                forward_annual_dividend,
                updated_at
            FROM dividend_continuity_manual_overrides
            WHERE market = ?
            """,
            (market,),
        ).fetchall()

    return {
        row["ticker"]: {
            "companyName": row["company_name"],
            "sector": row["sector"],
            "tier": row["tier"],
            "dividendGrowthYears": row["dividend_growth_years"],
            "price": row["price"],
            "priceDate": row["price_date"],
            "currency": row["currency"],
            "annualDividendTtm": row["annual_dividend_ttm"],
            "forwardAnnualDividend": row["forward_annual_dividend"],
            "updatedAt": row["updated_at"],
        }
        for row in rows
    }


def save_manual_override(
    market: DividendMarket,
    ticker: str,
    override: dict[str, Any],
) -> dict[str, Any]:
    with _connect() as conn:
        _ensure_schema(conn)
        updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        conn.execute(
            """
            INSERT INTO dividend_continuity_manual_overrides (
                market,
                ticker,
                company_name,
                sector,
                tier,
                dividend_growth_years,
                price,
                price_date,
                currency,
                annual_dividend_ttm,
                forward_annual_dividend,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(market, ticker) DO UPDATE SET
                company_name = excluded.company_name,
                sector = excluded.sector,
                tier = excluded.tier,
                dividend_growth_years = excluded.dividend_growth_years,
                price = excluded.price,
                price_date = excluded.price_date,
                currency = excluded.currency,
                annual_dividend_ttm = excluded.annual_dividend_ttm,
                forward_annual_dividend = excluded.forward_annual_dividend,
                updated_at = excluded.updated_at
            """,
            (
                market,
                ticker,
                override.get("companyName"),
                override.get("sector"),
                override.get("tier"),
                override.get("dividendGrowthYears"),
                override.get("price"),
                override.get("priceDate"),
                override.get("currency"),
                override.get("annualDividendTtm"),
                override.get("forwardAnnualDividend"),
                updated_at,
            ),
        )

    return {
        "market": market,
        "ticker": ticker,
        **override,
        "updatedAt": updated_at,
    }


def delete_manual_override(market: DividendMarket, ticker: str) -> bool:
    with _connect() as conn:
        _ensure_schema(conn)
        cursor = conn.execute(
            """
            DELETE FROM dividend_continuity_manual_overrides
            WHERE market = ? AND ticker = ?
            """,
            (market, ticker),
        )
        return cursor.rowcount > 0


def get_database_path() -> Path:
    configured_path = os.environ.get("DIVIDEND_CONTINUITY_DB_PATH")
    if not configured_path:
        return DEFAULT_DB_PATH

    db_path = Path(configured_path).expanduser()
    if db_path.is_absolute():
        return db_path
    return BACKEND_DIR / db_path


@contextmanager
def _connect() -> Iterator[sqlite3.Connection]:
    db_path = get_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    try:
        conn.execute("PRAGMA foreign_keys = ON")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_schema(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS dividend_continuity_refresh (
            market TEXT PRIMARY KEY,
            refreshed_for_date TEXT NOT NULL,
            latest_price_date TEXT,
            row_count INTEGER NOT NULL,
            updated_at TEXT NOT NULL,
            payload_json TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS dividend_continuity_manual_overrides (
            market TEXT NOT NULL,
            ticker TEXT NOT NULL,
            company_name TEXT,
            sector TEXT,
            tier TEXT,
            dividend_growth_years INTEGER,
            price REAL,
            price_date TEXT,
            currency TEXT,
            annual_dividend_ttm REAL,
            forward_annual_dividend REAL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (market, ticker)
        )
        """
    )
    _ensure_columns(
        conn,
        "dividend_continuity_manual_overrides",
        {
            "company_name": "TEXT",
            "sector": "TEXT",
            "tier": "TEXT",
            "dividend_growth_years": "INTEGER",
        },
    )


def _ensure_columns(
    conn: sqlite3.Connection, table_name: str, columns: dict[str, str]
) -> None:
    existing = {
        row["name"]
        for row in conn.execute(f"PRAGMA table_info({table_name})").fetchall()
    }
    for column_name, column_type in columns.items():
        if column_name in existing:
            continue
        conn.execute(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {column_type}")


def _latest_price_date(payload: dict[str, Any]) -> str | None:
    dates = [
        item.get("priceDate")
        for item in payload.get("items", [])
        if item.get("priceDate")
    ]
    return max(dates) if dates else None
