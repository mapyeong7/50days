import type {
  DividendManualOverridePayload,
  DividendContinuityResponse,
  DividendMarket,
} from "../types/dividendContinuity";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

async function fetchJson<T>(path: string, fallbackMessage: string): Promise<T> {
  return requestJson<T>(path, fallbackMessage);
}

async function requestJson<T>(
  path: string,
  fallbackMessage: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, options);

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

export function fetchDividendContinuity(
  market: DividendMarket,
  force = false,
): Promise<DividendContinuityResponse> {
  const params = new URLSearchParams({ market });
  if (force) {
    params.set("force", "true");
  }

  return fetchJson<DividendContinuityResponse>(
    `/api/dividend-continuity?${params.toString()}`,
    "배당 지속기업 데이터를 불러오지 못했습니다.",
  );
}

export function saveDividendManualOverride(
  market: DividendMarket,
  ticker: string,
  payload: DividendManualOverridePayload,
): Promise<unknown> {
  return requestJson(
    `/api/dividend-continuity/${market}/${encodeURIComponent(ticker)}/manual`,
    "수동 입력 데이터를 저장하지 못했습니다.",
    {
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
      },
      method: "PUT",
    },
  );
}

export function deleteDividendManualOverride(
  market: DividendMarket,
  ticker: string,
): Promise<unknown> {
  return requestJson(
    `/api/dividend-continuity/${market}/${encodeURIComponent(ticker)}/manual`,
    "수동 입력 데이터를 삭제하지 못했습니다.",
    {
      method: "DELETE",
    },
  );
}
