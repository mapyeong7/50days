import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Customized,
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
import { chartRanges, getRangeData, type RangeKey } from "../utils/chartRanges";
import { useChartViewport } from "../hooks/useChartViewport";

type Props = {
  data: KospiData[];
};

const numberFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const deviationLineColors = {
  cool: "#3b82f6",
  normal: "#22c55e",
  warning: "#f59e0b",
  hot: "#ef4444",
};

function formatTick(date: string) {
  return date.slice(5).replace("-", ".");
}

function getDeviationLineColor(value: number) {
  if (value <= 105) {
    return deviationLineColors.cool;
  }
  if (value < 120) {
    return deviationLineColors.normal;
  }
  if (value < 130) {
    return deviationLineColors.warning;
  }
  return deviationLineColors.hot;
}

function getReferenceLineColor(value: number) {
  if (value === 105) {
    return deviationLineColors.cool;
  }
  return deviationLineColors.hot;
}

function getFirstAxisScale(axisMap: unknown) {
  const axes = Object.values((axisMap ?? {}) as Record<string, { scale?: unknown }>);
  const scale = axes[0]?.scale;
  return typeof scale === "function" ? scale : null;
}

function getOffset(chartProps: Record<string, unknown>) {
  const offset = chartProps.offset as
    | { left: number; top: number; width: number; height: number }
    | undefined;

  return offset ?? { left: 0, top: 0, width: 0, height: 0 };
}

function getXPosition(
  item: KospiData,
  index: number,
  total: number,
  scale: ((value: string) => number) | null,
  offset: { left: number; width: number },
) {
  const scaled = scale?.(item.date);
  if (typeof scaled === "number" && Number.isFinite(scaled)) {
    return scaled;
  }

  if (total <= 1) {
    return offset.left + offset.width / 2;
  }

  return offset.left + (index / (total - 1)) * offset.width;
}

function getYPosition(
  value: number,
  scale: ((value: number) => number) | null,
  offset: { top: number; height: number },
  domainMin: number,
  domainMax: number,
) {
  const scaled = scale?.(value);
  if (typeof scaled === "number" && Number.isFinite(scaled)) {
    return scaled;
  }

  const ratio = (domainMax - value) / (domainMax - domainMin);
  return offset.top + ratio * offset.height;
}

type SegmentedDeviationLineProps = {
  data: KospiData[];
  domainMin: number;
  domainMax: number;
  xAxisMap?: unknown;
  yAxisMap?: unknown;
  offset?: unknown;
};

function SegmentedDeviationLine({
  data,
  domainMin,
  domainMax,
  ...chartProps
}: SegmentedDeviationLineProps) {
  if (data.length < 2) {
    return null;
  }

  const offset = getOffset(chartProps);
  const xScale = getFirstAxisScale(chartProps.xAxisMap) as
    | ((value: string) => number)
    | null;
  const yScale = getFirstAxisScale(chartProps.yAxisMap) as
    | ((value: number) => number)
    | null;
  const thresholds = [105, 120, 130];
  const segments: Array<{
    color: string;
    x1: number;
    x2: number;
    y1: number;
    y2: number;
  }> = [];

  for (let index = 1; index < data.length; index += 1) {
    const previous = data[index - 1];
    const current = data[index];
    const previousValue = previous.deviation50;
    const currentValue = current.deviation50;
    const x1 = getXPosition(previous, index - 1, data.length, xScale, offset);
    const x2 = getXPosition(current, index, data.length, xScale, offset);
    const y1 = getYPosition(previousValue, yScale, offset, domainMin, domainMax);
    const y2 = getYPosition(currentValue, yScale, offset, domainMin, domainMax);
    const splitPoints = [0, 1];

    if (previousValue !== currentValue) {
      const min = Math.min(previousValue, currentValue);
      const max = Math.max(previousValue, currentValue);
      thresholds.forEach((threshold) => {
        if (threshold > min && threshold < max) {
          splitPoints.push((threshold - previousValue) / (currentValue - previousValue));
        }
      });
    }

    splitPoints
      .sort((a, b) => a - b)
      .forEach((start, splitIndex, points) => {
        const end = points[splitIndex + 1];
        if (end === undefined || end <= start) {
          return;
        }

        const midpoint = (start + end) / 2;
        const midpointValue = previousValue + (currentValue - previousValue) * midpoint;

        segments.push({
          color: getDeviationLineColor(midpointValue),
          x1: x1 + (x2 - x1) * start,
          x2: x1 + (x2 - x1) * end,
          y1: y1 + (y2 - y1) * start,
          y2: y1 + (y2 - y1) * end,
        });
      });
  }

  return (
    <g>
      {segments.map((segment, index) => (
        <line
          key={`${index}-${segment.x1}-${segment.y1}`}
          x1={segment.x1}
          x2={segment.x2}
          y1={segment.y1}
          y2={segment.y2}
          stroke={segment.color}
          strokeLinecap="round"
          strokeWidth={3}
        />
      ))}
    </g>
  );
}

export default function DeviationChart({ data }: Props) {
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
  const values = chartData.map((item) => item.deviation50);
  const minValue = Math.min(...values, 90);
  const maxValue = Math.max(...values, 130);
  const domainMin = Math.floor(minValue - 2);
  const domainMax = Math.ceil(maxValue + 2);

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-950">50일 이격도 추이</h2>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-gray-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              130 과열
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
              105 과열해소
            </span>
          </div>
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

      <div
        className="h-80 w-full touch-none cursor-grab active:cursor-grabbing"
        {...interactionHandlers}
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
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                color: "#111827",
              }}
              formatter={(value: number) => [
                `${numberFormatter.format(Number(value))}%`,
                "50일 이격도",
              ]}
              labelFormatter={(label) => `기준일 ${label}`}
            />
            {[105, 130].map((value) => (
              <ReferenceLine
                key={value}
                y={value}
                stroke={getReferenceLineColor(value)}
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
            <Customized
              component={(props: Record<string, unknown>) => (
                <SegmentedDeviationLine
                  {...props}
                  data={chartData}
                  domainMin={domainMin}
                  domainMax={domainMax}
                />
              )}
            />
            <Line
              dataKey="deviation50"
              name="50일 이격도"
              stroke="transparent"
              strokeWidth={8}
              dot={false}
              activeDot={{
                fill: "#ffffff",
                r: 4,
                stroke: "#111827",
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
