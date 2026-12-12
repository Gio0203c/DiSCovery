import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID, CANTEENS } from '../src/lib/canteens';
import {
  buildOsrmFootTableUrl,
  buildWalkingDirectionsUrl,
  computeFallbackDistances,
  estimateWalkMinutes,
  formatDistance,
  formatWalkDuration,
  haversineDistanceMeters,
  parseOsrmTableResponse,
} from '../src/lib/geo';

describe('coordinate mense e helper geografici', () => {
  it('include coordinate valide nell’area di Roma per tutte le 8 mense e tiene le secondarie in fondo', () => {
    expect(CANTEENS).toHaveLength(8);
    expect(CANTEENS.slice(-2).map((c) => c.id)).toEqual([
      'citta-metropolitana',
      'coni',
    ]);
    expect(CANTEENS.slice(-2).every((c) => c.secondary === true)).toBe(true);
    for (const canteen of CANTEENS) {
      expect(canteen.coords.lat).toBeGreaterThan(41.8);
      expect(canteen.coords.lat).toBeLessThan(42.0);
      expect(canteen.coords.lng).toBeGreaterThan(12.4);
      expect(canteen.coords.lng).toBeLessThan(12.6);
    }
  });

  it('calcola correttamente distanze nulle e distanze urbane a Roma', () => {
    const deLollis = CANTEEN_BY_ID['de-lollis'].coords;
    const castro = CANTEEN_BY_ID['castro-laurenziano'].coords;
    const romaTre = CANTEEN_BY_ID['roma-tre'].coords;

    expect(haversineDistanceMeters(deLollis, deLollis)).toBe(0);

    const sapienzaPairMeters = haversineDistanceMeters(deLollis, castro);
    expect(sapienzaPairMeters).toBeGreaterThan(450);
    expect(sapienzaPairMeters).toBeLessThan(700);

    const crossCityMeters = haversineDistanceMeters(deLollis, romaTre);
    expect(crossCityMeters).toBeGreaterThan(5500);
    expect(crossCityMeters).toBeLessThan(7500);
  });

  it('formatta distanze in metri e chilometri secondo lo standard italiano', () => {
    expect(formatDistance(-5)).toBe('—');
    expect(formatDistance(Number.NaN)).toBe('—');
    expect(formatDistance(42)).toBe('42 m');
    expect(formatDistance(500)).toBe('500 m');
    expect(formatDistance(996)).toBe('1 km');
    expect(formatDistance(1460)).toBe('1,5 km');
    expect(formatDistance(2000)).toBe('2 km');
  });

  it('stima e formatta i tempi di cammino in minuti e ore', () => {
    expect(estimateWalkMinutes(0)).toBe(0);
    expect(estimateWalkMinutes(-10)).toBe(0);
    expect(estimateWalkMinutes(15)).toBe(1);
    expect(estimateWalkMinutes(640)).toBe(10);

    expect(formatWalkDuration(0)).toBe('1 min');
    expect(formatWalkDuration(15)).toBe('15 min');
    expect(formatWalkDuration(60)).toBe('1 h');
    expect(formatWalkDuration(88)).toBe('1 h 28 min');
  });

  it('costruisce URL OSRM pedonali con ordine lng,lat e parsa risposte valide', () => {
    const origin = { lat: 41.9009, lng: 12.502 };
    const subset = [CANTEEN_BY_ID['de-lollis'], CANTEEN_BY_ID['casal-bertone']];
    const url = buildOsrmFootTableUrl(origin, subset);

    expect(url).toContain('routed-foot/table/v1/foot/');
    expect(url).toContain('12.502000,41.900900;12.515400,41.900900;12.535300,41.898400');
    expect(url).toContain('sources=0&destinations=1;2&annotations=distance,duration');

    const valid = parseOsrmTableResponse(
      {
        code: 'Ok',
        distances: [[1429.6, 3885.5]],
        durations: [[1143.4, 3109]],
      },
      ['de-lollis', 'casal-bertone'],
    );
    expect(valid['de-lollis']).toEqual({
      meters: 1429.6,
      walkMinutes: 19,
      source: 'route',
    });
    expect(valid['casal-bertone']).toEqual({
      meters: 3885.5,
      walkMinutes: 52,
      source: 'route',
    });

    expect(parseOsrmTableResponse({ code: 'InvalidQuery' }, ['de-lollis'])).toEqual(
      {},
    );
    expect(
      parseOsrmTableResponse(
        { code: 'Ok', distances: [[null]], durations: [[null]] },
        ['de-lollis'],
      ),
    ).toEqual({});
  });

  it('calcola le distanze di fallback in linea d’aria per tutte le mense', () => {
    const fallback = computeFallbackDistances(
      CANTEEN_BY_ID['de-lollis'].coords,
      CANTEENS,
    );
    expect(Object.keys(fallback)).toHaveLength(8);
    expect(fallback['de-lollis']?.source).toBe('straight');
    expect(fallback['de-lollis']?.meters).toBe(0);
    expect(fallback['de-lollis']?.walkMinutes).toBe(1);
    expect((fallback['roma-tre']?.meters ?? 0) > 5000).toBe(true);
  });

  it('genera link Google Maps pedonali con o senza origine utente', () => {
    const dest = { lat: 41.9009, lng: 12.5154 };
    const withoutOrigin = buildWalkingDirectionsUrl(dest);
    expect(withoutOrigin).toContain('travelmode=walking');
    expect(withoutOrigin).toContain('destination=41.900900%2C12.515400');
    expect(withoutOrigin).not.toContain('origin=');

    const withOrigin = buildWalkingDirectionsUrl(dest, {
      lat: 41.9012,
      lng: 12.512,
    });
    expect(withOrigin).toContain('origin=41.901200%2C12.512000');
  });
});
