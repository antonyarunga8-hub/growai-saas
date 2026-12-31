"use client";
import { useCallback, useEffect, useState } from "react";

export class RequestError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}
// Responses are described by each caller; the API is the source of truth for shapes.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(path: string, method = "GET", body?: unknown, /** Finishes even if the person leaves the page. For small bodies only. */ keepalive = false): Promise<T> {
  let res: Response;
  const raw = body instanceof FormData || body instanceof Blob;
  try {
    res = await fetch(`/api/v1/${path}`, { method, keepalive, headers: body === undefined || raw ? undefined : { "Content-Type": "application/json" }, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new RequestError("You appear to be offline. Check your connection and try again.", 0); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith("auth/")) window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  if (!res.ok) throw new RequestError(data.error ?? "Something went wrong. Please try again.", res.status, data.code);
  return data;
}

/** Fetches on mount and when `path` changes. Keeps showing the previous result while refreshing. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useApi<T = any>(path: string | null) {
  const [state, setState] = useState<{ path?: string; data?: T; error?: string }>({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path).then((data) => live && setState({ path, data }), (e: Error) => live && setState((s) => ({ ...s, path, error: e.message })));
    return () => { live = false; };
  }, [path, version]);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  return { data: state.data, error: state.path === path ? state.error : undefined, stale: state.path !== path, loading: state.path !== path && !state.data, reload };
}
