# Market Dashboard Frontend

React/Vite frontend for the market dashboard. The current primary menu is
KOSPI 50일 이격도, with additional dashboard menu slots prepared for future
market indicators.

React, Vite, TypeScript, Tailwind CSS, Recharts로 만든 대시보드입니다.

## Run

```bash
npm install
npm run dev
```

`pnpm` 사용도 가능합니다.

```bash
pnpm install
pnpm run dev
```

기본 API 주소는 `http://localhost:8000`입니다. 다른 주소를 쓰려면 `.env`에 값을 넣습니다.

```text
VITE_API_BASE_URL=http://localhost:8000
```
