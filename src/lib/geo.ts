/**
 * Funzioni geografiche lato client per il calcolo delle distanze (in linea d'aria
 * e su percorso reale pedonale tramite OSRM / OpenStreetMap), dei tempi a piedi
 * e dei link alle indicazioni verso le mense DiSCo di Roma.
 */

import type { CanteenId } from './types';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CanteenDistanceInfo {
  meters: number;
  walkMinutes: number;
  source: 'route' | 'straight';
}

const EARTH_RADIUS_METERS = 6_371_000;
const URBAN_ROUTE_FACTOR = 1.25;
const WALKING_METERS_PER_MINUTE = 80; // Circa 4,8 km/h a passo urbano
const OSRM_TIMEOUT_MS = 5000;

export const OSRM_FOOT_TABLE_BASE =
  'https://routing.openstreetmap.de/routed-foot/table/v1/foot';

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calcola la distanza ortodromica (formula di Haversine) in metri tra due coordinate.
 */
export function haversineDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Formatta una distanza in metri in modo compatto in italiano:
 * es. "42 m", "500 m", "1 km", "1,4 km", "2 km".
 */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 100) {
    return `${Math.round(meters)} m`;
  }
  if (meters < 1000) {
    const rounded = Math.round(meters / 10) * 10;
    return rounded >= 1000 ? '1 km' : `${rounded} m`;
  }
  const kmRounded = Math.round((meters / 1000) * 10) / 10;
  const formatted = Number.isInteger(kmRounded)
    ? String(kmRounded)
    : kmRounded.toFixed(1).replace('.', ',');
  return `${formatted} km`;
}

/**
 * Stima i minuti necessari a piedi considerando un fattore percorso urbano medio (1,25x).
 */
export function estimateWalkMinutes(meters: number): number {
  if (!Number.isFinite(meters) || meters <= 0) return 0;
  const urbanMeters = meters * URBAN_ROUTE_FACTOR;
  return Math.max(1, Math.round(urbanMeters / WALKING_METERS_PER_MINUTE));
}

/**
 * Formatta la durata stimata o reale del tragitto a piedi (es. "12 min", "1 h", "1 h 15 min").
 */
export function formatWalkDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '1 min';
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const hours = Math.floor(rounded / 60);
  const rem = rounded % 60;
  return rem === 0 ? `${hours} h` : `${hours} h ${rem} min`;
}

/**
 * Calcola subito le distanze di fallback in linea d'aria per tutte le mense,
 * utili in modalità offline o in attesa del percorso reale pedonale.
 */
export function computeFallbackDistances(
  origin: GeoPoint,
  canteens: ReadonlyArray<{ id: CanteenId; coords: GeoPoint }>,
): Partial<Record<CanteenId, CanteenDistanceInfo>> {
  const result: Partial<Record<CanteenId, CanteenDistanceInfo>> = {};
  for (const canteen of canteens) {
    const meters = haversineDistanceMeters(origin, canteen.coords);
    result[canteen.id] = {
      meters,
      walkMinutes: Math.max(1, estimateWalkMinutes(meters)),
      source: 'straight',
    };
  }
  return result;
}

/**
 * Costruisce l'URL della Table API pedonale di OSRM (coordinate in ordine `lng,lat`).
 */
export function buildOsrmFootTableUrl(
  origin: GeoPoint,
  destinations: ReadonlyArray<{ id: CanteenId; coords: GeoPoint }>,
): string {
  const allPoints = [origin, ...destinations.map((d) => d.coords)];
  const coordsList = allPoints
    .map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`)
    .join(';');
  const destIndices = destinations.map((_, i) => String(i + 1)).join(';');
  return `${OSRM_FOOT_TABLE_BASE}/${coordsList}?sources=0&destinations=${destIndices}&annotations=distance,duration`;
}

/**
 * Estrae e valida le distanze e i tempi reali a piedi dalla risposta JSON di OSRM Table.
 */
export function parseOsrmTableResponse(
  payload: unknown,
  canteenIds: ReadonlyArray<CanteenId>,
): Partial<Record<CanteenId, CanteenDistanceInfo>> {
  if (!payload || typeof payload !== 'object') return {};
  const data = payload as {
    code?: unknown;
    distances?: unknown;
    durations?: unknown;
  };
  if (data.code !== 'Ok' || !Array.isArray(data.distances)) return {};

  const distRow = data.distances[0];
  const durRow = Array.isArray(data.durations) ? data.durations[0] : undefined;
  if (!Array.isArray(distRow)) return {};

  const parsed: Partial<Record<CanteenId, CanteenDistanceInfo>> = {};
  canteenIds.forEach((id, idx) => {
    const meters = distRow[idx];
    if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
      return;
    }
    const rawDuration = Array.isArray(durRow) ? durRow[idx] : undefined;
    const walkMinutes =
      typeof rawDuration === 'number' &&
      Number.isFinite(rawDuration) &&
      rawDuration >= 0
        ? Math.max(1, Math.round(rawDuration / 60))
        : Math.max(1, estimateWalkMinutes(meters));

    parsed[id] = {
      meters,
      walkMinutes,
      source: 'route',
    };
  });

  return parsed;
}

/**
 * Richiede in una sola chiamata le distanze stradali reali a piedi verso tutte le mense
 * tramite OSRM (`routing.openstreetmap.de`). Restituisce `null` in caso di rete assente o timeout.
 */
export async function fetchWalkingDistances(
  origin: GeoPoint,
  canteens: ReadonlyArray<{ id: CanteenId; coords: GeoPoint }>,
  externalSignal?: AbortSignal,
): Promise<Partial<Record<CanteenId, CanteenDistanceInfo>> | null> {
  if (canteens.length === 0) return {};
  if (externalSignal?.aborted) return null;

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(
    () => controller.abort(),
    OSRM_TIMEOUT_MS,
  );
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const url = buildOsrmFootTableUrl(origin, canteens);
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    const json: unknown = await response.json();
    const parsed = parseOsrmTableResponse(
      json,
      canteens.map((c) => c.id),
    );
    return Object.keys(parsed).length > 0 ? parsed : null;
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Genera l'URL Google Maps per le indicazioni pedonali verso una mensa,
 * includendo l'origine utente se disponibile.
 */
export function buildWalkingDirectionsUrl(
  destination: GeoPoint,
  origin?: GeoPoint | null,
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`,
    travelmode: 'walking',
  });
  if (origin) {
    params.set('origin', `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
