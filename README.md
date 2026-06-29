# Market Dashboard

시장 지표를 하나의 대표 대시보드에서 확인하는 투자 참고용 웹앱입니다.
현재 구현된 주요 기능은 KOSPI 50일 이격도, 배당 지속기업, 공포탐욕 메뉴입니다.

## 현재 기능

- 대표 대시보드 홈
- KOSPI 50일 이격도 요약
- KOSPI와 50일 이동평균 차트
- 50일 이격도 구간별 색상 차트
- 최근 기록과 이격도 해석 카드
- 미국·일본 배당 지속기업 리스트
- 배당 지속기업 현재가, 최근 12개월 배당수익률, 예상 배당수익률
- S&P500/NASDAQ 공포탐욕 점수와 오실레이터

## 예정 메뉴

- 환율·금리 등 매크로 지표
- 업종 흐름
- 조건 알림
- 데이터 로그

## 계산식

```text
50일 이동평균 = 최근 50거래일 KOSPI 종가 합계 / 50
50일 이격도 = KOSPI 종가 / 50일 이동평균 * 100
```

## 기술 스택

- Frontend: React, Vite, TypeScript, Tailwind CSS, Recharts
- Backend: Python, FastAPI, pykrx `1.2.8`, yfinance, pandas, uvicorn
- Data: `pykrx.stock.get_index_ohlcv_by_date`, KOSPI index code `1001`, yfinance, SQLite cache

## 백엔드 실행

PowerShell:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

macOS/Linux:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## 프론트엔드 실행

```bash
cd frontend
npm install
npm run dev
```

`pnpm`을 쓰는 경우에는 아래처럼 실행해도 됩니다.

```bash
pnpm install
pnpm run dev
```

프론트엔드 기본 API 주소는 `http://localhost:8000`입니다. 배포나 포트 변경이 필요하면 `frontend/.env`에 설정합니다.

```text
VITE_API_BASE_URL=http://localhost:8000
```

## 선택 환경변수

최근 `pykrx`/KRX 응답 환경에서는 지수 조회 시 KRX 인증정보가 필요할 수 있습니다. 데이터 요청이 실패하면 `backend/.env`에 실제 KRX 계정을 설정합니다.

```text
KRX_ID=your_krx_id
KRX_PW=your_krx_password
```

SQLite 저장 위치는 기본적으로 `backend/data/kospi.sqlite3`입니다. 필요하면
`backend/.env`에서 변경할 수 있습니다.

```text
KOSPI_DB_PATH=/absolute/path/to/kospi.sqlite3
DIVIDEND_CONTINUITY_DB_PATH=/absolute/path/to/dividend_continuity.sqlite3
FEAR_GREED_DB_PATH=/absolute/path/to/fear_greed.sqlite3
```

## API

### `GET /health`

서버 상태를 확인합니다.

```json
{
  "status": "ok"
}
```

### `GET /api/kospi/latest`

최신 KOSPI 50일 이격도 데이터를 반환합니다.

```json
{
  "date": "2026-06-17",
  "close": 3012.45,
  "ma50": 2875.3,
  "deviation50": 104.77,
  "status": "정상"
}
```

### `GET /api/kospi/history`

KOSPI 50일 이격도 히스토리를 반환합니다.

```json
[
  {
    "date": "2026-04-01",
    "close": 2780.15,
    "ma50": 2701.33,
    "deviation50": 102.92,
    "status": "정상"
  }
]
```

### `GET /api/dividend-continuity?market=US|JP`

미국 또는 일본 배당 지속기업 리스트와 현재 가격 기준 배당수익률을 반환합니다.
`force=true`를 함께 보내면 같은 날짜 캐시가 있어도 다시 수집을 시도합니다.

```json
{
  "market": "US",
  "updatedAt": "2026-06-19T00:00:00+00:00",
  "summary": {
    "market": "US",
    "itemCount": 111,
    "normalCount": 80,
    "issueCount": 31,
    "averageRecentYieldPct": 2.74,
    "averageForwardYieldPct": 2.81,
    "maxDividendGrowthYears": 72,
    "updatedAt": "2026-06-19T00:00:00+00:00"
  },
  "errors": [],
  "items": [
    {
      "market": "US",
      "ticker": "AAPL",
      "sourceTicker": "AAPL",
      "companyName": "Apple",
      "tier": "CONTENDER",
      "price": 200.0,
      "currency": "USD",
      "annualDividendTtm": 2.0,
      "recentYieldPct": 1.0,
      "forwardAnnualDividend": 2.4,
      "forwardYieldPct": 1.2,
      "dataStatus": "정상"
    }
  ]
}
```

### `GET /api/fear-greed`

S&P500/NASDAQ 기반 커스텀 공포탐욕 점수와 오실레이터 히스토리를 반환합니다.
`force=true`를 함께 보내면 같은 날짜 캐시가 있어도 다시 수집을 시도합니다.

```json
{
  "updatedAt": "2026-06-19T00:00:00+00:00",
  "refreshedForDate": "2026-06-19",
  "latest": {
    "date": "2026-06-18",
    "spxPrice": 5900.25,
    "ndxPrice": 19200.5,
    "spxScore": 64.2,
    "ndxScore": 67.8,
    "spxOscillator": 1.25,
    "ndxOscillator": 1.48,
    "vix": 14.2,
    "riskAppetite": 0.84,
    "bondSpread": 0.38,
    "spxLabel": "탐욕",
    "ndxLabel": "탐욕"
  },
  "series": [],
  "errors": []
}
```

## 상태 기준

| 50일 이격도 | 상태 | 해석 |
| --- | --- | --- |
| 105% 이하 | 과열해소 | 50일선 대비 과열 부담이 낮아진 구간 |
| 105% 초과 ~ 120% 미만 | 정상 | 상승 부담이 크지 않은 관찰 구간 |
| 120% 이상 ~ 130% 미만 | 과열 경계 (관심) | 단기 상승 부담이 커지는 관심 구간 |
| 130% 이상 | 과열 | 단기 조정 가능성 확대 |

## 주의사항

이 웹앱은 투자 판단을 돕기 위한 참고 도구입니다. 매수·매도 추천이 아니며, 투자 결정은 사용자의 책임입니다.
배당 지속기업 메뉴의 v1 시세·배당 데이터는 무료 yfinance 기반이며, 실시간 시세나 보장된 애널리스트 컨센서스 데이터가 아닙니다.
