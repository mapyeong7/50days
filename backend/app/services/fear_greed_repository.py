from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3
from typing import Any, Iterator


BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = BACKEND_DIR / "data" / "fear_greed.sqlite3"


def load_fresh_fear_greed(refreshed_for_date: str) -> dict[str, Any] | None:
    with _connect() as conn:
        _ensure_schema(conn)
        row = conn.execute(
            """
            SELECT refreshed_for_date, payload_json
            FROM fear_greed_refresh
            WHERE id = 1
            """
        ).fetchone()

        if row is None or row["refreshed_for_date"] != refreshed_for_date:
            return None

        return json.loads(row["payload_json"])


def load_latest_fear_greed() -> dict[str, Any] | None:
    with _connect() as conn:
        _ensure_schema(conn)
        row = conn.execute(
            """
            SELECT row_count, payload_json
            FROM fear_greed_refresh
            WHERE id = 1
            """
        ).fetchone()

        if row is None or row["row_count"] <= 0:
            return None

        return json.loads(row["payload_json"])


def save_fear_greed(refreshed_for_date: str, payload: dict[str, Any]) -> None:
    with _connect() as conn:
        _ensure_schema(conn)
        updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        series = payload.get("series", [])
        latest_market_date = series[-1]["date"] if series else None

        conn.execute(
            """
            INSERT INTO fear_greed_refresh (
                id,
                refreshed_for_date,
                latest_market_date,
                row_count,
                updated_at,
                payload_json
            )
            VALUES (1, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                refreshed_for_date = excluded.refreshed_for_date,
                latest_market_date = excluded.latest_market_date,
                row_count = excluded.row_count,
                updated_at = excluded.updated_at,
                payload_json = excluded.payload_json
            """,
            (
                refreshed_for_date,
                latest_market_date,
                len(series),
                updated_at,
                json.dumps(payload, ensure_ascii=False),
            ),
        )


def get_database_path() -> Path:
    configured_path = os.environ.get("FEAR_GREED_DB_PATH")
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
        CREATE TABLE IF NOT EXISTS fear_greed_refresh (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            refreshed_for_date TEXT NOT NULL,
            latest_market_date TEXT,
            row_count INTEGER NOT NULL,
            updated_at TEXT NOT NULL,
            payload_json TEXT NOT NULL
        )
        """
    )
