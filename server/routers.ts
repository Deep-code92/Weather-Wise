import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { getForecast, searchPlaces } from "./weather";
import { getTemperatureUnit, listSavedPlaces, removeSavedPlace, savePlace, setTemperatureUnit } from "./weatherDb";

const visitorKeySchema = z.string().uuid();
const placeSchema = z.object({
  placeId: z.number().int().positive(),
  name: z.string().trim().min(1).max(120),
  region: z.string().trim().max(120).optional(),
  country: z.string().trim().max(120).optional(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

const requestHits = new Map<string, { count: number; expires: number }>();
function limitWeatherRequests(ip: string | undefined) {
  const key = ip || "unknown";
  const now = Date.now();
  let bucket = requestHits.get(key);
  if (!bucket || bucket.expires <= now) {
    bucket = { count: 0, expires: now + 60_000 };
    requestHits.set(key, bucket);
  }
  bucket.count += 1;
  if (requestHits.size > 2000) {
    for (const [entry, state] of requestHits) if (state.expires <= now) requestHits.delete(entry);
  }
  if (bucket.count > 60) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "A moment please—weather lookups are temporarily limited." });
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  weather: router({
    search: publicProcedure.input(z.object({ query: z.string().trim().min(2).max(80) }))
      .query(async ({ input, ctx }) => {
        limitWeatherRequests(ctx.req.ip);
        try { return await searchPlaces(input.query); }
        catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "Places could not be loaded. Please try again." }); }
      }),
    forecast: publicProcedure.input(z.object({
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
    })).query(async ({ input, ctx }) => {
      limitWeatherRequests(ctx.req.ip);
      try { return await getForecast(input.latitude, input.longitude); }
      catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "Live weather is temporarily unavailable. Please try again shortly." }); }
    }),
    saved: publicProcedure.input(z.object({ visitorKey: visitorKeySchema })).query(({ input }) => listSavedPlaces(input.visitorKey)),
    save: publicProcedure.input(z.object({ visitorKey: visitorKeySchema, place: placeSchema })).mutation(({ input }) => savePlace(input.visitorKey, input.place)),
    remove: publicProcedure.input(z.object({ visitorKey: visitorKeySchema, id: z.number().int().positive() })).mutation(({ input }) => removeSavedPlace(input.visitorKey, input.id)),
    getPreferences: publicProcedure.input(z.object({ visitorKey: visitorKeySchema })).query(({ input }) => getTemperatureUnit(input.visitorKey)),
    setPreferences: publicProcedure.input(z.object({ visitorKey: visitorKeySchema, temperatureUnit: z.enum(["celsius", "fahrenheit"]) }))
      .mutation(({ input }) => setTemperatureUnit(input.visitorKey, input.temperatureUnit)),
  }),
});

export type AppRouter = typeof appRouter;
