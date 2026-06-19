import type { KospiData } from "../types/kospi";

export type RangeKey = "1W" | "1M" | "1Y" | "5Y" | "10Y";

export const chartRanges: Array<{ key: RangeKey; label: string; days: number }> = [
  { key: "1W", label: "1주", days: 7 },
  { key: "1M", label: "1달", days: 31 },
  { key: "1Y", label: "1년", days: 365 },
  { key: "5Y", label: "5년", days: 365 * 5 },
  { key: "10Y", label: "10년", days: 365 * 10 },
];

export function getRangeData(data: KospiData[], days: number) {
  if (data.length === 0) {
    return [];
  }

  const latestTime = new Date(data[data.length - 1].date).getTime();
  const startTime = latestTime - days * 24 * 60 * 60 * 1000;

  return data.filter((item) => new Date(item.date).getTime() >= startTime);
}
