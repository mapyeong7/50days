# Market Dashboard

시장 지표를 하나의 대표 대시보드에서 확인하는 투자 참고용 웹앱입니다.
현재 구현된 첫 번째 기능은 KOSPI 50일 이격도 메뉴입니다.

## 현재 기능

- 대표 대시보드 홈
- KOSPI 50일 이격도 요약
- KOSPI와 50일 이동평균 차트
- 50일 이격도 구간별 색상 차트
- 최근 기록과 이격도 해석 카드

## 예정 메뉴

- 공포탐욕 지표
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
- Backend: Python, FastAPI, pykrx `1.2.8`, pandas, uvicorn
- Data: `pykrx.stock.get_index_ohlcv_by_date`, KOSPI index code `1001`, SQLite cache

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

## 상태 기준

| 50일 이격도 | 상태 | 해석 |
| --- | --- | --- |
| 105% 이하 | 과열해소 | 50일선 대비 과열 부담이 낮아진 구간 |
| 105% 초과 ~ 120% 미만 | 정상 | 상승 부담이 크지 않은 관찰 구간 |
| 120% 이상 ~ 130% 미만 | 과열 경계 (관심) | 단기 상승 부담이 커지는 관심 구간 |
| 130% 이상 | 과열 | 단기 조정 가능성 확대 |

## 주의사항

이 웹앱은 투자 판단을 돕기 위한 참고 도구입니다. 매수·매도 추천이 아니며, 투자 결정은 사용자의 책임입니다.
