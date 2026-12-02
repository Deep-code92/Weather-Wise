import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";
import { appRouter } from "../server/routers";
import { getSessionCookieOptions } from "../server/_core/cookies";
import type { TrpcContext } from "../server/_core/context";

const API_ENDPOINT = "/api/trpc";

function createWorkerContext(request: Request, responseHeaders: Headers): TrpcContext {
  const url = new URL(request.url);
  const requestLike = {
    ip: request.headers.get("cf-connecting-ip") ?? "unknown",
    path: url.pathname,
    protocol: url.protocol.slice(0, -1),
    secure: url.protocol === "https:",
    headers: Object.fromEntries(request.headers.entries()),
    get: (name: string) => request.headers.get(name) ?? undefined,
  } as unknown as ExpressRequest;

  const responseLike = {
    clearCookie: (name: string, options: Parameters<ExpressResponse["clearCookie"]>[1] = {}) => {
      const cookieName = encodeURIComponent(name);
      const attributes = [`${cookieName}=`, `Path=${options.path ?? "/"}`, "Expires=Thu, 01 Jan 1970 00:00:00 GMT", "Max-Age=0"];
      if (options.httpOnly) attributes.push("HttpOnly");
      if (options.secure) attributes.push("Secure");
      if (options.sameSite) attributes.push(`SameSite=${String(options.sameSite).replace(/^./, c => c.toUpperCase())}`);
      responseHeaders.append("Set-Cookie", attributes.join("; "));
    },
  } as unknown as ExpressResponse;

  // WeatherWise's application procedures are public. Keep the typed user slot
  // available for shared routers without importing Node-only auth middleware.
  return { req: requestLike, res: responseLike, user: null };
}

export default {
  async fetch(request: Request, env: { ASSETS: { fetch(request: Request): Promise<Response> } }): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
    }

    if (url.pathname === API_ENDPOINT || url.pathname.startsWith(`${API_ENDPOINT}/`)) {
      return fetchRequestHandler({
        endpoint: API_ENDPOINT,
        req: request,
        router: appRouter,
        createContext: ({ req, resHeaders }) => createWorkerContext(req, resHeaders),
      });
    }

    return env.ASSETS.fetch(request);
  },
};
