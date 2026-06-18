import { useEffect, useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Label,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { KospiData } from "../types/kospi";

type Props = {
  data: KospiData[];
};

type RangeKey = "1W" | "1M" | "1Y" | "5Y" | "10Y";

const ranges: Array<{ key: RangeKey; label: string; days: number }> = [
  { key: "1W", label: "1주", days: 7 },
  { key: "1M", label: "1달", days: 31 },
  { key: "1Y", label: "1년", days: 365 },
  { key: "5Y", label: "5년", days: 365 * 5 },
  { key: "10Y", label: "10년", days: 365 * 10 },
];

const numberFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatTick(date: string) {
  return date.slice(5).replace("-", ".");
}

function getRangeData(data: KospiData[], days: number) {
  if (data.length === 0) {
    return [];
  }

  const latestTime = new Date(data[data.length - 1].date).getTime();
  const startTime = latestTime - days * 24 * 60 * 60 * 1000;

  return data.filter((item) => new Date(item.date).getTime() >= startTime);
}

function clampWindow(start: number, end: number, maxIndex: number) {
  const minWindow = Math.min(5, maxIndex + 1);
  let nextStart = Math.max(0, Math.min(start, maxIndex));
  let nextEnd = Math.max(0, Math.min(end, maxIndex));

  if (nextEnd < nextStart) {
    [nextStart, nextEnd] = [nextEnd, nextStart];
  }

  if (nextEnd - nextStart + 1 < minWindow) {
    const center = Math.round((nextStart + nextEnd) / 2);
    nextStart = center - Math.floor(minWindow / 2);
    nextEnd = nextStart + minWindow - 1;
  }

  if (nextStart < 0) {
    nextEnd -= nextStart;
    nextStart = 0;
  }

  if (nextEnd > maxIndex) {
    const overflow = nextEnd - maxIndex;
    nextStart = Math.max(0, nextStart - overflow);
    nextEnd = maxIndex;
  }

  return { start: nextStart, end: nextEnd };
}

export default function DeviationChart({ data }: Props) {
  const [rangeKey, setRangeKey] = useState<RangeKey>("1Y");
  const [windowRange, setWindowRange] = useState({ start: 0, end: 0 });
  const pointerMapRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{
    distance: number;
    start: number;
    end: number;
  } | null>(null);

  const selectedRange = ranges.find((range) => range.key === rangeKey) ?? ranges[2];
  const rangeData = useMemo(
    () => getRangeData(data, selectedRange.days),
    [data, selectedRange.days],
  );
  const maxIndex = Math.max(0, rangeData.length - 1);

  useEffect(() => {
    setWindowRange({ start: 0, end: Math.max(0, rangeData.length - 1) });
  }, [rangeKey, rangeData.length]);

  const chartData = rangeData.slice(windowRange.start, windowRange.end + 1);
  const values = chartData.map((item) => item.deviation50);
  const minValue = Math.min(...values, 90);
  const maxValue = Math.max(...values, 130);
  const domainMin = Math.floor(minValue - 2);
  const domainMax = Math.ceil(maxValue + 2);

  const applyZoom = (scale: number) => {
    if (rangeData.length <= 1) {
      return;
    }

    setWindowRange((current) => {
      const currentSize = current.end - current.start + 1;
      const nextSize = Math.max(5, Math.min(rangeData.length, Math.round(currentSize * scale)));
      const center = (current.start + current.end) / 2;
      const nextStart = Math.round(center - nextSize / 2);
      const nextEnd = nextStart + nextSize - 1;

      return clampWindow(nextStart, nextEnd, maxIndex);
    });
  };

  const resetWindow = () => {
    setWindowRange({ start: 0, end: maxIndex });
  };

  const getPointerDistance = () => {
    const points = Array.from(pointerMapRef.current.values());
    if (points.length < 2) {
      return null;
    }

    const [first, second] = points;
    return Math.hypot(first.x - second.x, first.y - second.y);
  };

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-950">50일 이격도 추이</h2>
          <p className="text-sm text-gray-500">95 / 105 / 115 / 125 기준선</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-gray-200 bg-gray-50 p-1">
            {ranges.map((range) => {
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

      <div
        className="h-80 w-full touch-none"
        onDoubleClick={resetWindow}
        onPointerCancel={(event) => {
          pointerMapRef.current.delete(event.pointerId);
          pinchRef.current = null;
        }}
        onPointerDown={(event) => {
          pointerMapRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          event.currentTarget.setPointerCapture(event.pointerId);

          if (pointerMapRef.current.size === 2) {
            const distance = getPointerDistance();
            if (distance) {
              pinchRef.current = {
                distance,
                start: windowRange.start,
                end: windowRange.end,
              };
            }
          }
        }}
        onPointerMove={(event) => {
          if (!pointerMapRef.current.has(event.pointerId)) {
            return;
          }

          pointerMapRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

          const pinch = pinchRef.current;
          const distance = getPointerDistance();
          if (!pinch || !distance || distance <= 0) {
            return;
          }

          const initialSize = pinch.end - pinch.start + 1;
          const scale = pinch.distance / distance;
          const nextSize = Math.max(5, Math.min(rangeData.length, Math.round(initialSize * scale)));
          const center = (pinch.start + pinch.end) / 2;
          const nextStart = Math.round(center - nextSize / 2);
          const nextEnd = nextStart + nextSize - 1;
          setWindowRange(clampWindow(nextStart, nextEnd, maxIndex));
        }}
        onPointerUp={(event) => {
          pointerMapRef.current.delete(event.pointerId);
          pinchRef.current = null;
        }}
        onWheel={(event) => {
          event.preventDefault();
          applyZoom(event.deltaY > 0 ? 1.18 : 0.82);
        }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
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
              width={52}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickFormatter={(value) => `${Number(value).toFixed(0)}%`}
              tickLine={false}
            />
            <Tooltip
              formatter={(value: number) => [
                `${numberFormatter.format(Number(value))}%`,
                "50일 이격도",
              ]}
              labelFormatter={(label) => `기준일 ${label}`}
            />
            {[95, 105, 115, 125].map((value) => (
              <ReferenceLine
                key={value}
                y={value}
                stroke={value >= 115 ? "#f59e0b" : "#94a3b8"}
                strokeDasharray="4 4"
              >
                <Label
                  value={`${value}`}
                  position="insideRight"
                  fill="#64748b"
                  fontSize={12}
                />
              </ReferenceLine>
            ))}
            <Line
              type="monotone"
              dataKey="deviation50"
              name="50일 이격도"
              stroke="#2563eb"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
