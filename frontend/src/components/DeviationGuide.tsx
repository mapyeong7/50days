import { Activity, AlertCircle, Flame, TrendingDown, TrendingUp } from "lucide-react";

const guideItems = [
  {
    range: "95% 미만",
    label: "침체",
    description: "50일선보다 크게 아래에 있어 단기 과매도 가능성을 봅니다.",
    className: "border-sky-200 bg-sky-50 text-sky-900",
    marker: "bg-sky-500",
    Icon: TrendingDown,
  },
  {
    range: "95% 이상 ~ 105% 미만",
    label: "정상",
    description: "50일선 부근의 중립 구간으로 봅니다.",
    className: "border-emerald-200 bg-emerald-50 text-emerald-900",
    marker: "bg-emerald-500",
    Icon: Activity,
  },
  {
    range: "105% 이상 ~ 115% 미만",
    label: "강세",
    description: "50일선 위에서 상승 추세가 유지되는 구간입니다.",
    className: "border-indigo-200 bg-indigo-50 text-indigo-900",
    marker: "bg-indigo-500",
    Icon: TrendingUp,
  },
  {
    range: "115% 이상 ~ 125% 미만",
    label: "과열 주의",
    description: "단기 상승 부담이 커지는 구간으로 봅니다.",
    className: "border-amber-200 bg-amber-50 text-amber-900",
    marker: "bg-amber-500",
    Icon: AlertCircle,
  },
  {
    range: "125% 이상",
    label: "과열",
    description: "단기 조정 가능성이 확대되는 구간으로 봅니다.",
    className: "border-rose-200 bg-rose-50 text-rose-900",
    marker: "bg-rose-500",
    Icon: Flame,
  },
];

export default function DeviationGuide() {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 shadow-panel md:p-5">
      <div className="mb-4">
        <h2 className="text-lg font-bold text-gray-950">50일 이격도 구간 해석</h2>
        <p className="mt-1 text-sm leading-6 text-gray-600">
          이격도는 KOSPI 종가가 50일 이동평균선에서 얼마나 떨어져 있는지 보여주는 시장 온도계입니다.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-5">
        {guideItems.map(({ range, label, description, className, marker, Icon }) => (
          <article className={`rounded-lg border p-4 ${className}`} key={label}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{range}</p>
                <h3 className="mt-2 text-xl font-bold">{label}</h3>
              </div>
              <span className={`rounded-md p-2 text-white ${marker}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-gray-700">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
