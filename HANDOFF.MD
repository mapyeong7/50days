# HANDOFF

## Project

- Name: KOSPI 50-day deviation dashboard
- Location: `C:\trading\50days`
- Stack:
  - Backend: Python, FastAPI, pykrx, pandas, uvicorn
  - Frontend: React, Vite, TypeScript, Tailwind CSS, Recharts
- Local URLs:
  - Frontend: `http://127.0.0.1:5173`
  - Backend health: `http://127.0.0.1:8000/health`

## Current State

The app fetches KOSPI index data through `pykrx`, calculates MA50 and 50-day deviation, and renders a dashboard with:

- Compact summary box
- KOSPI close + MA50 chart
- 50-day deviation chart
- Deviation range guide
- Period controls on the deviation chart: `1주`, `1달`, `1년`, `5년`, `10년`
- Mouse wheel zoom and touch pinch zoom on the deviation chart

The backend now fetches about 10 years plus extra buffer days:

```python
LOOKBACK_DAYS = 365 * 10 + 120
```

This is needed because MA50 drops the first 49 trading rows after calculation.

## Important Files

- Backend entry: `backend/app/main.py`
- KOSPI data/calculation service: `backend/app/services/kospi_service.py`
- Market status thresholds: `backend/app/utils/market_status.py`
- Frontend app shell: `frontend/src/App.tsx`
- Summary box: `frontend/src/components/SummaryCard.tsx`
- Price chart: `frontend/src/components/KospiPriceChart.tsx`
- Deviation chart: `frontend/src/components/DeviationChart.tsx`
- Deviation guide: `frontend/src/components/DeviationGuide.tsx`
- API client: `frontend/src/api/kospiApi.ts`

## Backend API

- `GET /health`
- `GET /api/kospi/latest`
- `GET /api/kospi/history`

Response shape:

```json
{
  "date": "2026-06-18",
  "close": 9063.84,
  "ma50": 7294.89,
  "deviation50": 124.25,
  "status": "과열 주의"
}
```

## KRX Credentials

`pykrx==1.2.8` can require authenticated KRX access. Use:

```text
backend/.env
```

Required keys:

```env
KRX_ID=
KRX_PW=
```

Do not commit `backend/.env`. It is ignored by `.gitignore`.

Note: `kospi_service.py` uses:

```python
load_dotenv(BACKEND_DIR / ".env", override=True)
```

This is intentional. The Windows environment had placeholder values, and `.env` must override them.

## Data Management

Current data management is in-memory cache only.

- First API call of the day fetches KRX data through pykrx.
- Calculated history is saved in process memory.
- Later calls on the same local Korea date return the cached data.
- Server restart clears the cache.

Current cache location:

```python
_cache = {"date": None, "data": None}
```

For deployment, the next recommended step is adding persistent storage:

1. SQLite for local/simple deployment
2. Postgres for real hosting, e.g. Supabase/Railway/Render Postgres
3. Daily post-market update job

Recommended future flow:

```text
pykrx -> DB upsert -> API reads DB -> refresh only when stale
```

## Run Locally

Backend:

```powershell
cd C:\trading\50days\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend:

```powershell
cd C:\trading\50days\frontend
pnpm install
pnpm run dev --host 127.0.0.1 --port 5173
```

If `pnpm` is unavailable, use Node/npm after installing dependencies:

```powershell
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

## Verification Commands

Backend:

```powershell
cd C:\trading\50days
.\backend\.venv\Scripts\python.exe -m compileall backend\app
Invoke-RestMethod -Uri http://127.0.0.1:8000/health
```

Frontend:

```powershell
cd C:\trading\50days\frontend
pnpm run build
```

Data range check:

```powershell
$data = Invoke-RestMethod -Uri http://127.0.0.1:8000/api/kospi/history
[pscustomobject]@{ Count = $data.Count; FirstDate = $data[0].date; LastDate = $data[-1].date }
```

Last verified range during development:

```text
Count: 2483
FirstDate: 2016-05-03
LastDate: 2026-06-18
```

## Current UX Notes

- Summary information is grouped as:
  - `기준일 + 시장 상태`
  - `현재 KOSPI + 50일 이동평균`
  - `50일 이격도`
- The deviation chart has selectable ranges:
  - `1주`, `1달`, `1년`, `5년`, `10년`
- Zoom support:
  - Mouse wheel over the chart
  - Two-finger pinch on touch screens
  - Double-click or `초기화` button resets the visible window

## Deviation Thresholds

| Deviation | Status |
| --- | --- |
| `< 95%` | 침체 |
| `95% ~ 105%` | 정상 |
| `105% ~ 115%` | 강세 |
| `115% ~ 125%` | 과열 주의 |
| `>= 125%` | 과열 |

## Deployment Notes

Do not rely on memory cache only after deployment. Add DB storage before serious use.

Recommended first deployment shape:

```text
FastAPI + Postgres + scheduled daily refresh + React static frontend
```

Possible hosts:

- Frontend: Vercel or Netlify
- Backend: Render, Railway, Fly.io, Cloud Run
- DB: Supabase Postgres, Railway Postgres, Neon

## Git Notes

At handoff time, the repository had no prior commits and no remote configured.

Before pushing:

```powershell
git remote add origin <repo-url>
git add .
git commit -m "Build KOSPI MA50 deviation dashboard"
git push -u origin main
```

Make sure `backend/.env` remains ignored.
