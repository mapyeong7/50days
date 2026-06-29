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
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          updated
        </span>
        <span className="text-xs font-medium text-gray-500 sm:text-sm">
          {latest.date} 15:40 기준
        </span>
      </div>

      <div className="mt-5">
        <p className="text-4xl font-semibold leading-none tracking-normal text-gray-950 sm:text-5xl">
          {formatDeviation(latest.deviation50)}
          <span className="ml-1.5 text-2xl font-semibold text-gray-500 sm:text-3xl">%</span>
        </p>
        <p className={`mt-3 text-lg font-semibold sm:text-xl ${band.textClassName}`}>
          {band.summaryLabel}
        </p>
        <p className="mt-2 text-sm font-medium text-gray-500">
          직전 대비{" "}
          <span className={deviationChange === null ? "" : getTrendClass(deviationChange)}>
            {deviationChange === null ? "-" : `${formatSigned(deviationChange)}p`}
          </span>
        </p>
      </div>

      <div className="mt-6 divide-y divide-dashed divide-gray-200">
        <div className="grid grid-cols-[7.25rem_minmax(0,1fr)] items-center gap-3 py-3">
          <p className="text-sm font-medium text-gray-500">코스피</p>
          <div className="min-w-0 text-right sm:text-left">
            <span className="block text-2xl font-semibold text-gray-950 min-[520px]:inline">
              {formatNumber(latest.close)}
            </span>
            {closeChange !== null && closeChangeRate !== null ? (
              <span
                className={`mt-1 inline-flex items-center justify-end gap-1 text-sm font-semibold min-[520px]:ml-3 min-[520px]:mt-0 ${getTrendClass(
                  closeChange,
                )}`}
              >
                <CloseTrendIcon className="h-4 w-4" aria-hidden="true" />
                {formatSigned(closeChange)} ({formatSigned(closeChangeRate)}%)
              </span>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-[7.25rem_minmax(0,1fr)] items-center gap-3 py-3">
          <p className="text-sm font-medium text-gray-500">50일 이동평균</p>
          <p className="text-right text-2xl font-semibold text-gray-950 sm:text-left">
            {formatNumber(latest.ma50)}
          </p>
        </div>

        <div className="grid grid-cols-[7.25rem_minmax(0,1fr)] items-center gap-3 py-3">
          <p className="text-sm font-medium text-gray-500">공식</p>
          <p className="text-right text-sm font-semibold text-gray-500 sm:text-left">
            현재가 ÷ 50일선 × 100
          </p>
        </div>
      </div>

      <p className="pt-2 text-sm font-medium text-gray-500">
        장 마감 종가 기준 확정값입니다.
      </p>
    </section>
  );
}
