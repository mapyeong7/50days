import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { KospiData } from "../types/kospi";
import { chartRanges, getRangeData, type RangeKey } from "../utils/chartRanges";
import { useChartViewport } from "../hooks/useChartViewport";

type Props = {
  data: KospiData[];
};

const numberFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatTick(date: string) {
  return date.slice(5).replace("-", ".");
}

export default function KospiPriceChart({ data }: Props) {
  const [rangeKey, setRangeKey] = useState<RangeKey>("1Y");
  const selectedRange =
    chartRanges.find((range) => range.key === rangeKey) ?? chartRanges[2];
  const rangeData = useMemo(
    () => getRangeData(data, selectedRange.days),
    [data, selectedRange.days],
  );
  const { interactionHandlers, resetWindow, windowRange } = useChartViewport(
    rangeData.length,
    rangeKey,
  );
  const chartData = rangeData.slice(windowRange.start, windowRange.end + 1);
  const values = chartData.flatMap((item) => [item.close, item.ma50]);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const hasValues = Number.isFinite(minValue) && Number.isFinite(maxValue);
  const domainPadding = hasValues ? Math.max(20, (maxValue - minValue) * 0.12) : 0;
  const domainMin = Number.isFinite(minValue)
    ? Math.floor(minValue - domainPadding)
    : "auto";
  const domainMax = Number.isFinite(maxValue)
    ? Math.ceil(maxValue + domainPadding)
    : "auto";

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-950">KOSPI와 50일선</h2>
          <p className="text-sm text-gray-500">{selectedRange.label} 종가 기준</p>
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
                  onClick={() => setRangeKey(range.key)}
                  type="button"
                >
                  {range.label}
                </button>
              );
            })}
          </div>

          <button
            className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 transition hover:border-blue-400 hover:text-blue-700"
            onClick={resetWindow}
            type="button"
          >
            초기화
          </button>
        </div>
      </div>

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
              domain={[domainMin, domainMax]}
              width={64}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickFormatter={(value) => numberFormatter.format(Number(value))}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                color: "#111827",
              }}
              formatter={(value: number, name) => [
                numberFormatter.format(Number(value)),
                name,
              ]}
              labelFormatter={(label) => `기준일 ${label}`}
            />
            <Legend verticalAlign="top" height={32} />
            <Line
              type="monotone"
              dataKey="close"
              name="KOSPI 종가"
              stroke="#16a34a"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="ma50"
              name="50일 이동평균"
              stroke="#2563eb"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
