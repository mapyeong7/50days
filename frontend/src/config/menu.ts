import {
  BadgeDollarSign,
  BarChart3,
  Bell,
  Database,
  Gauge,
  LineChart,
  Menu as MenuIcon,
  TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type MenuKey =
  | "dashboard"
  | "kospi"
  | "dividendContinuity"
  | "fearGreed"
  | "macro"
  | "sectors"
  | "alerts"
  | "dataLogs";

export type MenuItem = {
  description: string;
  Icon: LucideIcon;
  key: MenuKey;
  label: string;
};

export const menuItems: MenuItem[] = [
  {
    description: "기능 입구",
    Icon: MenuIcon,
    key: "dashboard",
    label: "메뉴",
  },
  {
    description: "현재 기능",
    Icon: BarChart3,
    key: "kospi",
    label: "코스피 50일 이격도",
  },
  {
    description: "미국·일본",
    Icon: BadgeDollarSign,
    key: "dividendContinuity",
    label: "배당 지속기업",
  },
  {
    description: "시장 심리",
    Icon: Gauge,
    key: "fearGreed",
    label: "공포탐욕",
  },
  {
    description: "환율·금리",
    Icon: LineChart,
    key: "macro",
    label: "매크로",
  },
  {
    description: "업종 비교",
    Icon: TrendingUp,
    key: "sectors",
    label: "업종 흐름",
  },
  {
    description: "조건 알림",
    Icon: Bell,
    key: "alerts",
    label: "알림",
  },
  {
    description: "수집 기록",
    Icon: Database,
    key: "dataLogs",
    label: "데이터 로그",
  },
];

export const placeholderDescriptions: Record<
  Exclude<MenuKey, "dashboard" | "kospi" | "dividendContinuity" | "fearGreed">,
  string
> = {
  alerts: "조건별 시장 알림, 발송 상태, 알림 로그를 관리하는 메뉴입니다.",
  dataLogs: "수집된 지표, 업데이트 성공 여부, 저장소 상태를 확인하는 메뉴입니다.",
  macro: "환율, 금리, 달러 인덱스 같은 매크로 지표를 연결할 메뉴입니다.",
  sectors: "업종별 강도, 상대 수익률, 순환 흐름을 비교할 메뉴입니다.",
};
