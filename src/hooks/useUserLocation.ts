/**
 * Hook condiviso per gestire la posizione dell'utente (GPS o punto scelto manualmente
 * sulla mappa) e calcolare le distanze reali a piedi verso tutte le 8 mense a Roma.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CANTEENS } from '../lib/canteens';
import {
  computeFallbackDistances,
  fetchWalkingDistances,
  type CanteenDistanceInfo,
  type GeoPoint,
} from '../lib/geo';
import type { CanteenId } from '../lib/types';

export interface UserLocation extends GeoPoint {
  accuracy?: number;
  isManual?: boolean;
}

export type GpsState =
  | 'idle'
  | 'locating'
  | 'ready'
  | 'denied'
  | 'insecure'
  | 'error';

export const PUBLIC_HTTPS_URL = 'https://gio0203c.github.io/DiSCovery/';

export function useUserLocation() {
  const [userPos, setUserPos] = useState<UserLocation | null>(null);
  const [distances, setDistances] = useState<
    Partial<Record<CanteenId, CanteenDistanceInfo>>
  >({});
  const [distancesLoading, setDistancesLoading] = useState(false);
  const [gpsState, setGpsState] = useState<GpsState>('idle');
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const osrmAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      osrmAbortRef.current?.abort();
    };
  }, []);

  // Applica subito le distanze stimate in linea d'aria e poi le aggiorna col percorso reale a piedi
  const applyLocation = useCallback((nextPos: UserLocation) => {
    setUserPos(nextPos);
    setGpsState('ready');
    setGpsMessage(null);
    setDistances(computeFallbackDistances(nextPos, CANTEENS));

    osrmAbortRef.current?.abort();
    const controller = new AbortController();
    osrmAbortRef.current = controller;
    setDistancesLoading(true);

    void fetchWalkingDistances(nextPos, CANTEENS, controller.signal).then(
      (realDistances) => {
        if (controller.signal.aborted) return;
        if (realDistances) {
          setDistances((prev) => ({ ...prev, ...realDistances }));
        }
        setDistancesLoading(false);
      },
    );
  }, []);

  // Richiede la posizione SOLO su tap esplicito dell'utente (chiamata sincrona per Safari iOS)
  const requestGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsState('error');
      setGpsMessage('Geolocalizzazione non supportata da questo browser.');
      return;
    }

    // I browser mobili (Safari iOS/Chrome) bloccano il GPS su HTTP non cifrato (IP LAN / Tailscale)
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGpsState('insecure');
      setGpsMessage(
        'Su iPhone e Android il GPS richiede HTTPS: apri la versione online sicura oppure usa "Scegli su mappa".',
      );
      return;
    }

    setGpsState('locating');
    setGpsMessage(null);

    const handleSuccess = (position: GeolocationPosition) => {
      applyLocation({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy,
        isManual: false,
      });
    };

    const handleFinalError = (err: GeolocationPositionError) => {
      if (err.code === 1) {
        setGpsState('denied');
        setGpsMessage(
          'Permesso posizione negato. Su iPhone vai in Impostazioni → Privacy e sicurezza → Localizzazione → Siti web di Safari (Chiedi), oppure usa "Scegli su mappa".',
        );
      } else if (err.code === 3) {
        setGpsState('error');
        setGpsMessage(
          'Tempo scaduto nel rilevamento GPS: riprova o imposta un punto con "Scegli su mappa".',
        );
      } else {
        setGpsState('error');
        setGpsMessage(
          'Posizione al momento non disponibile: prova "Scegli su mappa" per calcolare subito le distanze.',
        );
      }
    };

    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      (err) => {
        // Fallback automatico con precisione di rete/Wi-Fi se il GPS satellitare fallisce al chiuso
        if (err.code === 2 || err.code === 3) {
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            handleFinalError,
            {
              enableHighAccuracy: false,
              timeout: 12_000,
              maximumAge: 300_000,
            },
          );
          return;
        }
        handleFinalError(err);
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 60_000,
      },
    );
  }, [applyLocation]);

  const setManualLocation = useCallback(
    (point: GeoPoint) => {
      applyLocation({
        lat: point.lat,
        lng: point.lng,
        isManual: true,
      });
    },
    [applyLocation],
  );

  const clearLocation = useCallback(() => {
    osrmAbortRef.current?.abort();
    osrmAbortRef.current = null;
    setUserPos(null);
    setDistances({});
    setDistancesLoading(false);
    setGpsState('idle');
    setGpsMessage(null);
  }, []);

  const dismissGpsMessage = useCallback(() => {
    setGpsMessage(null);
  }, []);

  return {
    userPos,
    distances,
    distancesLoading,
    gpsState,
    gpsMessage,
    requestGpsLocation,
    setManualLocation,
    clearLocation,
    dismissGpsMessage,
  };
}
