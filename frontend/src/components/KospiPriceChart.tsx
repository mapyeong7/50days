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
  const chartData = data.slice(-252);

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-950">KOSPI와 50일선</h2>
          <p className="text-sm text-gray-500">최근 1년 종가 기준</p>
        </div>
      </div>

      <div className="h-80 w-full">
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
              width={64}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickFormatter={(value) => numberFormatter.format(Number(value))}
              tickLine={false}
            />
            <Tooltip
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
              stroke="#0f766e"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="ma50"
              name="50일 이동평균"
              stroke="#7c3aed"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
