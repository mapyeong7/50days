import type { KospiData } from "../types/kospi";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

async function fetchJson<T>(path: string, fallbackMessage: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);

  if (!response.ok) {
    let detail = fallbackMessage;
    try {
      const body = (await response.json()) as { detail?: string };
      detail = body.detail || fallbackMessage;
    } catch {
      detail = fallbackMessage;
    }
    throw new Error(detail);
  }

  return response.json() as Promise<T>;
}

export function fetchKospiHistory(): Promise<KospiData[]> {
  return fetchJson<KospiData[]>(
    "/api/kospi/history",
    "KOSPI 데이터를 불러오지 못했습니다.",
  );
}

export function fetchLatestKospi(): Promise<KospiData> {
  return fetchJson<KospiData>(
    "/api/kospi/latest",
    "최신 KOSPI 데이터를 불러오지 못했습니다.",
  );
}
