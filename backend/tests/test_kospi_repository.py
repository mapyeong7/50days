from __future__ import annotations

import os
import tempfile
import unittest

from app.services.kospi_repository import (
    load_fresh_history,
    load_latest_history,
    save_history,
)


class KospiRepositoryTest(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_db_path = os.environ.get("KOSPI_DB_PATH")
        self._temp_dir = tempfile.TemporaryDirectory()
        os.environ["KOSPI_DB_PATH"] = f"{self._temp_dir.name}/kospi.sqlite3"

    def tearDown(self) -> None:
        if self._previous_db_path is None:
            os.environ.pop("KOSPI_DB_PATH", None)
        else:
            os.environ["KOSPI_DB_PATH"] = self._previous_db_path
        self._temp_dir.cleanup()

    def test_save_and_load_fresh_history(self) -> None:
        records = [
            {
                "date": "2026-06-17",
                "close": 100.0,
                "ma50": 95.0,
                "deviation50": 105.26,
                "status": "정상",
            }
        ]

        save_history("2026-06-18", records)

        self.assertEqual(load_fresh_history("2026-06-18"), records)
        self.assertIsNone(load_fresh_history("2026-06-19"))
        self.assertEqual(load_latest_history(), records)

    def test_save_replaces_previous_history(self) -> None:
        save_history(
            "2026-06-18",
            [
                {
                    "date": "2026-06-17",
                    "close": 100.0,
                    "ma50": 95.0,
                    "deviation50": 105.26,
                    "status": "정상",
                }
            ],
        )
        replacement = [
            {
                "date": "2026-06-18",
                "close": 101.0,
                "ma50": 96.0,
                "deviation50": 105.21,
                "status": "정상",
            }
        ]

        save_history("2026-06-19", replacement)

        self.assertEqual(load_fresh_history("2026-06-19"), replacement)


if __name__ == "__main__":
    unittest.main()
