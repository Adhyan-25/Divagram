export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: { path: string; message: string }[]) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    const [pathname, search = ""] = path.split("?");
    const url = import.meta.env.PROD
      ? `/api/index?__path=${encodeURIComponent(pathname)}${search ? `&${search}` : ""}`
      : `/api${path}`;
    res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, "network", "Cannot reach the Divagram server. Is it running on port 4000?");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "error", data?.error?.message ?? "Request failed.", data?.error?.details);
  return data as T;
}
export const api = {
  get: <T,>(p: string) => call<T>("GET", p),
  post: <T,>(p: string, b?: unknown) => call<T>("POST", p, b ?? {}),
  put: <T,>(p: string, b: unknown) => call<T>("PUT", p, b),
  del: <T,>(p: string) => call<T>("DELETE", p),
};
/** Turns an ApiError into one readable sentence, including per-field problems. */
export function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.details?.length ? `${e.message} ${e.details.map((d) => `${d.path}: ${d.message}`).join("; ")}` : e.message;
  return e instanceof Error ? e.message : "Something went wrong.";
}
