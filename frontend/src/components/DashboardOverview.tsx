import { ChevronRight } from "lucide-react";

import type { MenuItem, MenuKey } from "../config/menu";

type Props = {
  items: MenuItem[];
  onSelectMenu: (menu: MenuKey) => void;
};

const readyMenus = new Set<MenuKey>([
  "kospi",
  "dividendContinuity",
  "fearGreed",
]);

function getMenuState(key: MenuKey) {
  if (readyMenus.has(key)) {
    return {
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      label: "사용 가능",
    };
  }

  return {
    className: "border-gray-200 bg-gray-50 text-gray-500",
    label: "준비 중",
  };
}

export default function DashboardOverview({ items, onSelectMenu }: Props) {
  const launchItems = items.filter((item) => item.key !== "dashboard");

  return (
    <section className="grid gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-blue-700">Market Dashboard</p>
        <h2 className="text-xl font-black text-gray-950">지표 모음</h2>
        <p className="max-w-2xl text-sm leading-6 text-gray-500">
          필요한 지표만 빠르게 열어보세요.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-3 xl:grid-cols-4">
        {launchItems.map(({ description, Icon, key, label }) => {
          const state = getMenuState(key);
          const isReady = readyMenus.has(key);

          return (
            <button
              className="group grid min-h-16 grid-cols-[2rem_1fr_auto] items-center gap-2 rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-left shadow-sm transition hover:border-blue-300 hover:bg-blue-50/40 hover:shadow-panel"
              key={key}
              onClick={() => onSelectMenu(key)}
              type="button"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 bg-gray-50 text-blue-600">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>

              <span className="min-w-0">
                <span className="block truncate text-[13px] font-black leading-5 text-gray-950 sm:text-sm">
                  {label}
                </span>
                <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 flex-none rounded-full ${
                      isReady ? "bg-emerald-500" : "bg-gray-300"
                    }`}
                  />
                  <span className="truncate text-xs font-semibold text-gray-500">
                    {description}
                  </span>
                </span>
              </span>

              <span className="flex items-center gap-2">
                <span
                  className={`hidden rounded-full border px-2 py-0.5 text-[11px] font-bold xl:inline-flex ${state.className}`}
                >
                  {state.label}
                </span>
                <ChevronRight
                  className="h-4 w-4 text-gray-300 transition group-hover:text-blue-600"
                  aria-hidden="true"
                />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
