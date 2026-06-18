export type MarketStatus = "침체" | "정상" | "강세" | "과열 주의" | "과열";

export type KospiData = {
  date: string;
  close: number;
  ma50: number;
  deviation50: number;
  status: MarketStatus;
};
