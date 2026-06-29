import {
  AlertCircle,
  BarChart3,
  Home,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { fetchKospiHistory } from "./api/kospiApi";
import DashboardOverview from "./components/DashboardOverview";
import DeviationExplanation from "./components/DeviationExplanation";
import DeviationGuide from "./components/DeviationGuide";
import DeviationChart from "./components/DeviationChart";
import DividendContinuityPage from "./components/DividendContinuityPage";
import FeaturePlaceholder from "./components/FeaturePlaceholder";
import FearGreedPage from "./components/FearGreedPage";
import KospiPriceChart from "./components/KospiPriceChart";
import RecentRecords from "./components/RecentRecords";
import SummaryCard from "./components/SummaryCard";
import { menuItems, placeholderDescriptions } from "./config/menu";
import type { MenuKey } from "./config/menu";
import type { KospiData } from "./types/kospi";

function App() {
  const [activeMenu, setActiveMenu] = useState<MenuKey>("dashboard");
  const [data, setData] = useState<KospiData[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [dividendRefreshNonce, setDividendRefreshNonce] = useState(0);
  const [fearGreedRefreshNonce, setFearGreedRefreshNonce] = useState(0);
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
    if (activeMenu === "kospi" && data.length === 0 && !loading && !error) {
      void loadData();
    }
  }, [activeMenu, data.length, error, loadData, loading]);

  const latest = useMemo(() => (data.length > 0 ? data[data.length - 1] : null), [data]);
  const previous = useMemo(
    () => (data.length > 1 ? data[data.length - 2] : null),
    [data],
  );
  const activeMenuItem =
    menuItems.find((item) => item.key === activeMenu) ?? menuItems[0];

  const renderActiveMenu = () => {
    if (activeMenu === "dividendContinuity") {
      return <DividendContinuityPage refreshNonce={dividendRefreshNonce} />;
    }

    if (activeMenu === "fearGreed") {
      return <FearGreedPage refreshNonce={fearGreedRefreshNonce} />;
    }

    if (activeMenu !== "dashboard" && activeMenu !== "kospi") {
      return (
        <FeaturePlaceholder
          description={placeholderDescriptions[activeMenu]}
          title={activeMenuItem.label}
        />
      );
    }

    if (activeMenu === "dashboard") {
      return (
        <DashboardOverview
          items={menuItems}
          onSelectMenu={setActiveMenu}
        />
      );
    }

    if (loading) {
      return (
        <section className="rounded-lg border border-gray-200 bg-white p-5 text-gray-700 shadow-panel">
          데이터를 불러오는 중입니다...
        </section>
      );
    }

    if (!latest) {
      return null;
    }

    if (activeMenu === "kospi") {
      return (
        <>
          <SummaryCard latest={latest} previous={previous} />

          <DeviationGuide latest={latest} />

          <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <KospiPriceChart data={data} />
            <DeviationChart data={data} />
          </section>

          <RecentRecords data={data} />

          <DeviationExplanation />
        </>
      );
    }

    return null;
  };

  const activeMenuNeedsKospi = activeMenu === "kospi";
  const activeMenuCanRefresh =
    activeMenu === "kospi" ||
    activeMenu === "dividendContinuity" ||
    activeMenu === "fearGreed";
  const handleHeaderRefresh = () => {
    if (activeMenu === "dividendContinuity") {
      setDividendRefreshNonce((current) => current + 1);
      return;
    }
    if (activeMenu === "fearGreed") {
      setFearGreedRefreshNonce((current) => current + 1);
      return;
    }
    if (activeMenu !== "kospi") {
      return;
    }
    void loadData(true);
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] px-4 py-5 text-gray-900 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <header className="flex items-center justify-between gap-3 border-b border-gray-200 pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-md border border-gray-200 bg-white text-blue-600 shadow-sm">
              <BarChart3 className="h-8 w-8" aria-hidden="true" />
            </span>
            <h1 className="text-lg font-semibold leading-tight text-gray-950 min-[430px]:text-xl">
              {activeMenu === "dashboard" ? "시장 대시보드" : activeMenuItem.label}
            </h1>
          </div>

          <div className="flex flex-none items-center gap-2">
            {activeMenu !== "dashboard" ? (
              <button
                aria-label="홈으로 이동"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 shadow-sm transition hover:border-blue-400 hover:text-blue-700"
                onClick={() => setActiveMenu("dashboard")}
                type="button"
              >
                <Home className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}

            {activeMenuCanRefresh ? (
              <button
                aria-label="새로고침"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 shadow-sm transition hover:border-blue-400 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={activeMenuNeedsKospi && refreshing}
                onClick={handleHeaderRefresh}
                type="button"
              >
                <RefreshCw
                  className={`h-5 w-5 ${
                    activeMenuNeedsKospi && refreshing ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            ) : null}
          </div>
        </header>

        {error && activeMenuNeedsKospi ? (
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

        {!error || !activeMenuNeedsKospi ? (
          renderActiveMenu()
        ) : null}

        {!error && activeMenuNeedsKospi && !loading && !latest ? (
          <section className="rounded-lg border border-gray-200 bg-white p-5 text-gray-700 shadow-panel">
            표시할 KOSPI 데이터가 없습니다.
          </section>
        ) : null}
      </div>
    </main>
  );
}

export default App;
