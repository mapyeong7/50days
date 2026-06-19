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
    <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-panel">
      <div className="relative mt-7 px-1 pb-8 pt-10">
        <div
          className="absolute top-0 z-10 -translate-x-1/2"
          style={{ left: `${position}%` }}
        >
          <div className="relative rounded-lg bg-gray-950 px-3 py-2 text-base font-black text-white shadow-lg">
            {deviationFormatter.format(latest.deviation50)}%
            <span className="absolute left-1/2 top-full h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-gray-950" />
          </div>
        </div>

        <div className="grid h-14 overflow-hidden rounded-md border border-gray-200 shadow-inner grid-cols-[1fr_1.5fr_1fr_0.5fr]">
          <div className="bg-blue-500" />
          <div className="bg-emerald-500" />
          <div className="bg-amber-500" />
          <div className="bg-red-500" />
        </div>

        <div className="relative mt-3 h-5 text-sm font-black text-gray-500">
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

      <div className="flex flex-wrap gap-x-4 gap-y-3 text-base font-bold text-gray-700">
        {deviationBands.map((band) => (
          <div className="inline-flex items-center gap-2" key={band.label}>
            <span className={`h-4 w-4 rounded ${band.markerClassName}`} />
            <span className="font-medium text-gray-500">{band.label}</span>
            <span>{band.rangeLabel}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
