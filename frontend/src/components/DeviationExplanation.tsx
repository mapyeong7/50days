const explanationRows = [
  {
    badge: "≥ 130%",
    label: "과열권 진입",
    description: "추격매수(Panic Buying) 자제",
    className: "bg-red-50 text-red-700",
  },
  {
    badge: "120-130%",
    label: "과열 경계",
    description: "분할·속도조절 관심",
    className: "bg-amber-50 text-amber-700",
  },
  {
    badge: "105-120%",
    label: "정상 범위",
    description: "추세 추종 유효",
    className: "bg-emerald-50 text-emerald-700",
  },
  {
    badge: "≤ 105%",
    label: "과열 해소",
    description: "투매(Panic Selling) 자제, 이격조정 끝난 업종부터 관심",
    className: "bg-blue-50 text-blue-700",
  },
];

export default function DeviationExplanation() {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4 text-sm leading-6 text-gray-600 shadow-panel md:p-5">
      <h2 className="text-base font-bold text-gray-950">50일 이격도 해석법</h2>
      <p className="mt-2">
        <strong className="font-bold text-gray-900">
          이격도 = 현재가 ÷ 50일 이동평균 × 100.
        </strong>{" "}
        현재 주가가 최근 50거래일 평균 대비 얼마나 위·아래에 있는지 보는 참고 지표입니다.
      </p>

      <div className="mt-4 grid gap-2">
        {explanationRows.map((row) => (
          <div className="grid grid-cols-[5.75rem_minmax(0,1fr)] items-start gap-3" key={row.badge}>
            <span
              className={`inline-flex h-8 items-center justify-center rounded-md px-2 text-xs font-semibold ${row.className}`}
            >
              {row.badge}
            </span>
            <p className="min-w-0 pt-1 text-gray-600">
              <span className="font-bold text-gray-900">{row.label}</span>
              <span className="mx-1 text-gray-300">—</span>
              {row.description}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-4 border-t border-gray-100 pt-3 text-xs leading-5 text-gray-500">
        출처: 이그전(이은택의 그림전략). 본 사이트는 정보 제공용이며 투자 권유가 아닙니다.
      </p>
    </section>
  );
}
