// Where the visitor roughly is (city level, by IP via geojs), shared by the
// /now globe and map so the lookup runs once per page.
import { CONSTANTS } from "../../data/socials";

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

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function toGeo(value: unknown): Geo | null {
  if (typeof value !== "object" || value === null) return null;
  // geojs sends coordinates as strings.
  const latitude = Number(Reflect.get(value, "latitude"));
  const longitude = Number(Reflect.get(value, "longitude"));
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return {
    latitude,
    longitude,
    city: optionalString(Reflect.get(value, "city")),
    country: optionalString(Reflect.get(value, "country")),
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
        where: [geo.city, geo.country]
          .filter(Boolean)
          .join(", ")
          .toLowerCase(),
        km: Math.round(distanceKm(HOME, point)),
      };
    })
    .catch(() => null);
  return pending;
}
