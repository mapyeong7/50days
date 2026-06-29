from __future__ import annotations

import os
import tempfile
import unittest

from app.services.dividend_continuity_repository import (
    delete_manual_override,
    load_fresh_dividend_continuity,
    load_manual_overrides,
    save_dividend_continuity,
    save_manual_override,
)
from app.services.dividend_continuity_seed import (
    load_dividend_seed,
    parse_growth_years,
    parse_percent,
)
from app.services.dividend_continuity_service import (
    QuoteData,
    get_dividend_continuity,
    remove_manual_dividend_override,
    upsert_manual_dividend_override,
)


class DividendContinuitySeedTest(unittest.TestCase):
    def test_loads_us_seed_with_validation_warnings(self) -> None:
        seed = load_dividend_seed("US")

        self.assertEqual(len(seed.records), 111)
        self.assertIn(
            "US seed: duplicate ticker ERIE appears 2 times.",
            seed.warnings,
        )
        self.assertIn(
            "US seed: annual dividend is blank for 52 rows.",
            seed.warnings,
        )

        brown_forman = next(record for record in seed.records if record.ticker == "BF.B")
        self.assertEqual(brown_forman.source_ticker, "BF-B")

    def test_loads_jp_seed_with_yahoo_tickers(self) -> None:
        seed = load_dividend_seed("JP")

        self.assertEqual(len(seed.records), 39)
        kao = seed.records[0]
        self.assertEqual(kao.ticker, "4452")
        self.assertEqual(kao.source_ticker, "4452.T")
        self.assertEqual(kao.company_name, "카오")
        self.assertEqual(kao.sector, "생활용품 대장주 · 화학 (化学)")
        self.assertEqual(kao.dividend_growth_years, 37)

    def test_parse_helpers_handle_japanese_text(self) -> None:
        self.assertEqual(parse_growth_years("19~21기"), 21)
        self.assertEqual(parse_growth_years("30기 이상"), 30)
        self.assertEqual(parse_percent("2.38%"), 2.38)
        self.assertIsNone(parse_percent("-"))


class DividendContinuityRepositoryTest(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_db_path = os.environ.get("DIVIDEND_CONTINUITY_DB_PATH")
        self._temp_dir = tempfile.TemporaryDirectory()
        os.environ["DIVIDEND_CONTINUITY_DB_PATH"] = (
            f"{self._temp_dir.name}/dividend_continuity.sqlite3"
        )

    def tearDown(self) -> None:
        if self._previous_db_path is None:
            os.environ.pop("DIVIDEND_CONTINUITY_DB_PATH", None)
        else:
            os.environ["DIVIDEND_CONTINUITY_DB_PATH"] = self._previous_db_path
        self._temp_dir.cleanup()

    def test_save_and_load_market_payloads_independently(self) -> None:
        us_payload = {"market": "US", "items": [{"ticker": "AAPL", "priceDate": "2026-06-18"}]}
        jp_payload = {"market": "JP", "items": [{"ticker": "4452", "priceDate": "2026-06-19"}]}

        save_dividend_continuity("US", "2026-06-19", us_payload)
        save_dividend_continuity("JP", "2026-06-19", jp_payload)

        self.assertEqual(
            load_fresh_dividend_continuity("US", "2026-06-19"),
            us_payload,
        )
        self.assertEqual(
            load_fresh_dividend_continuity("JP", "2026-06-19"),
            jp_payload,
        )
        self.assertIsNone(load_fresh_dividend_continuity("US", "2026-06-20"))

    def test_save_and_delete_manual_override(self) -> None:
        override = {
            "companyName": "Apple Manual",
            "sector": "정보기술",
            "tier": "수동",
            "dividendGrowthYears": 12,
            "price": 100.0,
            "priceDate": "2026-06-19",
            "currency": "USD",
            "annualDividendTtm": 4.0,
            "forwardAnnualDividend": 4.4,
        }

        saved = save_manual_override("US", "AAPL", override)

        self.assertEqual(saved["ticker"], "AAPL")
        loaded = load_manual_overrides("US")
        self.assertEqual(loaded["AAPL"]["companyName"], "Apple Manual")
        self.assertEqual(loaded["AAPL"]["sector"], "정보기술")
        self.assertEqual(loaded["AAPL"]["tier"], "수동")
        self.assertEqual(loaded["AAPL"]["dividendGrowthYears"], 12)
        self.assertEqual(loaded["AAPL"]["price"], 100.0)
        self.assertEqual(loaded["AAPL"]["annualDividendTtm"], 4.0)

        self.assertTrue(delete_manual_override("US", "AAPL"))
        self.assertNotIn("AAPL", load_manual_overrides("US"))


class DividendContinuityServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        self._previous_db_path = os.environ.get("DIVIDEND_CONTINUITY_DB_PATH")
        self._temp_dir = tempfile.TemporaryDirectory()
        os.environ["DIVIDEND_CONTINUITY_DB_PATH"] = (
            f"{self._temp_dir.name}/dividend_continuity.sqlite3"
        )

    def tearDown(self) -> None:
        if self._previous_db_path is None:
            os.environ.pop("DIVIDEND_CONTINUITY_DB_PATH", None)
        else:
            os.environ["DIVIDEND_CONTINUITY_DB_PATH"] = self._previous_db_path
        self._temp_dir.cleanup()

    def test_builds_yields_from_quote_provider(self) -> None:
        def provider(
            source_tickers: list[str], market: str
        ) -> tuple[dict[str, QuoteData], list[str]]:
            self.assertIn("AAPL", source_tickers)
            return (
                {
                    "AAPL": QuoteData(
                        price=200.0,
                        price_date="2026-06-18",
                        currency="USD",
                        annual_dividend_ttm=2.0,
                        forward_annual_dividend=2.4,
                    )
                },
                [],
            )

        payload = get_dividend_continuity(
            "US", force_refresh=True, quote_provider=provider
        )
        apple = next(item for item in payload["items"] if item["ticker"] == "AAPL")

        self.assertEqual(apple["recentYieldPct"], 1.0)
        self.assertEqual(apple["forwardYieldPct"], 1.2)
        self.assertEqual(apple["dataStatus"], "정상")

    def test_manual_override_takes_priority_over_provider(self) -> None:
        upsert_manual_dividend_override(
            "US",
            "AAPL",
            {
                "price": 100.0,
                "priceDate": "2026-06-19",
                "currency": "USD",
                "annualDividendTtm": 5.0,
                "forwardAnnualDividend": 6.0,
            },
        )

        def provider(
            source_tickers: list[str], market: str
        ) -> tuple[dict[str, QuoteData], list[str]]:
            return (
                {
                    "AAPL": QuoteData(
                        price=200.0,
                        price_date="2026-06-18",
                        currency="USD",
                        annual_dividend_ttm=2.0,
                        forward_annual_dividend=2.4,
                    )
                },
                [],
            )

        payload = get_dividend_continuity(
            "US", force_refresh=True, quote_provider=provider
        )
        apple = next(item for item in payload["items"] if item["ticker"] == "AAPL")

        self.assertEqual(apple["price"], 100.0)
        self.assertEqual(apple["recentYieldPct"], 5.0)
        self.assertEqual(apple["forwardYieldPct"], 6.0)
        self.assertTrue(apple["manualOverride"])
        self.assertEqual(apple["dataStatus"], "수동 입력")

        self.assertTrue(remove_manual_dividend_override("US", "AAPL"))

    def test_manual_override_can_add_new_ticker(self) -> None:
        upsert_manual_dividend_override(
            "US",
            "NEWT",
            {
                "companyName": "New Ticker Inc",
                "sector": "테스트",
                "tier": "수동",
                "dividendGrowthYears": 3,
                "price": 50.0,
                "priceDate": "2026-06-19",
                "currency": "USD",
                "annualDividendTtm": 2.0,
                "forwardAnnualDividend": 2.5,
            },
        )

        def provider(
            source_tickers: list[str], market: str
        ) -> tuple[dict[str, QuoteData], list[str]]:
            return ({}, [])

        payload = get_dividend_continuity(
            "US", force_refresh=True, quote_provider=provider
        )
        new_ticker = next(item for item in payload["items"] if item["ticker"] == "NEWT")

        self.assertEqual(new_ticker["companyName"], "New Ticker Inc")
        self.assertEqual(new_ticker["sourceTicker"], "NEWT")
        self.assertEqual(new_ticker["tier"], "수동")
        self.assertEqual(new_ticker["recentYieldPct"], 4.0)
        self.assertEqual(new_ticker["forwardYieldPct"], 5.0)
        self.assertTrue(new_ticker["manualOverride"])
        self.assertEqual(new_ticker["dataStatus"], "수동 입력")

        self.assertTrue(remove_manual_dividend_override("US", "NEWT"))


if __name__ == "__main__":
    unittest.main()
