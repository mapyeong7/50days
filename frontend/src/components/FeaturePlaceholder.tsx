type Props = {
  description: string;
  title: string;
};

export default function FeaturePlaceholder({ description, title }: Props) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-5 shadow-panel">
      <p className="text-sm font-bold text-blue-700">준비 중</p>
      <h2 className="mt-2 text-xl font-semibold text-gray-950">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-gray-600">{description}</p>
      <div className="mt-5 rounded-md border border-dashed border-gray-300 bg-gray-50 p-4 text-sm leading-6 text-gray-500">
        이 메뉴는 대표 대시보드에 붙일 기능 슬롯입니다. 데이터 수집 방식과 표시 지표가 정해지면
        실제 차트와 기록을 연결합니다.
      </div>
    </section>
  );
}
