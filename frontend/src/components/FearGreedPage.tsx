import {
  Activity,
  AlertTriangle,
  Gauge,
  RefreshCw,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { fetchFearGreed } from "../api/fearGreedApi";
import { useChartViewport } from "../hooks/useChartViewport";
import type { FearGreedPoint, FearGreedResponse } from "../types/fearGreed";
import {
  formatDateTime,
  formatOptionalNumber,
  formatSigned,
} from "../utils/formatters";

type Props = {
  refreshNonce: number;
};

type RangeKey = "3M" | "6M" | "1Y" | "ALL";

const chartRanges: Array<{ key: RangeKey; label: string; days: number | null }> = [
  { key: "3M", label: "3달", days: 92 },
  { key: "6M", label: "6달", days: 183 },
  { key: "1Y", label: "1년", days: 365 },
  { key: "ALL", label: "전체", days: null },
];

const scoreTicks = [25, 50, 75];

function formatTick(date: string) {
  return date.slice(5).replace("-", ".");
}

function getRangeData(data: FearGreedPoint[], days: number | null) {
  if (days === null || data.length === 0) {
    return data;
  }

  const latestTime = new Date(data[data.length - 1].date).getTime();
  const startTime = latestTime - days * 24 * 60 * 60 * 1000;

  return data.filter((item) => new Date(item.date).getTime() >= startTime);
}

function getSentimentStyle(label: string) {
  if (label === "극단적 공포") {
    return "border-blue-200 bg-blue-50 text-blue-800";
  }
  if (label === "공포") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }
  if (label === "탐욕") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (label === "극단적 탐욕") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  return "border-gray-200 bg-gray-50 text-gray-700";
}

function getScoreBarClass(score: number) {
  if (score < 25) {
    return "bg-blue-600";
  }
  if (score < 45) {
    return "bg-sky-500";
  }
  if (score <= 55) {
    return "bg-gray-500";
  }
  if (score <= 75) {
    return "bg-amber-500";
  }
  return "bg-rose-500";
}

function clampScore(score: number) {
  return Math.max(0, Math.min(100, score));
}

export default function FearGreedPage({ refreshNonce }: Props) {
  const [data, setData] = useState<FearGreedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (force = false) => {
    if (force) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const result = await fetchFearGreed(force);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (refreshNonce > 0) {
      void loadData(true);
    }
  }, [loadData, refreshNonce]);

  if (loading && !data) {
    return (
      <section className="rounded-lg border border-gray-200 bg-white p-5 text-gray-700 shadow-panel">
        공포탐욕 데이터를 불러오는 중입니다...
      </section>
    );
  }

  if (error && !data) {
    return (
      <section className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-900">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-none" aria-hidden="true" />
          <div>
            <h2 className="font-bold">공포탐욕 데이터를 표시할 수 없습니다</h2>
            <p className="mt-1 text-sm leading-6">{error}</p>
          </div>
        </div>
      </section>
    );
  }

  if (!data) {
    return null;
  }

  const { latest } = data;

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-700">
              <Gauge className="h-4 w-4" aria-hidden="true" />
              Fear & Greed Oscillator
            </div>
            <h2 className="mt-2 text-xl font-bold text-gray-950">미국 시장 심리</h2>
            <p className="mt-1 text-sm leading-6 text-gray-500">
              기준일 {latest.date} · 업데이트 {formatDateTime(data.updatedAt)}
            </p>
          </div>

          <button
            aria-label="공포탐욕 데이터 새로고침"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 transition hover:border-blue-400 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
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
        </div>

        {data.errors.length > 0 ? (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {data.errors[0]}
          </div>
        ) : null}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ScoreCard
          label="S&P500"
          oscillator={latest.spxOscillator}
          price={latest.spxPrice}
          score={latest.spxScore}
          sentiment={latest.spxLabel}
        />
        <ScoreCard
          label="NASDAQ"
          oscillator={latest.ndxOscillator}
          price={latest.ndxPrice}
          score={latest.ndxScore}
          sentiment={latest.ndxLabel}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricCard
          Icon={Activity}
          label="VIX"
          tone="text-rose-600"
          value={formatOptionalNumber(latest.vix, 2)}
        />
        <MetricCard
          Icon={TrendingUp}
          label="Risk Appetite"
          tone="text-emerald-600"
          value={formatOptionalNumber(latest.riskAppetite, 4)}
        />
        <MetricCard
          Icon={Gauge}
          label="10Y - 5Y"
          tone="text-violet-600"
          value={formatOptionalNumber(latest.bondSpread, 4)}
        />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <FearGreedScoreChart data={data.series} />
        <FearGreedOscillatorChart data={data.series} />
      </section>

      <RecentFearGreedRecords data={data.series} />
    </div>
  );
}

type ScoreCardProps = {
  label: string;
  oscillator: number;
  price: number;
  score: number;
  sentiment: string;
};

function ScoreCard({ label, oscillator, price, score, sentiment }: ScoreCardProps) {
  return (
    <article className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-gray-500">{label}</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-gray-950">
              {formatOptionalNumber(score, 1)}
            </span>
            <span className="text-sm font-semibold text-gray-500">/ 100</span>
          </div>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-xs font-bold ${getSentimentStyle(
            sentiment,
          )}`}
        >
          {sentiment}
        </span>
      </div>

      <div className="mt-4 h-2 rounded-full bg-gray-100">
        <div
          className={`h-2 rounded-full ${getScoreBarClass(score)}`}
          style={{ width: `${clampScore(score)}%` }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-md bg-gray-50 p-3">
          <p className="text-xs font-semibold text-gray-400">지수</p>
          <p className="mt-1 font-bold text-gray-900">{formatOptionalNumber(price, 2)}</p>
        </div>
        <div className="rounded-md bg-gray-50 p-3">
          <p className="text-xs font-semibold text-gray-400">오실레이터</p>
          <p
            className={`mt-1 font-bold ${
              oscillator > 0
                ? "text-red-600"
                : oscillator < 0
                  ? "text-blue-600"
                  : "text-gray-600"
            }`}
          >
            {formatSigned(oscillator, 2)}
          </p>
        </div>
      </div>
    </article>
  );
}

type MetricCardProps = {
  Icon: LucideIcon;
  label: string;
  tone: string;
  value: string;
};

function MetricCard({ Icon, label, tone, value }: MetricCardProps) {
  return (
    <article className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-md bg-gray-50 ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-gray-500">{label}</p>
          <p className="mt-1 text-xl font-bold text-gray-950">{value}</p>
        </div>
      </div>
    </article>
  );
}

function FearGreedScoreChart({ data }: { data: FearGreedPoint[] }) {
  const [rangeKey, setRangeKey] = useState<RangeKey>("6M");
  const selectedRange =
    chartRanges.find((range) => range.key === rangeKey) ?? chartRanges[1];
  const rangeData = useMemo(
    () => getRangeData(data, selectedRange.days),
    [data, selectedRange.days],
  );
  const { interactionHandlers, resetWindow, windowRange } = useChartViewport(
    rangeData.length,
    rangeKey,
  );
  const chartData = rangeData.slice(windowRange.start, windowRange.end + 1);

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <ChartHeader
        onRangeChange={setRangeKey}
        onReset={resetWindow}
        rangeKey={rangeKey}
        subtitle="0은 공포, 100은 탐욕 쪽에 가까운 값입니다."
        title="공포탐욕 점수"
      />

      <div className="h-80 w-full touch-none cursor-grab active:cursor-grabbing" {...interactionHandlers}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              minTickGap={28}
              tickFormatter={formatTick}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickLine={false}
              width={44}
            />
            {scoreTicks.map((tick) => (
              <ReferenceLine
                key={tick}
                y={tick}
                stroke="#d1d5db"
                strokeDasharray="4 4"
              />
            ))}
            <Tooltip
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                color: "#111827",
              }}
              formatter={(value: number | string, name) => [
                formatOptionalNumber(Number(value), 2),
                name,
              ]}
              labelFormatter={(label) => `기준일 ${label}`}
            />
            <Legend verticalAlign="top" height={32} />
            <Line
              activeDot={{ r: 4 }}
              dataKey="spxScore"
              dot={false}
              name="SPX 점수"
              stroke="#2563eb"
              strokeWidth={2}
              type="monotone"
            />
            <Line
              dataKey="ndxScore"
              dot={false}
              name="NDX 점수"
              stroke="#d97706"
              strokeWidth={2}
              type="monotone"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function FearGreedOscillatorChart({ data }: { data: FearGreedPoint[] }) {
  const [rangeKey, setRangeKey] = useState<RangeKey>("6M");
  const selectedRange =
    chartRanges.find((range) => range.key === rangeKey) ?? chartRanges[1];
  const rangeData = useMemo(
    () => getRangeData(data, selectedRange.days),
    [data, selectedRange.days],
  );
  const { interactionHandlers, resetWindow, windowRange } = useChartViewport(
    rangeData.length,
    rangeKey,
  );
  const chartData = rangeData.slice(windowRange.start, windowRange.end + 1);
  const values = chartData.flatMap((item) => [item.spxOscillator, item.ndxOscillator]);
  const minValue = Math.min(...values, 0);
  const maxValue = Math.max(...values, 0);
  const padding = Math.max(0.5, (maxValue - minValue) * 0.15);

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <ChartHeader
        onRangeChange={setRangeKey}
        onReset={resetWindow}
        rangeKey={rangeKey}
        subtitle="0선 위는 심리 개선, 아래는 둔화를 뜻합니다."
        title="오실레이터와 지수"
      />

      <div className="h-80 w-full touch-none cursor-grab active:cursor-grabbing" {...interactionHandlers}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 10, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              minTickGap={28}
              tickFormatter={formatTick}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickLine={false}
            />
            <YAxis
              domain={[Math.floor(minValue - padding), Math.ceil(maxValue + padding)]}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickLine={false}
              width={48}
              yAxisId="oscillator"
            />
            <YAxis
              orientation="right"
              tick={{ fill: "#9ca3af", fontSize: 12 }}
              tickFormatter={(value) => formatOptionalNumber(Number(value), 0)}
              tickLine={false}
              width={64}
              yAxisId="price"
            />
            <ReferenceLine
              y={0}
              yAxisId="oscillator"
              stroke="#9ca3af"
              strokeDasharray="4 4"
            />
            <Tooltip
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                color: "#111827",
              }}
              formatter={(value: number | string, name) => [
                formatOptionalNumber(Number(value), 2),
                name,
              ]}
              labelFormatter={(label) => `기준일 ${label}`}
            />
            <Legend verticalAlign="top" height={32} />
            <Line
              activeDot={{ r: 4 }}
              dataKey="spxOscillator"
              dot={false}
              name="SPX 오실레이터"
              stroke="#16a34a"
              strokeWidth={2}
              type="monotone"
              yAxisId="oscillator"
            />
            <Line
              dataKey="ndxOscillator"
              dot={false}
              name="NDX 오실레이터"
              stroke="#7c3aed"
              strokeWidth={2}
              type="monotone"
              yAxisId="oscillator"
            />
            <Line
              dataKey="spxPrice"
              dot={false}
              name="S&P500"
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              type="monotone"
              yAxisId="price"
            />
            <Line
              dataKey="ndxPrice"
              dot={false}
              name="NASDAQ"
              stroke="#cbd5e1"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              type="monotone"
              yAxisId="price"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

type ChartHeaderProps = {
  onRangeChange: (range: RangeKey) => void;
  onReset: () => void;
  rangeKey: RangeKey;
  subtitle: string;
  title: string;
};

function ChartHeader({
  onRangeChange,
  onReset,
  rangeKey,
  subtitle,
  title,
}: ChartHeaderProps) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h2 className="text-lg font-bold text-gray-950">{title}</h2>
        <p className="text-sm text-gray-500">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-gray-200 bg-gray-50 p-1">
          {chartRanges.map((range) => {
            const selected = range.key === rangeKey;
            return (
              <button
                className={`h-8 min-w-11 rounded px-3 text-sm font-semibold transition ${
                  selected
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-gray-600 hover:text-gray-950"
                }`}
                key={range.key}
                onClick={() => onRangeChange(range.key)}
                type="button"
              >
                {range.label}
              </button>
            );
          })}
        </div>

        <button
          aria-label="차트 범위 초기화"
          className="inline-flex h-9 items-center justify-center gap-1 rounded-md border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 transition hover:border-blue-400 hover:text-blue-700"
          onClick={onReset}
          type="button"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          초기화
        </button>
      </div>
    </div>
  );
}

function RecentFearGreedRecords({ data }: { data: FearGreedPoint[] }) {
  const recentRecords = data.slice(-12).reverse();

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-4">
        <h2 className="text-lg font-bold text-gray-950">최근 기록</h2>
        <p className="text-sm text-gray-500">최신 거래일 기준 공포탐욕 흐름</p>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead>
            <tr className="text-left text-xs font-bold uppercase text-gray-400">
              <th className="whitespace-nowrap px-3 py-2">날짜</th>
              <th className="whitespace-nowrap px-3 py-2 text-right">SPX 점수</th>
              <th className="whitespace-nowrap px-3 py-2 text-right">NDX 점수</th>
              <th className="whitespace-nowrap px-3 py-2 text-right">SPX Osc</th>
              <th className="whitespace-nowrap px-3 py-2 text-right">NDX Osc</th>
              <th className="whitespace-nowrap px-3 py-2 text-right">VIX</th>
              <th className="whitespace-nowrap px-3 py-2 text-right">10Y-5Y</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {recentRecords.map((item) => (
              <tr className="text-gray-700" key={item.date}>
                <td className="whitespace-nowrap px-3 py-2 font-semibold text-gray-950">
                  {item.date}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatOptionalNumber(item.spxScore, 1)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatOptionalNumber(item.ndxScore, 1)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatSigned(item.spxOscillator, 2)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatSigned(item.ndxOscillator, 2)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatOptionalNumber(item.vix, 2)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  {formatOptionalNumber(item.bondSpread, 4)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
