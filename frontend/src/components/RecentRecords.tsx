import type { KospiData } from "../types/kospi";
import { getDeviationBand } from "../utils/deviationBands";

type Props = {
  data: KospiData[];
};

const numberFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const deviationFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const bandStyles: Record<string, string> = {
  과열해소: "bg-blue-50 text-blue-700",
  정상: "bg-emerald-50 text-emerald-700",
  경계: "bg-amber-50 text-amber-700",
  과열: "bg-red-50 text-red-700",
};

function formatDate(date: string) {
  return date.slice(5).replace("-", ".");
}

export default function RecentRecords({ data }: Props) {
  const records = data.slice(-8).reverse();

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-950">최근 기록</h2>
          <p className="mt-0.5 text-sm text-gray-500">최근 8거래일 기준</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-gray-100">
        <div className="grid grid-cols-[0.8fr_1fr_1fr_0.8fr_0.75fr] bg-gray-50 px-3 py-2 text-xs font-bold text-gray-500">
          <span>날짜</span>
          <span className="text-right">코스피</span>
          <span className="text-right">50일선</span>
          <span className="text-right">이격도</span>
          <span className="text-right">구간</span>
        </div>

        <div className="divide-y divide-gray-100">
          {records.map((record) => {
            const band = getDeviationBand(record.deviation50);

            return (
              <div
                className="grid grid-cols-[0.8fr_1fr_1fr_0.8fr_0.75fr] items-center px-3 py-3 text-sm text-gray-700"
                key={record.date}
              >
                <span className="font-semibold text-gray-600">{formatDate(record.date)}</span>
                <span className="text-right tabular-nums">{numberFormatter.format(record.close)}</span>
                <span className="text-right tabular-nums">{numberFormatter.format(record.ma50)}</span>
                <span className="text-right font-bold tabular-nums text-gray-950">
                  {deviationFormatter.format(record.deviation50)}%
                </span>
                <span className="text-right">
                  <span
                    className={`inline-flex min-w-12 justify-center rounded-full px-2 py-1 text-xs font-bold ${
                      bandStyles[band.label]
                    }`}
                  >
                    {band.label}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
