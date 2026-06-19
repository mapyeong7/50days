export const DEVIATION_SCALE_MIN = 95;
export const DEVIATION_SCALE_MAX = 135;

export type DeviationBand = {
  label: string;
  summaryLabel: string;
  rangeLabel: string;
  max: number;
  markerClassName: string;
  textClassName: string;
};

export const deviationBands: DeviationBand[] = [
  {
    label: "과열해소",
    summaryLabel: "과열해소",
    rangeLabel: "≤105",
    max: 105,
    markerClassName: "bg-blue-500",
    textClassName: "text-blue-700",
  },
  {
    label: "정상",
    summaryLabel: "정상",
    rangeLabel: "105-120",
    max: 120,
    markerClassName: "bg-emerald-500",
    textClassName: "text-emerald-700",
  },
  {
    label: "경계",
    summaryLabel: "과열 경계 (관심)",
    rangeLabel: "120-130",
    max: 130,
    markerClassName: "bg-amber-500",
    textClassName: "text-amber-700",
  },
  {
    label: "과열",
    summaryLabel: "과열",
    rangeLabel: "≥130",
    max: Number.POSITIVE_INFINITY,
    markerClassName: "bg-red-500",
    textClassName: "text-red-700",
  },
];

export function getDeviationBand(deviation: number) {
  return deviationBands.find((band) => deviation <= band.max) ?? deviationBands[3];
}

export function getDeviationPosition(deviation: number) {
  const raw =
    ((deviation - DEVIATION_SCALE_MIN) / (DEVIATION_SCALE_MAX - DEVIATION_SCALE_MIN)) *
    100;

  return Math.min(100, Math.max(0, raw));
}
