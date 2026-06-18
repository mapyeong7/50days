import { Activity, AlertCircle, Flame, TrendingDown, TrendingUp } from "lucide-react";

import type { MarketStatus } from "../types/kospi";

type Props = {
  status: MarketStatus;
};

const statusStyles: Record<
  MarketStatus,
  {
    className: string;
    Icon: typeof Activity;
  }
> = {
  침체: {
    className: "border-sky-200 bg-sky-50 text-sky-800",
    Icon: TrendingDown,
  },
  정상: {
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
    Icon: Activity,
  },
  강세: {
    className: "border-indigo-200 bg-indigo-50 text-indigo-800",
    Icon: TrendingUp,
  },
  "과열 주의": {
    className: "border-amber-200 bg-amber-50 text-amber-800",
    Icon: AlertCircle,
  },
  과열: {
    className: "border-rose-200 bg-rose-50 text-rose-800",
    Icon: Flame,
  },
};

export default function StatusBadge({ status }: Props) {
  const { className, Icon } = statusStyles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${className}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {status}
    </span>
  );
}
