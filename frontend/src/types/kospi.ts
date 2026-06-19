export type MarketStatus = "과열해소" | "정상" | "과열 경계 (관심)" | "과열";

export type KospiData = {
  date: string;
  close: number;
  ma50: number;
  deviation50: number;
  status: MarketStatus;
};
