import { ArrowDown, ArrowUp, BarChart3, Bell, Database, LineChart } from "lucide-react";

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
  onOpenKospi: () => void;
  previous?: KospiData | null;
};

export default function DashboardOverview({ latest, onOpenKospi, previous }: Props) {
  const band = getDeviationBand(latest.deviation50);
  const closeChange = previous ? latest.close - previous.close : null;
  const CloseTrendIcon = closeChange !== null && closeChange < 0 ? ArrowDown : ArrowUp;

  return (
    <section className="grid gap-5">
      <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-panel">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-bold text-blue-700">Market Dashboard</p>
            <h2 className="mt-2 text-2xl font-black text-gray-950">오늘의 시장 요약</h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              여러 시장 지표를 한곳에서 보는 대표 화면입니다.
            </p>
          </div>
          <button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-gray-950 px-4 text-sm font-bold text-white transition hover:bg-gray-800"
            onClick={onOpenKospi}
            type="button"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            코스피 이격도 열기
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-gray-100 bg-gray-50 p-4">
            <p className="text-xs font-bold text-gray-500">KOSPI</p>
            <p className="mt-2 text-2xl font-black text-gray-950">
              {formatNumber(latest.close)}
            </p>
            {closeChange !== null ? (
              <p className={`mt-2 inline-flex items-center gap-1 text-sm font-bold ${getTrendClass(closeChange)}`}>
                <CloseTrendIcon className="h-4 w-4" aria-hidden="true" />
                {formatSigned(closeChange)}
              </p>
            ) : null}
          </div>

          <div className="rounded-md border border-gray-100 bg-gray-50 p-4">
            <p className="text-xs font-bold text-gray-500">50일 이격도</p>
            <p className="mt-2 text-2xl font-black text-gray-950">
              {formatDeviation(latest.deviation50)}%
            </p>
            <p className={`mt-2 text-sm font-bold ${band.textClassName}`}>
              {band.summaryLabel}
            </p>
          </div>

          <div className="rounded-md border border-gray-100 bg-gray-50 p-4">
            <p className="text-xs font-bold text-gray-500">기준일</p>
            <p className="mt-2 text-2xl font-black text-gray-950">{latest.date}</p>
            <p className="mt-2 text-sm font-bold text-gray-500">장 마감 종가 기준</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            Icon: LineChart,
            title: "기술 지표",
            description: "이격도, 이동평균, 모멘텀 메뉴를 묶습니다.",
          },
          {
            Icon: Bell,
            title: "알림",
            description: "조건 알림과 발송 기록을 연결할 자리입니다.",
          },
          {
            Icon: Database,
            title: "데이터",
            description: "최근 기록, 수집 상태, 저장소 상태를 보여줍니다.",
          },
        ].map(({ Icon, description, title }) => (
          <article className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel" key={title}>
            <Icon className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <h3 className="mt-3 font-bold text-gray-950">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-gray-600">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
