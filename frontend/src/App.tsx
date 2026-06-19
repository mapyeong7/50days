import {
  AlertCircle,
  BarChart3,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { fetchKospiHistory } from "./api/kospiApi";
import DashboardOverview from "./components/DashboardOverview";
import DeviationExplanation from "./components/DeviationExplanation";
import DeviationGuide from "./components/DeviationGuide";
import DeviationChart from "./components/DeviationChart";
import FeaturePlaceholder from "./components/FeaturePlaceholder";
import KospiPriceChart from "./components/KospiPriceChart";
import RecentRecords from "./components/RecentRecords";
import SummaryCard from "./components/SummaryCard";
import { menuItems, placeholderDescriptions } from "./config/menu";
import type { MenuKey } from "./config/menu";
import type { KospiData } from "./types/kospi";

function App() {
  const [activeMenu, setActiveMenu] = useState<MenuKey>("dashboard");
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
  const previous = useMemo(
    () => (data.length > 1 ? data[data.length - 2] : null),
    [data],
  );
  const activeMenuItem =
    menuItems.find((item) => item.key === activeMenu) ?? menuItems[0];

  const renderActiveMenu = () => {
    if (!latest) {
      return null;
    }

    if (activeMenu === "dashboard") {
      return (
        <DashboardOverview
          latest={latest}
          onOpenKospi={() => setActiveMenu("kospi")}
          previous={previous}
        />
      );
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

    return (
      <FeaturePlaceholder
        description={placeholderDescriptions[activeMenu]}
        title={activeMenuItem.label}
      />
    );
  };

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
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <header className="flex items-center justify-between gap-3 border-b border-gray-200 pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-md border border-gray-200 bg-white text-blue-600 shadow-sm">
              <BarChart3 className="h-8 w-8" aria-hidden="true" />
            </span>
            <h1 className="text-xl font-black leading-tight text-gray-950 min-[430px]:text-2xl">
              시장 대시보드
            </h1>
          </div>

          <div className="flex flex-none items-center gap-2">
            <button
              aria-label="새로고침"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 shadow-sm transition hover:border-blue-400 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={refreshing}
              onClick={() => void loadData(true)}
              type="button"
            >
              <RefreshCw
                className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        <nav className="rounded-lg border border-gray-200 bg-white p-2 shadow-panel">
          <div className="flex gap-2 overflow-x-auto">
            {menuItems.map(({ description, Icon, key, label }) => {
              const selected = activeMenu === key;
              return (
                <button
                  className={`flex min-w-36 items-center gap-2 rounded-md px-3 py-2 text-left transition ${
                    selected
                      ? "bg-gray-950 text-white"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-950"
                  }`}
                  key={key}
                  onClick={() => setActiveMenu(key)}
                  type="button"
                >
                  <Icon className="h-4 w-4 flex-none" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{label}</span>
                    <span
                      className={`block truncate text-xs ${
                        selected ? "text-gray-300" : "text-gray-400"
                      }`}
                    >
                      {description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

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
          renderActiveMenu()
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
