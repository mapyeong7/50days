import { AlertCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { fetchKospiHistory } from "./api/kospiApi";
import DeviationGuide from "./components/DeviationGuide";
import DeviationChart from "./components/DeviationChart";
import KospiPriceChart from "./components/KospiPriceChart";
import SummaryCard from "./components/SummaryCard";
import type { KospiData } from "./types/kospi";

function App() {
  const [data, setData] = useState<KospiData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const result = await fetchKospiHistory();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const latest = useMemo(() => (data.length > 0 ? data[data.length - 1] : null), [data]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] p-6 text-gray-800">
        <div className="rounded-lg border border-gray-200 bg-white px-5 py-4 shadow-panel">
          데이터를 불러오는 중입니다...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] px-4 py-5 text-gray-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <header className="flex flex-col gap-4 border-b border-gray-200 pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold text-teal-700">KOSPI Market Temperature</p>
            <h1 className="mt-2 text-3xl font-bold text-gray-950 md:text-4xl">
              KOSPI 50일 이격도 대시보드
            </h1>
            <p className="mt-2 max-w-2xl text-base leading-7 text-gray-600">
              KOSPI가 50일 이동평균선 대비 어느 위치에 있는지 확인합니다.
            </p>
          </div>

          <button
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 shadow-sm transition hover:border-teal-500 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={refreshing}
            onClick={() => void loadData(true)}
            type="button"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            새로고침
          </button>
        </header>

        {error ? (
          <section className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
              <div>
                <h2 className="font-bold">데이터를 표시할 수 없습니다</h2>
                <p className="mt-1 text-sm leading-6">{error}</p>
              </div>
            </div>
          </section>
        ) : null}

        {!error && latest ? (
          <>
            <SummaryCard latest={latest} />

            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <KospiPriceChart data={data} />
              <DeviationChart data={data} />
            </section>

            <DeviationGuide />

            <footer className="rounded-lg border border-gray-200 bg-white p-4 text-sm leading-6 text-gray-600 shadow-panel">
              50일 이격도는 KOSPI 종가를 50일 이동평균으로 나눈 뒤 100을 곱한 값입니다.
              이 웹앱은 투자 판단을 돕기 위한 참고 도구이며, 매수·매도 추천이 아닙니다.
              투자 결정과 그 결과는 사용자에게 있습니다.
            </footer>
          </>
        ) : null}

        {!error && !latest ? (
          <section className="rounded-lg border border-gray-200 bg-white p-5 text-gray-700 shadow-panel">
            표시할 KOSPI 데이터가 없습니다.
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default App;
