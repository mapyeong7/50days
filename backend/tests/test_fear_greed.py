from __future__ import annotations

from datetime import datetime
import os
import tempfile
import unittest
from unittest import mock

import numpy as np
import pandas as pd

from app.services import fear_greed_service
from app.services.fear_greed_repository import (
    load_fresh_fear_greed,
    load_latest_fear_greed,
    save_fear_greed,
)
from app.services.fear_greed_service import get_fear_greed


def _sample_market_data() -> pd.DataFrame:
    dates = pd.bdate_range("2025-01-01", periods=180)
    steps = np.arange(len(dates))

    return pd.DataFrame(
        {
            "S&P500": 5000 + steps * 5 + np.sin(steps / 4) * 20,
            "NASDAQ": 17000 + steps * 9 + np.cos(steps / 5) * 45,
            "VIX": 22 - steps * 0.03 + np.sin(steps / 6),
            "10Y": 4.0 + steps * 0.002,
            "5Y": 3.75 + steps * 0.001,
            "HYG": 78 + steps * 0.02,
            "IEF": 95 - steps * 0.01,
        },
        index=dates,
    )


def _sample_payload() -> dict[str, object]:
    point = {
        "date": "2026-06-19",
        "spxPrice": 6100.0,
        "ndxPrice": 20500.0,
        "spxScore": 62.0,
        "ndxScore": 65.0,
        "spxOscillator": 0.8,
        "ndxOscillator": 1.1,
        "vix": 14.2,
        "riskAppetite": 0.84,
        "bondSpread": 0.25,
    }
    return {
        "updatedAt": "2026-06-19T00:00:00+00:00",
        "refreshedForDate": "2026-06-19",
        "latest": {**point, "spxLabel": "탐욕", "ndxLabel": "탐욕"},
        "series": [point],
        "errors": [],
    }


class FearGreedRepositoryTest(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_db_path = os.environ.get("FEAR_GREED_DB_PATH")
        self._temp_dir = tempfile.TemporaryDirectory()
        os.environ["FEAR_GREED_DB_PATH"] = f"{self._temp_dir.name}/fear_greed.sqlite3"

    def tearDown(self) -> None:
        if self._previous_db_path is None:
            os.environ.pop("FEAR_GREED_DB_PATH", None)
        else:
            os.environ["FEAR_GREED_DB_PATH"] = self._previous_db_path
        self._temp_dir.cleanup()

    def test_save_and_load_payload(self) -> None:
        payload = _sample_payload()

        save_fear_greed("2026-06-19", payload)

        self.assertEqual(load_fresh_fear_greed("2026-06-19"), payload)
        self.assertIsNone(load_fresh_fear_greed("2026-06-20"))
        self.assertEqual(load_latest_fear_greed(), payload)


class FearGreedServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_db_path = os.environ.get("FEAR_GREED_DB_PATH")
        self._temp_dir = tempfile.TemporaryDirectory()
        os.environ["FEAR_GREED_DB_PATH"] = f"{self._temp_dir.name}/fear_greed.sqlite3"
        fear_greed_service._cache["date"] = None
        fear_greed_service._cache["data"] = None

    def tearDown(self) -> None:
        if self._previous_db_path is None:
            os.environ.pop("FEAR_GREED_DB_PATH", None)
        else:
            os.environ["FEAR_GREED_DB_PATH"] = self._previous_db_path
        fear_greed_service._cache["date"] = None
        fear_greed_service._cache["data"] = None
        self._temp_dir.cleanup()

    def test_builds_fear_greed_series_from_provider(self) -> None:
        payload = get_fear_greed(
            force_refresh=True,
            data_provider=lambda _start_date: _sample_market_data(),
        )

        self.assertGreater(len(payload["series"]), 0)
        latest = payload["latest"]
        self.assertGreaterEqual(latest["spxScore"], 0)
        self.assertLessEqual(latest["spxScore"], 100)
        self.assertGreaterEqual(latest["ndxScore"], 0)
        self.assertLessEqual(latest["ndxScore"], 100)
        self.assertIn(latest["spxLabel"], {"극단적 공포", "공포", "중립", "탐욕", "극단적 탐욕"})

    def test_returns_latest_cached_payload_when_refresh_fails(self) -> None:
        payload = _sample_payload()
        save_fear_greed("2026-06-19", payload)

        with (
            mock.patch.object(
                fear_greed_service,
                "_today_kst",
                return_value=datetime(2026, 6, 20, tzinfo=fear_greed_service.KST),
            ),
            mock.patch.object(
                fear_greed_service,
                "_download_market_data",
                side_effect=RuntimeError("yfinance timeout"),
            ),
        ):
            result = get_fear_greed(force_refresh=True)

        self.assertEqual(result["latest"]["date"], "2026-06-19")
        self.assertIn("fear-greed refresh failed: yfinance timeout", result["errors"])


if __name__ == "__main__":
    unittest.main()
