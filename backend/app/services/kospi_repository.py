from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import sqlite3
from typing import Any, Iterator


BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = BACKEND_DIR / "data" / "kospi.sqlite3"


def load_fresh_history(refreshed_for_date: str) -> list[dict[str, Any]] | None:
    with _connect() as conn:
        _ensure_schema(conn)
        refresh = conn.execute(
            """
            SELECT refreshed_for_date
            FROM kospi_refresh
            WHERE id = 1
            """
        ).fetchone()

        if refresh is None or refresh["refreshed_for_date"] != refreshed_for_date:
            return None

        return _load_history(conn)


def load_latest_history() -> list[dict[str, Any]] | None:
    with _connect() as conn:
        _ensure_schema(conn)
        refresh = conn.execute(
            """
            SELECT row_count
            FROM kospi_refresh
            WHERE id = 1
            """
        ).fetchone()

        if refresh is None or refresh["row_count"] <= 0:
            return None

        history = _load_history(conn)
        return history or None


def save_history(refreshed_for_date: str, records: list[dict[str, Any]]) -> None:
    with _connect() as conn:
        _ensure_schema(conn)
        updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        latest_market_date = records[-1]["date"] if records else None

        conn.execute("DELETE FROM kospi_history")
        conn.executemany(
            """
            INSERT INTO kospi_history (
                date,
                close,
                ma50,
                deviation50,
                status,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    record["date"],
                    record["close"],
                    record["ma50"],
                    record["deviation50"],
                    record["status"],
                    updated_at,
                )
                for record in records
            ],
        )
        conn.execute(
            """
            INSERT INTO kospi_refresh (
                id,
                refreshed_for_date,
                latest_market_date,
                row_count,
                updated_at
            )
            VALUES (1, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                refreshed_for_date = excluded.refreshed_for_date,
                latest_market_date = excluded.latest_market_date,
                row_count = excluded.row_count,
                updated_at = excluded.updated_at
            """,
            (refreshed_for_date, latest_market_date, len(records), updated_at),
        )


def get_database_path() -> Path:
    configured_path = os.environ.get("KOSPI_DB_PATH")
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
        CREATE TABLE IF NOT EXISTS kospi_history (
            date TEXT PRIMARY KEY,
            close REAL NOT NULL,
            ma50 REAL NOT NULL,
            deviation50 REAL NOT NULL,
            status TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS kospi_refresh (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            refreshed_for_date TEXT NOT NULL,
            latest_market_date TEXT,
            row_count INTEGER NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )


def _load_history(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT date, close, ma50, deviation50, status
        FROM kospi_history
        ORDER BY date
        """
    ).fetchall()

    return [
        {
            "date": row["date"],
            "close": row["close"],
            "ma50": row["ma50"],
            "deviation50": row["deviation50"],
            "status": row["status"],
        }
        for row in rows
    ]
