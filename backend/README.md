# Market Dashboard API

FastAPI backend for market dashboard data. The first implemented API fetches
KOSPI index data from `pykrx`, calculates the 50-day moving average, and returns
MA50 deviation data as JSON.

It also exposes a dividend continuity API for US and Japan dividend-growth
companies. The v1 market data source is `yfinance`, with static seed lists kept
under `backend/app/data`.

It also exposes a custom S&P500/NASDAQ Fear & Greed oscillator API backed by
`yfinance` and a local SQLite cache.

## Run

PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

macOS/Linux:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## API

- `GET /health`
- `GET /api/kospi/latest`
- `GET /api/kospi/history`
- `GET /api/dividend-continuity?market=US|JP`
- `GET /api/fear-greed`

The KOSPI index code is `1001`. Data is cached in memory for the current process
and persisted to SQLite by local Korea date. The default database path is
`backend/data/kospi.sqlite3`.

To override the database location, add this to `backend/.env`:

```text
KOSPI_DB_PATH=/absolute/path/to/kospi.sqlite3
DIVIDEND_CONTINUITY_DB_PATH=/absolute/path/to/dividend_continuity.sqlite3
FEAR_GREED_DB_PATH=/absolute/path/to/fear_greed.sqlite3
```

## Optional KRX Credentials

Recent `pykrx` versions can require KRX login credentials depending on the KRX response path. If KOSPI data requests fail with a pykrx/KRX error, create `backend/.env`:

```text
KRX_ID=your_krx_id
KRX_PW=your_krx_password
```

## Dividend Continuity Data

`GET /api/dividend-continuity?market=US|JP` returns static list metadata plus
current-price-derived dividend metrics. `force=true` bypasses the same-day
SQLite cache and attempts a fresh yfinance collection.

The calculated fields are:

```text
recentYieldPct = annualDividendTtm / price * 100
forwardYieldPct = forwardAnnualDividend / price * 100
```

`forwardAnnualDividend` is sourced from yfinance's forward dividend-like fields
when available. This is not guaranteed analyst consensus data.

## Fear & Greed Data

`GET /api/fear-greed` downloads S&P500, NASDAQ, VIX, 10Y, 5Y, HYG, and IEF from
`yfinance`, calculates SPX/NDX Fear & Greed scores, and returns chart-ready JSON.
`force=true` bypasses the same-day SQLite cache and attempts a fresh collection.

The v1 score combines normalized momentum, RSI, yield spread, inverse VIX, and
risk appetite. Scores are returned on a `0-100` scale; oscillator values are the
MACD histogram of the score series.
