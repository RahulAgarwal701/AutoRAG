import { cookies } from "next/headers";

export const ACCESS_COOKIE = "autorag_access";
export const REFRESH_COOKIE = "autorag_refresh";
export const REMEMBER_COOKIE = "autorag_remember";

const ACCESS_MAX_AGE = 15 * 60;
const REMEMBER_MAX_AGE = 30 * 24 * 60 * 60;

function backendUrl(path: string): string {
  const base =
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8000";
  return `${base.replace(/\/$/, "")}${path}`;
}

/** maxAge undefined creates a session cookie that ends when the browser closes. */
function cookieOptions(maxAge?: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}

export async function storeTokens(
  accessToken: string,
  refreshToken: string,
  rememberMe: boolean,
): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, accessToken, cookieOptions(ACCESS_MAX_AGE));
  jar.set(REFRESH_COOKIE, refreshToken, cookieOptions(rememberMe ? REMEMBER_MAX_AGE : undefined));
  if (rememberMe) jar.set(REMEMBER_COOKIE, "1", cookieOptions(REMEMBER_MAX_AGE));
  else jar.set(REMEMBER_COOKIE, "", cookieOptions(0));
}

export async function clearTokens(): Promise<void> {
  const jar = await cookies();
  jar.set(ACCESS_COOKIE, "", cookieOptions(0));
  jar.set(REFRESH_COOKIE, "", cookieOptions(0));
  jar.set(REMEMBER_COOKIE, "", cookieOptions(0));
}

export async function hasSession(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(jar.get(ACCESS_COOKIE)?.value || jar.get(REFRESH_COOKIE)?.value);
}

export async function authenticate(
  action: "login" | "signup" | "google",
  credentials: unknown,
): Promise<Response> {
  const body = (credentials && typeof credentials === "object" ? credentials : {}) as Record<string, unknown>;
  const rememberMe = body.remember_me !== false;
  let response: Response;
  try {
    response = await fetch(backendUrl(`/api/v1/auth/${action}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, remember_me: rememberMe }),
      cache: "no-store",
    });
  } catch {
    return Response.json(
      { error: { message: "The server is waking up or unreachable. Try again in a few seconds." } },
      { status: 503 },
    );
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    return Response.json(payload ?? { error: { message: "Unable to continue" } }, { status: response.status });
  }
  const payload = await response.json();
  await storeTokens(payload.access_token, payload.refresh_token, rememberMe);
  return Response.json({ user: payload.user }, { status: response.status });
}

async function refreshAccessToken(): Promise<string | null> {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;
  const rememberMe = jar.get(REMEMBER_COOKIE)?.value === "1";
  const response = await fetch(backendUrl("/api/v1/auth/refresh"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken, remember_me: rememberMe }),
    cache: "no-store",
  });
  if (!response.ok) {
    await clearTokens();
    return null;
  }
  const payload = await response.json();
  await storeTokens(payload.access_token, payload.refresh_token, rememberMe);
  return payload.access_token;
}

function forwardedHeaders(request: Request, token: string): Headers {
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  const accept = request.headers.get("accept");
  if (contentType) headers.set("content-type", contentType);
  if (accept) headers.set("accept", accept);
  headers.set("authorization", `Bearer ${token}`);
  return headers;
}

export async function proxyAuthenticatedRequest(
  request: Request,
  backendPath: string,
): Promise<Response> {
  let token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) {
    token = (await refreshAccessToken()) ?? undefined;
    if (!token) return Response.json({ detail: "Authentication required" }, { status: 401 });
  }
  const body = ["GET", "HEAD"].includes(request.method)
    ? undefined
    : await request.arrayBuffer();
  const send = (accessToken: string) =>
    fetch(backendUrl(backendPath), {
      method: request.method,
      headers: forwardedHeaders(request, accessToken),
      body,
      cache: "no-store",
      redirect: "manual",
      signal: request.signal,
    });

  let response = await send(token);
  if (response.status === 401) {
    const refreshedToken = await refreshAccessToken();
    if (!refreshedToken) {
      return Response.json({ detail: "Session expired" }, { status: 401 });
    }
    token = refreshedToken;
    response = await send(refreshedToken);
  }

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
