import type { FearGreedResponse } from "../types/fearGreed";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function fetchFearGreed(force = false): Promise<FearGreedResponse> {
  const params = new URLSearchParams();
  if (force) {
    params.set("force", "true");
  }
  const query = params.toString();
  const response = await fetch(`${API_BASE_URL}/api/fear-greed${query ? `?${query}` : ""}`);

  if (!response.ok) {
    let detail = "공포탐욕 데이터를 불러오지 못했습니다.";
    try {
      const body = (await response.json()) as { detail?: string };
      detail = body.detail || detail;
    } catch {
      detail = "공포탐욕 데이터를 불러오지 못했습니다.";
    }
    throw new Error(detail);
  }

  return response.json() as Promise<FearGreedResponse>;
}
