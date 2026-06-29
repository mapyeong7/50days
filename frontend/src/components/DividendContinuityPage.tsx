import {
  AlertTriangle,
  ArrowUpDown,
  ChevronDown,
  Filter,
  PencilLine,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import {
  deleteDividendManualOverride,
  fetchDividendContinuity,
  saveDividendManualOverride,
} from "../api/dividendContinuityApi";
import type {
  DividendContinuityItem,
  DividendContinuityResponse,
  DividendMarket,
} from "../types/dividendContinuity";
import {
  formatCurrency,
  formatDateTime,
  formatOptionalNumber,
  formatPercent,
} from "../utils/formatters";

type Props = {
  refreshNonce: number;
};

type SortKey =
  | "default"
  | "ticker"
  | "rank"
  | "growth"
  | "recentYield"
  | "forwardYield";

type SortDirection = "asc" | "desc";

const MARKET_LABELS: Record<DividendMarket, string> = {
  JP: "일본",
  US: "미국",
};

const MARKET_FLAGS: Record<DividendMarket, string> = {
  JP: "🇯🇵",
  US: "🇺🇸",
};

const TIER_ORDER: Record<DividendMarket, Record<string, number>> = {
  JP: { S: 0, A: 1, B: 2, C: 3, D: 4, 참고: 5 },
  US: { KING: 0, ARISTOCRAT: 1, CONTENDER: 2 },
};

const STATUS_STYLES: Record<string, string> = {
  "가격 없음": "border-amber-200 bg-amber-50 text-amber-800",
  "배당 없음": "border-orange-200 bg-orange-50 text-orange-800",
  "수집 실패": "border-rose-200 bg-rose-50 text-rose-800",
  "수동 입력": "border-blue-200 bg-blue-50 text-blue-700",
  "예상배당 없음": "border-sky-200 bg-sky-50 text-sky-800",
  오래됨: "border-gray-200 bg-gray-50 text-gray-700",
  정상: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

const TIER_STYLES: Record<string, string> = {
  A: "border-sky-200 bg-sky-50 text-sky-800",
  ARISTOCRAT: "border-amber-200 bg-amber-50 text-amber-800",
  B: "border-emerald-200 bg-emerald-50 text-emerald-800",
  C: "border-violet-200 bg-violet-50 text-violet-800",
  CONTENDER: "border-cyan-200 bg-cyan-50 text-cyan-800",
  D: "border-gray-200 bg-gray-50 text-gray-700",
  KING: "border-gray-900 bg-gray-950 text-white",
  S: "border-rose-200 bg-rose-50 text-rose-800",
  수동: "border-blue-200 bg-blue-50 text-blue-700",
  참고: "border-slate-200 bg-slate-50 text-slate-700",
};

const MOBILE_SORT_OPTIONS: { label: string; value: `${SortKey}:${SortDirection}` }[] = [
  { label: "기본순", value: "default:desc" },
  { label: "배당률 높은순", value: "recentYield:desc" },
  { label: "예상 배당률 높은순", value: "forwardYield:desc" },
  { label: "증배연수 긴순", value: "growth:desc" },
  { label: "티커순", value: "ticker:asc" },
];

export default function DividendContinuityPage({ refreshNonce }: Props) {
  const [market, setMarket] = useState<DividendMarket>("US");
  const [data, setData] = useState<DividendContinuityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [yieldFilter, setYieldFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [expandedMobileRows, setExpandedMobileRows] = useState<Set<string>>(
    () => new Set(),
  );
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTicker, setManualTicker] = useState("");
  const [manualCompanyName, setManualCompanyName] = useState("");
  const [manualSector, setManualSector] = useState("");
  const [manualTier, setManualTier] = useState("수동");
  const [manualGrowthYears, setManualGrowthYears] = useState("");
  const [manualPrice, setManualPrice] = useState("");
  const [manualPriceDate, setManualPriceDate] = useState("");
  const [manualCurrency, setManualCurrency] = useState("USD");
  const [manualAnnualDividend, setManualAnnualDividend] = useState("");
  const [manualForwardDividend, setManualForwardDividend] = useState("");
  const [manualSaving, setManualSaving] = useState(false);
  const [manualMessage, setManualMessage] = useState<string | null>(null);

  const loadData = useCallback(
    async (force = false) => {
      if (force) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setData(null);
      }
      setError(null);

      try {
        const result = await fetchDividendContinuity(market, force);
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [market],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (refreshNonce > 0) {
      void loadData(true);
    }
  }, [loadData, refreshNonce]);

  useEffect(() => {
    setSearch("");
    setTierFilter("all");
    setSectorFilter("all");
    setStatusFilter("all");
    setYieldFilter("all");
    setSortKey("default");
    setSortDirection("desc");
    setExpandedMobileRows(new Set());
    setManualTicker("");
    setManualCompanyName("");
    setManualSector("");
    setManualTier("수동");
    setManualGrowthYears("");
    setManualMessage(null);
    setManualCurrency(market === "JP" ? "JPY" : "USD");
  }, [market]);

  useEffect(() => {
    if (!data?.items.length) {
      return;
    }

    const selected = manualTicker
      ? data.items.find((item) => item.ticker === manualTicker)
      : data.items[0];
    if (!selected) {
      return;
    }

    setManualTicker(selected.ticker);
    setManualCompanyName(selected.companyName);
    setManualSector(selected.sector);
    setManualTier(selected.tier || "수동");
    setManualGrowthYears(formatInputNumber(selected.dividendGrowthYears));
    setManualPrice(formatInputNumber(selected.price));
    setManualPriceDate(selected.priceDate ?? "");
    setManualCurrency(selected.currency || (market === "JP" ? "JPY" : "USD"));
    setManualAnnualDividend(formatInputNumber(selected.annualDividendTtm));
    setManualForwardDividend(formatInputNumber(selected.forwardAnnualDividend));
  }, [data, manualTicker, market]);

  const tierOptions = useMemo(
    () => uniqueValues(data?.items.map((item) => item.tier) ?? []),
    [data],
  );
  const sectorOptions = useMemo(
    () => uniqueValues(data?.items.map((item) => item.sector) ?? []),
    [data],
  );
  const statusOptions = useMemo(
    () => uniqueValues(data?.items.map((item) => item.dataStatus) ?? []),
    [data],
  );
  const manualTickerOptions = useMemo(
    () => uniqueItemsByTicker(data?.items ?? []),
    [data],
  );

  const visibleItems = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const minYield = yieldFilter === "all" ? null : Number(yieldFilter);
    const filtered = (data?.items ?? []).filter((item) => {
      const matchesSearch =
        !normalizedSearch ||
        [
          item.ticker,
          item.sourceTicker,
          item.companyName,
          item.localName ?? "",
          item.sector,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);
      const matchesTier = tierFilter === "all" || item.tier === tierFilter;
      const matchesSector = sectorFilter === "all" || item.sector === sectorFilter;
      const matchesStatus = statusFilter === "all" || item.dataStatus === statusFilter;
      const matchesYield =
        minYield === null ||
        (item.recentYieldPct !== null && item.recentYieldPct >= minYield);

      return (
        matchesSearch &&
        matchesTier &&
        matchesSector &&
        matchesStatus &&
        matchesYield
      );
    });

    return filtered.sort((a, b) =>
      compareItems(a, b, market, sortKey, sortDirection),
    );
  }, [
    data,
    market,
    search,
    sectorFilter,
    sortDirection,
    sortKey,
    statusFilter,
    tierFilter,
    yieldFilter,
  ]);

  const onSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDirection(key === "ticker" || key === "rank" ? "asc" : "desc");
  };

  const handleMobileSortChange = (value: `${SortKey}:${SortDirection}`) => {
    const [nextSortKey, nextDirection] = value.split(":") as [
      SortKey,
      SortDirection,
    ];
    setSortKey(nextSortKey);
    setSortDirection(nextDirection);
  };

  const toggleMobileRow = (rowKey: string) => {
    setExpandedMobileRows((current) => {
      const next = new Set(current);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.add(rowKey);
      }
      return next;
    });
  };

  const selectedManualItem = useMemo(
    () => data?.items.find((item) => item.ticker === manualTicker) ?? null,
    [data, manualTicker],
  );
  const selectedMobileSortValue = `${sortKey}:${sortDirection}` as `${SortKey}:${SortDirection}`;
  const mobileSortValue = MOBILE_SORT_OPTIONS.some(
    (option) => option.value === selectedMobileSortValue,
  )
    ? selectedMobileSortValue
    : "default:desc";

  const handleManualTickerChange = (ticker: string) => {
    const normalizedTicker = normalizeTickerInput(ticker, market);
    setManualTicker(normalizedTicker);
    setManualMessage(null);

    if (!normalizedTicker) {
      setManualCompanyName("");
      setManualSector("");
      setManualTier("수동");
      setManualGrowthYears("");
      setManualPrice("");
      setManualPriceDate("");
      setManualCurrency(market === "JP" ? "JPY" : "USD");
      setManualAnnualDividend("");
      setManualForwardDividend("");
      return;
    }

    const item = data?.items.find(
      (candidate) => candidate.ticker === normalizedTicker,
    );
    if (!item) {
      setManualCompanyName(normalizedTicker);
      setManualSector("수동 추가");
      setManualTier("수동");
      setManualGrowthYears("");
      setManualPrice("");
      setManualPriceDate("");
      setManualCurrency(market === "JP" ? "JPY" : "USD");
      setManualAnnualDividend("");
      setManualForwardDividend("");
      return;
    }
    setManualCompanyName(item.companyName);
    setManualSector(item.sector);
    setManualTier(item.tier || "수동");
    setManualGrowthYears(formatInputNumber(item.dividendGrowthYears));
    setManualPrice(formatInputNumber(item.price));
    setManualPriceDate(item.priceDate ?? "");
    setManualCurrency(item.currency || (market === "JP" ? "JPY" : "USD"));
    setManualAnnualDividend(formatInputNumber(item.annualDividendTtm));
    setManualForwardDividend(formatInputNumber(item.forwardAnnualDividend));
  };

  const handleManualSave = async () => {
    if (!manualTicker) {
      setManualMessage("종목을 선택하세요.");
      return;
    }

    setManualSaving(true);
    setManualMessage(null);

    try {
      await saveDividendManualOverride(market, manualTicker, {
        annualDividendTtm: parseManualNumber(manualAnnualDividend),
        companyName: cleanManualText(manualCompanyName) || manualTicker,
        currency: manualCurrency || null,
        dividendGrowthYears: parseManualInteger(manualGrowthYears),
        forwardAnnualDividend: parseManualNumber(manualForwardDividend),
        price: parseManualNumber(manualPrice),
        priceDate: manualPriceDate || null,
        sector: cleanManualText(manualSector) || "수동 추가",
        tier: cleanManualText(manualTier) || "수동",
      });
      const result = await fetchDividendContinuity(market);
      setData(result);
      setManualMessage("수동 입력값을 저장했습니다.");
    } catch (err) {
      setManualMessage(
        err instanceof Error ? err.message : "수동 입력값 저장에 실패했습니다.",
      );
    } finally {
      setManualSaving(false);
    }
  };

  const handleManualDelete = async () => {
    if (!manualTicker) {
      setManualMessage("종목을 선택하세요.");
      return;
    }

    setManualSaving(true);
    setManualMessage(null);

    try {
      await deleteDividendManualOverride(market, manualTicker);
      const result = await fetchDividendContinuity(market);
      setData(result);
      setManualMessage("수동 입력값을 삭제했습니다.");
    } catch (err) {
      setManualMessage(
        err instanceof Error ? err.message : "수동 입력값 삭제에 실패했습니다.",
      );
    } finally {
      setManualSaving(false);
    }
  };

  return (
    <section className="grid gap-5">
      <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-panel">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm font-bold text-blue-700">Dividend Continuity</p>
            <h2 className="mt-2 text-xl font-semibold text-gray-950">
              배당 지속기업
            </h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              연속 증배 기업의 현재 가격, 최근 배당수익률, 예상 배당수익률을 함께 봅니다.
            </p>
            {data ? (
              <p className="mt-2 text-xs font-medium text-gray-500">
                업데이트 {formatDateTime(data.summary.updatedAt)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-gray-200 bg-gray-50 p-1">
              {(["US", "JP"] as DividendMarket[]).map((marketKey) => {
                const selected = market === marketKey;
                return (
                  <button
                    className={`inline-flex h-9 items-center gap-2 rounded px-3 text-sm font-bold transition ${
                      selected
                        ? "bg-gray-950 text-white shadow-sm"
                        : "text-gray-600 hover:bg-white hover:text-gray-950"
                    }`}
                    key={marketKey}
                    onClick={() => setMarket(marketKey)}
                    type="button"
                  >
                    <span className="text-base leading-none" aria-hidden="true">
                      {MARKET_FLAGS[marketKey]}
                    </span>
                    {MARKET_LABELS[marketKey]}
                  </button>
                );
              })}
            </div>

            <button
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-sm font-bold text-gray-700 transition hover:border-blue-400 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={refreshing}
              onClick={() => void loadData(true)}
              type="button"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              갱신
            </button>
          </div>
        </div>

      </div>

      {error ? (
        <section className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
            <div>
              <h3 className="font-bold">배당 데이터를 표시할 수 없습니다</h3>
              <p className="mt-1 text-sm leading-6">{error}</p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <label className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              className="h-11 w-full rounded-md border border-gray-300 bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="티커, 기업명, 업종 검색"
              type="search"
              value={search}
            />
          </label>

          <FilterSelect
            icon={<Filter className="h-4 w-4" aria-hidden="true" />}
            label="Tier"
            onChange={setTierFilter}
            options={tierOptions}
            value={tierFilter}
          />
          <FilterSelect
            label="섹터"
            onChange={setSectorFilter}
            options={sectorOptions}
            value={sectorFilter}
          />
          <FilterSelect
            label="상태"
            onChange={setStatusFilter}
            options={statusOptions}
            value={statusFilter}
          />
          <select
            className="h-11 rounded-md border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            onChange={(event) => setYieldFilter(event.target.value)}
            value={yieldFilter}
          >
            <option value="all">수익률 전체</option>
            <option value="2">최근 2% 이상</option>
            <option value="3">최근 3% 이상</option>
            <option value="4">최근 4% 이상</option>
            <option value="5">최근 5% 이상</option>
          </select>
        </div>

      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-3 shadow-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            className="inline-flex h-9 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:border-blue-400 hover:text-blue-700"
            onClick={() => setManualOpen((current) => !current)}
            type="button"
          >
            <PencilLine className="h-4 w-4" aria-hidden="true" />
            수동 입력
          </button>
          {selectedManualItem?.manualOverride ? (
            <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
              {selectedManualItem.ticker} 수동 입력 적용 중
            </span>
          ) : null}
        </div>

        {manualOpen ? (
          <div className="mt-3 grid gap-2 md:grid-cols-4 xl:grid-cols-[96px_150px_110px_78px_76px_92px_108px_78px_100px_100px_auto] xl:items-end">
            <label className="grid gap-1 text-xs font-medium text-gray-600">
              티커
              <input
                className="h-9 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                list={`manual-ticker-options-${market}`}
                onChange={(event) => handleManualTickerChange(event.target.value)}
                placeholder={market === "JP" ? "4452" : "AAPL"}
                type="text"
                value={manualTicker}
              />
              <datalist id={`manual-ticker-options-${market}`}>
                {manualTickerOptions.map((item) => (
                  <option key={item.ticker} label={item.companyName} value={item.ticker} />
                ))}
              </datalist>
            </label>
            <ManualTextInput
              label="기업명"
              onChange={setManualCompanyName}
              value={manualCompanyName}
            />
            <ManualTextInput
              label="섹터"
              onChange={setManualSector}
              value={manualSector}
            />
            <ManualTextInput
              label="Tier"
              onChange={setManualTier}
              value={manualTier}
            />
            <ManualInput
              label="증배연수"
              onChange={setManualGrowthYears}
              value={manualGrowthYears}
            />
            <ManualInput
              label="현재가"
              onChange={setManualPrice}
              value={manualPrice}
            />
            <label className="grid gap-1 text-xs font-medium text-gray-600">
              기준일
              <input
                className="h-9 rounded-md border border-gray-300 px-2 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                onChange={(event) => setManualPriceDate(event.target.value)}
                type="date"
                value={manualPriceDate}
              />
            </label>
            <label className="grid gap-1 text-xs font-medium text-gray-600">
              통화
              <select
                className="h-9 rounded-md border border-gray-300 bg-white px-2 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                onChange={(event) => setManualCurrency(event.target.value)}
                value={manualCurrency}
              >
                <option value="USD">USD</option>
                <option value="JPY">JPY</option>
                <option value="CAD">CAD</option>
              </select>
            </label>
            <ManualInput
              label="연배당"
              onChange={setManualAnnualDividend}
              value={manualAnnualDividend}
            />
            <ManualInput
              label="예상 연배당"
              onChange={setManualForwardDividend}
              value={manualForwardDividend}
            />
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex h-9 items-center gap-2 rounded-md bg-gray-950 px-3 text-xs font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={manualSaving || !manualTicker}
                onClick={() => void handleManualSave()}
                type="button"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                저장
              </button>
              <button
                className="inline-flex h-9 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 transition hover:border-rose-300 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={manualSaving || !selectedManualItem?.manualOverride}
                onClick={() => void handleManualDelete()}
                type="button"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                삭제
              </button>
            </div>
            {manualMessage ? (
              <p className="md:col-span-4 xl:col-span-11 text-xs font-medium text-gray-600">
                {manualMessage}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-panel">
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-3 py-2">
          <p className="text-xs font-medium text-gray-700">
            표시 종목 {visibleItems.length.toLocaleString("ko-KR")}개
          </p>
          <div className="flex items-center gap-2">
            <label className="inline-flex h-8 items-center gap-2 rounded-md border border-gray-300 bg-white px-2 text-xs font-medium text-gray-700 md:hidden">
              정렬
              <select
                className="bg-transparent outline-none"
                onChange={(event) =>
                  handleMobileSortChange(
                    event.target.value as `${SortKey}:${SortDirection}`,
                  )
                }
                value={mobileSortValue}
              >
                {MOBILE_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {loading ? (
              <p className="text-xs font-medium text-blue-700">불러오는 중...</p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-2 bg-gray-50 p-2 md:hidden">
          {visibleItems.map((item) => {
            const rowKey = mobileRowKey(item);
            return (
              <DividendMobileCard
                expanded={expandedMobileRows.has(rowKey)}
                item={item}
                key={rowKey}
                onToggle={() => toggleMobileRow(rowKey)}
              />
            );
          })}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="min-w-[900px] divide-y divide-gray-200 text-left text-xs">
            <thead className="bg-gray-50 text-xs font-medium uppercase tracking-normal text-gray-500">
              <tr>
                <th className="px-2 py-2">Tier</th>
                <SortableHeader
                  active={sortKey === "ticker"}
                  direction={sortDirection}
                  label="티커"
                  onClick={() => onSort("ticker")}
                />
                <th className="px-2 py-2 text-right">현재가</th>
                <SortableHeader
                  active={sortKey === "recentYield"}
                  align="right"
                  direction={sortDirection}
                  label="배당수익률"
                  onClick={() => onSort("recentYield")}
                />
                <SortableHeader
                  active={sortKey === "forwardYield"}
                  align="right"
                  direction={sortDirection}
                  label="예상 배당률"
                  onClick={() => onSort("forwardYield")}
                />
                <th className="px-2 py-2 text-right">연배당</th>
                <th className="px-3 py-2">기업명</th>
                <SortableHeader
                  active={sortKey === "growth"}
                  direction={sortDirection}
                  label="연속 증배"
                  onClick={() => onSort("growth")}
                />
                <th className="px-2 py-2">섹터</th>
                <th className="px-2 py-2">상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {visibleItems.map((item) => (
                <DividendRow item={item} key={mobileRowKey(item)} />
              ))}
            </tbody>
          </table>
        </div>

        {!loading && visibleItems.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm font-semibold text-gray-500">
            조건에 맞는 배당 지속기업이 없습니다.
          </div>
        ) : null}
      </section>
    </section>
  );
}

function FilterSelect({
  icon,
  label,
  onChange,
  options,
  value,
}: {
  icon?: ReactNode;
  label: string;
  onChange: (value: string) => void;
  options: string[];
  value: string;
}) {
  return (
    <label className="inline-flex h-11 min-w-36 items-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
      {icon}
      <select
        className="min-w-0 flex-1 bg-transparent outline-none"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="all">{label} 전체</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function ManualInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="grid gap-1 text-xs font-medium text-gray-600">
      {label}
      <input
        className="h-9 rounded-md border border-gray-300 px-2 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        inputMode="decimal"
        onChange={(event) => onChange(event.target.value)}
        placeholder="비우면 미입력"
        type="text"
        value={value}
      />
    </label>
  );
}

function ManualTextInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="grid gap-1 text-xs font-medium text-gray-600">
      {label}
      <input
        className="h-9 rounded-md border border-gray-300 px-2 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        onChange={(event) => onChange(event.target.value)}
        type="text"
        value={value}
      />
    </label>
  );
}

function SortableHeader({
  active,
  align = "left",
  direction,
  label,
  onClick,
}: {
  active: boolean;
  align?: "left" | "right";
  direction: SortDirection;
  label: string;
  onClick: () => void;
}) {
  return (
    <th className={`px-2 py-2 ${align === "right" ? "text-right" : ""}`}>
      <button
        className={`inline-flex items-center gap-1 font-medium transition hover:text-gray-950 ${
          align === "right" ? "justify-end" : ""
        } ${active ? "text-gray-950" : "text-gray-500"}`}
        onClick={onClick}
        type="button"
      >
        {label}
        <ArrowUpDown
          className={`h-3.5 w-3.5 ${active && direction === "asc" ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
    </th>
  );
}

function DividendMobileCard({
  expanded,
  item,
  onToggle,
}: {
  expanded: boolean;
  item: DividendContinuityItem;
  onToggle: () => void;
}) {
  const tierStyle = TIER_STYLES[item.tier] ?? "border-gray-200 bg-gray-50 text-gray-700";
  const statusStyle =
    STATUS_STYLES[item.dataStatus] ?? "border-gray-200 bg-gray-50 text-gray-700";

  return (
    <article className="overflow-hidden rounded-md border border-gray-200 bg-white">
      <button
        aria-expanded={expanded}
        className="block w-full p-3 text-left"
        onClick={onToggle}
        type="button"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${tierStyle}`}>
                {item.tier}
              </span>
              <span className="shrink-0 text-sm font-medium text-gray-950">
                {item.ticker}
              </span>
              {item.manualOverride ? (
                <span className="shrink-0 rounded-full bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                  수동
                </span>
              ) : null}
            </div>
            <p className="mt-1 truncate text-sm font-medium text-gray-950">
              {item.companyName}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-[11px] font-medium text-gray-500">배당수익률</p>
            <p className="text-lg font-medium leading-6 text-blue-700">
              {formatPercent(item.recentYieldPct)}
            </p>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <MobileMetric label="현재가" value={formatCurrency(item.price, item.currency)} />
          <MobileMetric label="예상" value={formatPercent(item.forwardYieldPct)} />
          <MobileMetric label="증배" value={item.dividendGrowthText} />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs text-gray-600">{item.sector}</p>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusStyle}`}>
              {item.dataStatus}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-gray-400 transition ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </div>
        </div>
      </button>

      {expanded ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-gray-100 px-3 py-3 text-xs">
          <MobileDetail label="연배당" value={formatOptionalNumber(item.annualDividendTtm)} />
          <MobileDetail
            label="예상 연배당"
            value={formatOptionalNumber(item.forwardAnnualDividend)}
          />
          <MobileDetail label="가격 기준일" value={item.priceDate ?? "-"} />
          <MobileDetail label="원천 티커" value={item.sourceTicker} />
          <MobileDetail label="섹터" value={item.sector} wide />
          <MobileDetail label="상태" value={item.dataStatus} />
          <MobileDetail
            label="업데이트"
            value={item.manualUpdatedAt ? formatDateTime(item.manualUpdatedAt) : "-"}
          />
        </div>
      ) : null}
    </article>
  );
}

function MobileMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-gray-100 bg-gray-50 px-2 py-1.5">
      <p className="text-[11px] font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 truncate text-xs font-medium text-gray-950">{value}</p>
    </div>
  );
}

function MobileDetail({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <p className="font-medium text-gray-500">{label}</p>
      <p className="mt-0.5 break-words font-medium text-gray-900">{value}</p>
    </div>
  );
}

function DividendRow({ item }: { item: DividendContinuityItem }) {
  const tierStyle = TIER_STYLES[item.tier] ?? "border-gray-200 bg-gray-50 text-gray-700";
  const statusStyle =
    STATUS_STYLES[item.dataStatus] ?? "border-gray-200 bg-gray-50 text-gray-700";
  const dividendText = formatOptionalNumber(item.annualDividendTtm);

  return (
    <tr className="transition hover:bg-gray-50">
      <td className="whitespace-nowrap px-2 py-2">
        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${tierStyle}`}>
          {item.tier}
        </span>
      </td>
      <td className="whitespace-nowrap px-2 py-2">
        <p className="font-medium text-gray-950">{item.ticker}</p>
      </td>
      <td className="whitespace-nowrap px-2 py-2 text-right">
        <p className="font-medium text-gray-950">
          {formatCurrency(item.price, item.currency)}
        </p>
      </td>
      <td className="whitespace-nowrap bg-blue-50/70 px-2 py-2 text-right">
        <p className="font-medium text-blue-700">
          {formatPercent(item.recentYieldPct)}
        </p>
      </td>
      <td className="whitespace-nowrap bg-sky-50/60 px-2 py-2 text-right">
        <p className="font-medium text-sky-700">
          {formatPercent(item.forwardYieldPct)}
        </p>
      </td>
      <td className="whitespace-nowrap px-2 py-2 text-right font-medium text-gray-700">
        {dividendText}
      </td>
      <td className="min-w-52 max-w-72 px-3 py-2">
        <p className="truncate font-medium text-gray-950">{item.companyName}</p>
      </td>
      <td className="whitespace-nowrap px-2 py-2 font-medium text-gray-950">
        {item.dividendGrowthText}
      </td>
      <td className="max-w-40 truncate px-2 py-2 text-gray-700">{item.sector}</td>
      <td className="whitespace-nowrap px-2 py-2">
        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusStyle}`}>
          {item.dataStatus}
        </span>
      </td>
    </tr>
  );
}

function uniqueValues(values: string[]) {
  return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, "ko-KR"));
}

function mobileRowKey(item: DividendContinuityItem) {
  return `${item.market}-${item.rank}-${item.ticker}-${item.sourceTicker}`;
}

function uniqueItemsByTicker(items: DividendContinuityItem[]) {
  const byTicker = new Map<string, DividendContinuityItem>();
  for (const item of items) {
    if (!byTicker.has(item.ticker)) {
      byTicker.set(item.ticker, item);
    }
  }
  return Array.from(byTicker.values());
}

function compareItems(
  a: DividendContinuityItem,
  b: DividendContinuityItem,
  market: DividendMarket,
  sortKey: SortKey,
  direction: SortDirection,
) {
  const directionFactor = direction === "asc" ? 1 : -1;
  if (sortKey === "default") {
    return compareDefault(a, b, market);
  }
  if (sortKey === "ticker") {
    return a.ticker.localeCompare(b.ticker) * directionFactor;
  }
  if (sortKey === "rank") {
    return compareNumbers(a.rank, b.rank, directionFactor);
  }
  if (sortKey === "growth") {
    return compareNullableNumbers(
      a.dividendGrowthYears,
      b.dividendGrowthYears,
      directionFactor,
    );
  }
  if (sortKey === "recentYield") {
    return compareNullableNumbers(a.recentYieldPct, b.recentYieldPct, directionFactor);
  }
  return compareNullableNumbers(a.forwardYieldPct, b.forwardYieldPct, directionFactor);
}

function compareDefault(
  a: DividendContinuityItem,
  b: DividendContinuityItem,
  market: DividendMarket,
) {
  const tierDifference =
    (TIER_ORDER[market][a.tier] ?? 999) - (TIER_ORDER[market][b.tier] ?? 999);
  if (tierDifference !== 0) {
    return tierDifference;
  }
  const growthDifference = compareNullableNumbers(
    a.dividendGrowthYears,
    b.dividendGrowthYears,
    -1,
  );
  if (growthDifference !== 0) {
    return growthDifference;
  }
  const yieldDifference = compareNullableNumbers(a.recentYieldPct, b.recentYieldPct, -1);
  if (yieldDifference !== 0) {
    return yieldDifference;
  }
  return a.rank - b.rank;
}

function compareNullableNumbers(
  a: number | null,
  b: number | null,
  directionFactor: number,
) {
  if (a === null && b === null) {
    return 0;
  }
  if (a === null) {
    return 1;
  }
  if (b === null) {
    return -1;
  }
  return compareNumbers(a, b, directionFactor);
}

function compareNumbers(a: number, b: number, directionFactor: number) {
  return (a - b) * directionFactor;
}

function formatInputNumber(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value);
}

function parseManualNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseManualInteger(value: string) {
  const parsed = parseManualNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
}

function cleanManualText(value: string) {
  const trimmed = value.trim();
  return trimmed || null;
}

function normalizeTickerInput(value: string, market: DividendMarket) {
  const normalized = value.trim().toUpperCase();
  if (market === "JP" && normalized.endsWith(".T")) {
    return normalized.slice(0, -2);
  }
  return normalized;
}
