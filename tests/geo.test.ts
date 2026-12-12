import { describe, expect, it } from 'vitest';
import { CANTEEN_BY_ID, CANTEENS } from '../src/lib/canteens';
import {
  buildWalkingDirectionsUrl,
  estimateWalkMinutes,
  formatDistance,
  haversineDistanceMeters,
} from '../src/lib/geo';

describe('coordinate mense e helper geografici', () => {
  it('include coordinate valide nell’area di Roma per tutte le 6 mense', () => {
    expect(CANTEENS).toHaveLength(6);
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
    expect(formatDistance(354)).toBe('350 m');
    expect(formatDistance(996)).toBe('1,0 km');
    expect(formatDistance(1460)).toBe('1,5 km');
  });

  it('stima i minuti a piedi in modo coerente', () => {
    expect(estimateWalkMinutes(0)).toBe(0);
    expect(estimateWalkMinutes(-10)).toBe(0);
    expect(estimateWalkMinutes(15)).toBe(1);
    expect(estimateWalkMinutes(640)).toBe(10);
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
