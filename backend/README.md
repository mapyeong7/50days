# Market Dashboard API

FastAPI backend for market dashboard data. The first implemented API fetches
KOSPI index data from `pykrx`, calculates the 50-day moving average, and returns
MA50 deviation data as JSON.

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

The KOSPI index code is `1001`. Data is cached in memory for the current process
and persisted to SQLite by local Korea date. The default database path is
`backend/data/kospi.sqlite3`.

To override the database location, add this to `backend/.env`:

```text
KOSPI_DB_PATH=/absolute/path/to/kospi.sqlite3
```

## Optional KRX Credentials

Recent `pykrx` versions can require KRX login credentials depending on the KRX response path. If KOSPI data requests fail with a pykrx/KRX error, create `backend/.env`:

```text
KRX_ID=your_krx_id
KRX_PW=your_krx_password
```
