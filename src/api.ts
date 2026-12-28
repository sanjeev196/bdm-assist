import { useEffect, useState } from "react";

export type Manager = { code: string; name: string | null; territory: string };
export type Summary = {
  outlets: number;
  month: string;
  latest_value: number;
  latest_positive: number;
};
export type Stop = {
  name: string | null;
  town: string | null;
  availability: boolean;
  master_status: string | null;
};
export type Plan = Stop & {
  id: string;
  status: string;
  outlet: string;
  day: string;
};
export type Card = Stop & {
  inferred_bdm: string | null;
  code: string;
  category: string | null;
  latest_value: number | null;
  priority: {
    explanation: string;
    segment: string;
    evidence: string;
    source_date: string | null;
    category: string;
    reasons: string[];
    warnings: string[];
    signals: string[];
    focus: string[];
    score: number;
    contributions: Record<string, number>;
    components: Record<string, number>;
  };
};
type Month = {
  month: string;
  state: string;
  value: number | null;
  units: number | null;
};
export type Profile = Card & {
  hours: string | null;
  latitude: number | null;
  longitude: number | null;
  owner: string | null;
  phone: string | null;
  raw_status: string | null;
  credit_kind: string | null;
  credit_days: number | null;
  billing: {
    positive_months: number;
    trend_pct: number | null;
    series: Month[];
    latest: Month;
    previous: Month | null;
    total: number;
    units: number;
    gap_months: number;
    last_positive: string | null;
    change_pct: number | null;
    comparison: string;
  };
  history: {
    last: string | null;
    days_since: number | null;
    closed: number;
    unavailable: number;
    reference: string;
  };
};
export type Visit = {
  id: string;
  bdm: string;
  visit_date: string | null;
  purpose: string | null;
  duration: number | null;
  remarks: string | null;
};
export type Page<T> = { total: number; items: T[] };

export async function request(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
) {
  const response = await fetch("/api/" + path, {
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    signal,
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Error(
      typeof data?.detail === "string"
        ? data.detail
        : response.status === 422
          ? "Check dates, amounts and required fields."
          : "Service unavailable. Check your connection and retry.",
    );
  return data;
}
export function useApi<T>(path: string) {
  const [attempt, retry] = useState(0);
  const [state, set] = useState<{ path: string; data?: T; error?: string }>({
    path: "",
  });
  useEffect(() => {
    const c = new AbortController();
    set({ path });
    request(path, "GET", undefined, c.signal)
      .then((data) => {
        if (!c.signal.aborted) set({ path, data });
      })
      .catch((e) => {
        if (!c.signal.aborted) set({ path, error: e.message });
      });
    return () => c.abort();
  }, [path, attempt]);
  return {
    ...(state.path === path ? state : {}),
    retry: () => retry((n) => n + 1),
  };
}
