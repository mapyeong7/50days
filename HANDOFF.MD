# HANDOFF

## Current Project Root

Use this folder as the only working directory:

```text
/Users/passi/Documents/market-dashboard
```

Do not use the old folder path. It was removed after the project rename:

```text
/Users/passi/Documents/50days
```

GitHub repository:

```text
https://github.com/mapyeong7/market-dashboard.git
```

Local git remote is already set to:

```text
origin  https://github.com/mapyeong7/market-dashboard.git
```

## Project Role

This project is now `Market Dashboard`, not a single-purpose KOSPI app.

The first real implemented feature is:

```text
KOSPI 50-day deviation
```

The second real implemented feature is:

```text
US/Japan dividend continuity list
```

The third real implemented feature is:

```text
S&P500/NASDAQ fear-greed oscillator
```

It lives inside a broader dashboard shell. Future features such as macro
indicators, sector flow, alerts, and data logs should be added as peer dashboard
menus.

## Current Local Preview

The in-app browser is currently showing:

```text
http://127.0.0.1:5174/
```

Port `5173` previously had a stale dev server and was stopped. Use `5174` for
this current session unless you intentionally restart everything.

Backend health URL:

```text
http://127.0.0.1:8000/health
```

## Stack

- Backend: Python, FastAPI, pykrx, yfinance, pandas, SQLite, uvicorn
- Frontend: React, Vite, TypeScript, Tailwind CSS, Recharts, lucide-react
- Data source: `pykrx.stock.get_index_ohlcv_by_date`, KOSPI index code `1001`
- Dividend source: static TSV seed lists plus yfinance price/dividend data
- Local persistence: SQLite cache plus in-memory process cache

## Directory Roles

```text
market-dashboard/
├─ README.md
├─ HANDOFF.MD
├─ backend/
└─ frontend/
```

`README.md`

Project-facing documentation: run commands, API, formula, thresholds, and
general notes.

`HANDOFF.MD`

Developer handoff notes. Keep this updated when architecture, paths, ports, or
feature boundaries change.

`backend/`

Owns data fetching, calculations, caching, persistence, and API responses.

`frontend/`

Owns the dashboard shell, menu navigation, chart UI, cards, and client-side API
calls.

## Important Backend Files

```text
backend/app/main.py
backend/app/models/dividend_continuity.py
backend/app/models/kospi.py
backend/app/services/dividend_continuity_repository.py
backend/app/services/dividend_continuity_seed.py
backend/app/services/dividend_continuity_service.py
backend/app/services/kospi_service.py
backend/app/services/kospi_repository.py
backend/app/data/dividend_continuity_us.tsv
backend/app/data/dividend_continuity_jp.tsv
backend/app/utils/market_status.py
backend/tests/test_dividend_continuity.py
backend/tests/test_kospi_repository.py
```

Roles:

- `main.py`: FastAPI app and current KOSPI API routes.
- `models/dividend_continuity.py`: dividend continuity API response types.
- `models/kospi.py`: API response types.
- `services/dividend_continuity_repository.py`: SQLite persistence for market-level dividend payloads.
- `services/dividend_continuity_seed.py`: parses US/JP TSV lists and emits validation warnings.
- `services/dividend_continuity_service.py`: merges seed data with yfinance price/dividend metrics.
- `services/kospi_service.py`: KOSPI fetch, MA50 calculation, deviation
  calculation, same-day cache orchestration.
- `services/kospi_repository.py`: SQLite persistence for calculated KOSPI
  history.
- `app/data/dividend_continuity_*.tsv`: static dividend-growth universes.
- `utils/market_status.py`: Deviation threshold classification.
- `tests/`: backend unit tests.

Deleted during cleanup:

```text
backend/app/services/alert_service.py
backend/app/services/telegram_service.py
```

They were future-only placeholders and were not used by the current app.

## Important Frontend Files

```text
frontend/src/App.tsx
frontend/src/config/menu.ts
frontend/src/api/dividendContinuityApi.ts
frontend/src/api/kospiApi.ts
frontend/src/types/dividendContinuity.ts
frontend/src/types/kospi.ts
frontend/src/components/DividendContinuityPage.tsx
frontend/src/components/DashboardOverview.tsx
frontend/src/components/SummaryCard.tsx
frontend/src/components/DeviationGuide.tsx
frontend/src/components/KospiPriceChart.tsx
frontend/src/components/DeviationChart.tsx
frontend/src/components/RecentRecords.tsx
frontend/src/components/DeviationExplanation.tsx
frontend/src/components/FeaturePlaceholder.tsx
frontend/src/hooks/useChartViewport.ts
frontend/src/utils/chartRanges.ts
frontend/src/utils/deviationBands.ts
frontend/src/utils/formatters.ts
```

Roles:

- `App.tsx`: app shell, loading/error state, active menu rendering.
- `config/menu.ts`: dashboard menu registry and placeholder copy.
- `api/dividendContinuityApi.ts`: frontend API client for the US/JP dividend endpoint.
- `api/kospiApi.ts`: frontend API client for backend KOSPI endpoints.
- `types/dividendContinuity.ts`: dividend continuity API types.
- `DividendContinuityPage.tsx`: US/Japan tabs, filters, summary cards, and sortable table.
- `DashboardOverview.tsx`: main dashboard home screen.
- `SummaryCard.tsx`: KOSPI deviation summary.
- `DeviationGuide.tsx`: current deviation position/range guide.
- `KospiPriceChart.tsx`: KOSPI close and MA50 chart.
- `DeviationChart.tsx`: 50-day deviation chart with band coloring.
- `RecentRecords.tsx`: simple recent history table.
- `DeviationExplanation.tsx`: explanation/interpretation card.
- `FeaturePlaceholder.tsx`: placeholder for future menus.
- `useChartViewport.ts`: chart pinch, wheel zoom, drag pan, reset behavior.
- `chartRanges.ts`: chart range presets.
- `deviationBands.ts`: deviation bands and labels.
- `formatters.ts`: shared number/sign/trend formatting.

## Current Dashboard Menus

Menus are registered in:

```text
frontend/src/config/menu.ts
```

Current menu keys:

```text
dashboard
kospi
dividendContinuity
fearGreed
macro
sectors
alerts
dataLogs
```

`dashboard`, `kospi`, `dividendContinuity`, and `fearGreed` are real screens
right now. The others are placeholders.

## Adding A New Feature

Treat each major feature as a peer module to KOSPI.

Example: fear-greed oscillator.

Backend should usually get:

```text
backend/app/models/fear_greed.py
backend/app/services/fear_greed_service.py
backend/app/services/fear_greed_repository.py
```

Frontend can start with either the existing flat structure:

```text
frontend/src/api/fearGreedApi.ts
frontend/src/types/fearGreed.ts
frontend/src/components/FearGreedPage.tsx
```

Or, if the feature grows, prefer a feature folder:

```text
frontend/src/features/fearGreed/
├─ api.ts
├─ types.ts
├─ FearGreedPage.tsx
├─ OscillatorCard.tsx
└─ FearGreedChart.tsx
```

Then connect the feature from:

```text
frontend/src/config/menu.ts
frontend/src/App.tsx
```

Rule of thumb:

- Backend owns collection, calculation, persistence, and API.
- Frontend owns display, interaction, charting, and menu navigation.
- `menu.ts` only declares that a feature exists in the dashboard.

## Backend API

Current endpoints:

```text
GET /health
GET /api/kospi/latest
GET /api/kospi/history
GET /api/dividend-continuity?market=US|JP
```

Response shape:

```json
{
  "date": "2026-06-18",
  "close": 9063.84,
  "ma50": 7294.89,
  "deviation50": 124.25,
  "status": "과열 경계 (관심)"
}
```

The backend fetches about 10 years plus buffer days:

```python
LOOKBACK_DAYS = 365 * 10 + 120
```

This is needed because MA50 drops the first 49 trading rows after calculation.

## Data And Environment

Current data management uses SQLite plus an in-memory process cache.

- First API call of the day checks in-memory cache, then SQLite cache.
- If no same-day SQLite refresh exists, the app fetches KRX data through pykrx.
- Calculated history is saved to SQLite and process memory.
- Later calls on the same local Korea date return cached data.
- Server restart keeps SQLite data and rebuilds process memory from it.

Default SQLite location:

```text
backend/data/kospi.sqlite3
backend/data/dividend_continuity.sqlite3
```

Optional override:

```env
KOSPI_DB_PATH=/absolute/path/to/kospi.sqlite3
DIVIDEND_CONTINUITY_DB_PATH=/absolute/path/to/dividend_continuity.sqlite3
```

`pykrx==1.2.8` can require authenticated KRX access. If data fetching fails,
create `backend/.env`:

```env
KRX_ID=
KRX_PW=
KOSPI_DB_PATH=
DIVIDEND_CONTINUITY_DB_PATH=
```

Do not commit `backend/.env`. It is ignored by `.gitignore`.

## Run Locally

Backend:

```bash
cd /Users/passi/Documents/market-dashboard/backend
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend for the current session:

```bash
cd /Users/passi/Documents/market-dashboard/frontend
npm run dev -- --host 127.0.0.1 --port 5174
```

If `5174` is free but you want the conventional port, use:

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

## Verification Commands

Backend tests:

```bash
cd /Users/passi/Documents/market-dashboard/backend
.venv/bin/python -m unittest discover tests
```

Frontend build:

```bash
cd /Users/passi/Documents/market-dashboard/frontend
npm run build
```

Last verification before this handoff:

```text
frontend npm run build: passed
backend unittest: 7 tests passed
```

Vite may warn that the JS chunk is larger than 500 kB. This is currently a
warning only, not a build failure.

## Current UX Notes

- App opens to the `시장 대시보드` home.
- KOSPI 50-day deviation is available as a dashboard menu.
- Dividend continuity is available as a dashboard menu with US/Japan tabs,
  tier/sector/status filters, yield filters, and a sortable table.
- Light theme is the current visual direction.
- Header has a refresh icon button only; the unused Telegram icon was removed.
- KOSPI feature includes:
  - summary card
  - current deviation range guide
  - KOSPI close + MA50 chart
  - deviation chart with colored threshold segments
  - recent records table
  - explanation card
- Charts support wheel/pinch zoom, drag pan, and double-click reset through
  shared viewport logic.

## Deviation Thresholds

| Deviation | Status |
| --- | --- |
| `<= 105%` | 과열해소 |
| `> 105% and < 120%` | 정상 |
| `>= 120% and < 130%` | 과열 경계 (관심) |
| `>= 130%` | 과열 |

## Cleanup Notes

The following are intentionally not committed:

```text
backend/.venv/
frontend/node_modules/
frontend/dist/
backend/data/
__pycache__/
```

`frontend/dist` and Python `__pycache__` were removed after verification.
`.venv` and `node_modules` remain locally because they are needed for local
development.

## Codex Workspace Note

This Codex thread was originally opened against the old project folder. If the
app says the directory is missing, the project itself is still fine; the thread
workspace metadata is stale.

For a clean continuation, open a new Codex thread directly in:

```text
/Users/passi/Documents/market-dashboard
```

In this existing thread, always run commands with:

```text
workdir=/Users/passi/Documents/market-dashboard
```

## Git Notes

There are local uncommitted changes from the dashboard conversion, cleanup, and
refactor. Review before committing.

Suggested commit message:

```text
Build market dashboard shell
```

Before pushing:

```bash
cd /Users/passi/Documents/market-dashboard
git status
git add .
git commit -m "Build market dashboard shell"
git push -u origin main
```

Make sure `backend/.env` remains ignored.

## Deployment Direction

For serious hosted use, do not rely on memory cache only.

Recommended first production shape:

```text
React static frontend + backend API + persistent DB + scheduled daily refresh
```

If moving fully into Cloudflare later, likely candidates are:

- Cloudflare Pages for frontend
- Cloudflare Workers for API or proxy layer
- Cloudflare D1 or external Postgres for stored indicator history
- Cloudflare scheduled jobs for post-market refresh
