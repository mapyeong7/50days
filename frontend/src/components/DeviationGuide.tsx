import type { KospiData } from "../types/kospi";
import { deviationBands, getDeviationPosition } from "../utils/deviationBands";

type Props = {
  latest: KospiData;
};

const deviationFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export default function DeviationGuide({ latest }: Props) {
  const position = getDeviationPosition(latest.deviation50);

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="relative mt-4 px-1 pb-6 pt-8">
        <div
          className="absolute top-0 z-10 -translate-x-1/2"
          style={{ left: `${position}%` }}
        >
          <div className="relative rounded-md bg-gray-950 px-2.5 py-1.5 text-sm font-semibold text-white shadow-lg">
            {deviationFormatter.format(latest.deviation50)}%
            <span className="absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-gray-950" />
          </div>
        </div>

        <div className="grid h-11 overflow-hidden rounded-md border border-gray-200 shadow-inner sm:h-12 grid-cols-[1fr_1.5fr_1fr_0.5fr]">
          <div className="bg-blue-500" />
          <div className="bg-emerald-500" />
          <div className="bg-amber-500" />
          <div className="bg-red-500" />
        </div>

        <div className="relative mt-2 h-5 text-xs font-semibold text-gray-500 sm:text-sm">
          <span className="absolute -translate-x-1/2" style={{ left: "25%" }}>
            105
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: "62.5%" }}>
            120
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: "87.5%" }}>
            130
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-gray-700">
        {deviationBands.map((band) => (
          <div className="inline-flex items-center gap-2" key={band.label}>
            <span className={`h-3 w-3 rounded ${band.markerClassName}`} />
            <span className="font-medium text-gray-500">{band.label}</span>
            <span className="font-semibold">{band.rangeLabel}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
