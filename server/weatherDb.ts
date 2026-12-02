import { and, eq } from "drizzle-orm";
import { getDb } from "./db";
import { savedPlaces, weatherPreferences } from "../drizzle/schema";
import { TRPCError } from "@trpc/server";

async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Saved data is temporarily unavailable." });
  return db;
}

export async function listSavedPlaces(visitorKey: string) {
  const db = await database();
  return db.select({
    id: savedPlaces.id,
    placeId: savedPlaces.placeId,
    name: savedPlaces.name,
    region: savedPlaces.region,
    country: savedPlaces.country,
    latitude: savedPlaces.latitude,
    longitude: savedPlaces.longitude,
  }).from(savedPlaces).where(eq(savedPlaces.visitorKey, visitorKey)).limit(8);
}

export async function savePlace(visitorKey: string, place: {
  placeId: number; name: string; region?: string; country?: string; latitude: number; longitude: number;
}) {
  const db = await database();
  const existing = await db.select({ id: savedPlaces.id }).from(savedPlaces)
    .where(and(eq(savedPlaces.visitorKey, visitorKey), eq(savedPlaces.placeId, place.placeId))).limit(1);
  if (existing.length) return { id: existing[0].id };
  const count = await db.select({ id: savedPlaces.id }).from(savedPlaces).where(eq(savedPlaces.visitorKey, visitorKey)).limit(8);
  if (count.length >= 8) throw new TRPCError({ code: "BAD_REQUEST", message: "You can save up to 8 places." });
  const inserted = await db.insert(savedPlaces).values({ visitorKey, ...place }).returning({ id: savedPlaces.id });
  if (!inserted[0]) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Could not save this place." });
  return { id: inserted[0].id };
}

export async function removeSavedPlace(visitorKey: string, id: number) {
  const db = await database();
  await db.delete(savedPlaces).where(and(eq(savedPlaces.visitorKey, visitorKey), eq(savedPlaces.id, id)));
  return { success: true } as const;
}

export async function getTemperatureUnit(visitorKey: string) {
  const db = await database();
  const rows = await db.select({ temperatureUnit: weatherPreferences.temperatureUnit })
    .from(weatherPreferences).where(eq(weatherPreferences.visitorKey, visitorKey)).limit(1);
  return rows[0]?.temperatureUnit ?? "celsius";
}

export async function setTemperatureUnit(visitorKey: string, selectedUnit: "celsius" | "fahrenheit") {
  const db = await database();
  await db.insert(weatherPreferences).values({ visitorKey, temperatureUnit: selectedUnit }).onConflictDoUpdate({
    target: weatherPreferences.visitorKey,
    set: { temperatureUnit: selectedUnit, updatedAt: new Date() },
  });
  return { temperatureUnit: selectedUnit };
}
