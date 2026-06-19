import { ArrowDown, ArrowUp } from "lucide-react";

import type { KospiData } from "../types/kospi";
import { getDeviationBand } from "../utils/deviationBands";
import {
  formatDeviation,
  formatNumber,
  formatSigned,
  getTrendClass,
} from "../utils/formatters";

type Props = {
  latest: KospiData;
  previous?: KospiData | null;
};

export default function SummaryCard({ latest, previous }: Props) {
  const band = getDeviationBand(latest.deviation50);
  const deviationChange = previous ? latest.deviation50 - previous.deviation50 : null;
  const closeChange = previous ? latest.close - previous.close : null;
  const closeChangeRate = previous ? ((latest.close - previous.close) / previous.close) * 100 : null;
  const CloseTrendIcon = closeChange !== null && closeChange < 0 ? ArrowDown : ArrowUp;

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-panel">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700">
          updated
        </span>
        <span className="text-sm font-medium text-gray-500">
          {latest.date} 15:40 기준
        </span>
      </div>

      <div className="mt-6">
        <p className="text-7xl font-black leading-none tracking-normal text-gray-950 sm:text-8xl">
          {formatDeviation(latest.deviation50)}
          <span className="ml-2 text-4xl font-black text-gray-500 sm:text-5xl">%</span>
        </p>
        <p className={`mt-4 text-2xl font-black ${band.textClassName}`}>
          {band.summaryLabel}
        </p>
        <p className="mt-3 text-base font-medium text-gray-500">
          직전 대비{" "}
          <span className={deviationChange === null ? "" : getTrendClass(deviationChange)}>
            {deviationChange === null ? "-" : `${formatSigned(deviationChange)}p`}
          </span>
        </p>
      </div>

      <div className="mt-8 divide-y divide-dashed divide-gray-200">
        <div className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-4 py-4">
          <p className="text-base font-medium text-gray-500">코스피</p>
          <div className="min-w-0 text-right sm:text-left">
            <span className="block text-3xl font-black text-gray-950 min-[520px]:inline">
              {formatNumber(latest.close)}
            </span>
            {closeChange !== null && closeChangeRate !== null ? (
              <span
                className={`mt-1 inline-flex items-center justify-end gap-1 text-base font-black min-[520px]:ml-3 min-[520px]:mt-0 ${getTrendClass(
                  closeChange,
                )}`}
              >
                <CloseTrendIcon className="h-4 w-4" aria-hidden="true" />
                {formatSigned(closeChange)} ({formatSigned(closeChangeRate)}%)
              </span>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-4 py-4">
          <p className="text-base font-medium text-gray-500">50일 이동평균</p>
          <p className="text-right text-3xl font-black text-gray-950 sm:text-left">
            {formatNumber(latest.ma50)}
          </p>
        </div>

        <div className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-4 py-4">
          <p className="text-base font-medium text-gray-500">공식</p>
          <p className="text-right text-lg font-black text-gray-500 sm:text-left">
            현재가 ÷ 50일선 × 100
          </p>
        </div>
      </div>

      <p className="pt-2 text-base font-medium text-gray-500">
        장 마감 종가 기준 확정값입니다.
      </p>
    </section>
  );
}
