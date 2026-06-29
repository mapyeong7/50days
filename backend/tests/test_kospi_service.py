from __future__ import annotations

from datetime import datetime
import os
import tempfile
import unittest
from unittest import mock

from app.services import kospi_service
from app.services.kospi_repository import save_history


class KospiServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_db_path = os.environ.get("KOSPI_DB_PATH")
        self._temp_dir = tempfile.TemporaryDirectory()
        os.environ["KOSPI_DB_PATH"] = f"{self._temp_dir.name}/kospi.sqlite3"
        kospi_service._cache["date"] = None
        kospi_service._cache["data"] = None

    def tearDown(self) -> None:
        if self._previous_db_path is None:
            os.environ.pop("KOSPI_DB_PATH", None)
        else:
            os.environ["KOSPI_DB_PATH"] = self._previous_db_path
        kospi_service._cache["date"] = None
        kospi_service._cache["data"] = None
        self._temp_dir.cleanup()

    def test_returns_latest_cached_history_when_krx_refresh_fails(self) -> None:
        cached_records = [
            {
                "date": "2026-06-19",
                "close": 3000.0,
                "ma50": 2900.0,
                "deviation50": 103.45,
                "status": "정상",
            }
        ]
        save_history("2026-06-19", cached_records)

        with (
            mock.patch.object(
                kospi_service,
                "_today_kst",
                return_value=datetime(2026, 6, 20, tzinfo=kospi_service.KST),
            ),
            mock.patch.object(
                kospi_service,
                "_fetch_raw_kospi",
                side_effect=kospi_service.KospiDataError("KRX timeout"),
            ),
        ):
            self.assertEqual(
                kospi_service.get_kospi_history(force_refresh=True),
                cached_records,
            )


if __name__ == "__main__":
    unittest.main()
