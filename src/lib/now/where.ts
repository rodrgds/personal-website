// Where the visitor roughly is (city level, by IP via geojs), shared by the
// /now globe and map so the lookup runs once per page.
import { CONSTANTS } from "../../data/socials";
import { isJsonNumber, isJsonObject, isJsonString } from "../json";
import type { JsonValue } from "../json";

export interface Point {
  lat: number;
  lng: number;
}

export interface Visitor extends Point {
  /** "city, country" in lower case, or "" when unknown. */
  where: string;
  /** Great-circle distance to Porto. */
  km: number;
}

export const HOME: Point = CONSTANTS.LOCATION;

interface Geo {
  latitude: number;
  longitude: number;
  city?: string;
  country?: string;
}

function optionalString(value: JsonValue): string | undefined {
  return isJsonString(value) ? value : undefined;
}

/** geojs sends coordinates as strings; accept numbers too. */
function coordinate(value: JsonValue): number | null {
  if (!isJsonString(value) && !isJsonNumber(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toGeo(json: JsonValue): Geo | null {
  if (!isJsonObject(json)) return null;
  const latitude = coordinate(json.latitude);
  const longitude = coordinate(json.longitude);
  if (latitude === null || longitude === null) return null;
  return {
    latitude,
    longitude,
    city: optionalString(json.city),
    country: optionalString(json.country),
  };
}

export function distanceKm(a: Point, b: Point): number {
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

let pending: Promise<Visitor | null> | null = null;

export function locateVisitor(): Promise<Visitor | null> {
  pending ??= fetch("https://get.geojs.io/v1/ip/geo.json")
    .then(async (response) => {
      if (!response.ok) return null;
      const geo = toGeo(await response.json());
      if (!geo) return null;
      const point = { lat: geo.latitude, lng: geo.longitude };
      return {
        ...point,
        where: [geo.city, geo.country].filter(Boolean).join(", ").toLowerCase(),
        km: Math.round(distanceKm(HOME, point)),
      };
    })
    .catch(() => null);
  return pending;
}
