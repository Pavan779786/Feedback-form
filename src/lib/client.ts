export class ApiRequestError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type ApiOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
};

export async function api<T = unknown>(url: string, opts: ApiOptions = {}): Promise<T> {
  const isForm = opts.formData instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body !== undefined || isForm ? "POST" : "GET"),
      credentials: "same-origin",
      headers: isForm ? undefined : opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? opts.formData : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiRequestError("Network error — please check your connection and try again.", 0);
  }

  let data: unknown = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!res.ok) {
    const payload = (data ?? {}) as { error?: string; details?: unknown };
    if (res.status === 401 && typeof window !== "undefined") {
      const path = window.location.pathname;
      if ((path.startsWith("/admin") && !path.startsWith("/admin/login")) || path.startsWith("/preview")) {
        window.location.href = "/admin/login";
      } else if (path.startsWith("/student")) {
        window.location.href = "/login";
      }
    }
    throw new ApiRequestError(payload.error || `Request failed (${res.status})`, res.status, payload.details);
  }
  return data as T;
}

export function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function triggerDownload(url: string, filename?: string) {
  const a = document.createElement("a");
  a.href = url;
  if (filename) a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
