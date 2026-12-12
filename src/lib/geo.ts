/**
 * Funzioni geografiche lato client per il calcolo delle distanze, dei tempi
 * stimati a piedi e dei link alle indicazioni pedonali verso le mense DiSCo.
 */

export interface GeoPoint {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_METERS = 6_371_000;
const URBAN_ROUTE_FACTOR = 1.25;
const WALKING_METERS_PER_MINUTE = 80; // Circa 4,8 km/h a passo urbano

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
 * Formatta una distanza in metri in modo compatto e leggibile in italiano (es. "350 m", "1,4 km").
 */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 100) {
    return `${Math.round(meters)} m`;
  }
  if (meters < 1000) {
    const rounded = Math.round(meters / 10) * 10;
    return rounded >= 1000 ? '1,0 km' : `${rounded} m`;
  }
  const km = meters / 1000;
  return `${km.toFixed(1).replace('.', ',')} km`;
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
