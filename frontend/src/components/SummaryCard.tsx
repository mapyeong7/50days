import { CalendarDays, Gauge, LineChart, Percent } from "lucide-react";

import type { KospiData } from "../types/kospi";
import StatusBadge from "./StatusBadge";

type Props = {
  latest: KospiData;
};

const numberFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

export default function SummaryCard({ latest }: Props) {
  const priceItems = [
    {
      label: "현재 KOSPI",
      value: formatNumber(latest.close),
      Icon: LineChart,
      accent: "text-indigo-700 bg-indigo-50",
    },
    {
      label: "50일 이동평균",
      value: formatNumber(latest.ma50),
      Icon: Gauge,
      accent: "text-cyan-700 bg-cyan-50",
    },
  ];

  const conditionItems = [
    {
      label: "50일 이격도",
      value: `${formatNumber(latest.deviation50)}%`,
      Icon: Percent,
      accent: "text-rose-700 bg-rose-50",
    },
  ];

  return (
    <section className="rounded-lg border border-gray-200 bg-white shadow-panel">
      <div className="flex flex-col gap-2 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-gray-950">오늘의 요약</h2>
          <p className="mt-0.5 text-sm text-gray-500">KOSPI 50일 이격도 핵심 지표</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-[0.75fr_1.35fr_1.15fr]">
        <div className="grid grid-cols-2 border-b border-gray-100 lg:border-b-0 lg:border-r">
          <div className="flex min-h-20 items-center gap-3 px-4 py-3">
            <span className="rounded-md bg-teal-50 p-2 text-teal-700">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">기준일</p>
              <p className="mt-1 truncate text-base font-bold text-gray-950">
                {latest.date}
              </p>
            </div>
          </div>

          <div className="flex min-h-20 items-center gap-3 border-l border-gray-100 px-4 py-3">
            <span className="rounded-md bg-emerald-50 p-2 text-emerald-700">
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">시장 상태</p>
              <div className="mt-1">
                <StatusBadge status={latest.status} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 border-b border-gray-100 lg:border-b-0 lg:border-r">
          {priceItems.map(({ label, value, Icon, accent }) => (
            <div className="flex min-h-20 items-center gap-3 px-4 py-3" key={label}>
              <span className={`rounded-md p-2 ${accent}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-gray-500">{label}</p>
                <p className="mt-1 truncate text-base font-bold text-gray-950 md:text-lg">
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 divide-y divide-gray-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
          {conditionItems.map(({ label, value, Icon, accent }) => (
            <div className="flex min-h-20 items-center gap-3 px-4 py-3" key={label}>
              <span className={`rounded-md p-2 ${accent}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-gray-500">{label}</p>
                <p className="mt-1 truncate text-base font-bold text-gray-950 md:text-lg">
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
