/**
 * Vista "Mappa": mappa interattiva di Roma (Leaflet + Esri/OpenStreetMap) con
 * stato live delle 8 mense a Roma, geolocalizzazione manuale lato client (privacy-first),
 * scelta manuale di un punto su mappa e distanze reali pedonali tramite OSRM.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  ExternalLink,
  Footprints,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Navigation,
  Satellite,
  UtensilsCrossed,
  WifiOff,
  X,
} from 'lucide-react';
import type * as LeafletNS from 'leaflet';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  PUBLIC_HTTPS_URL,
  type GpsState,
  type UserLocation,
} from '../hooks/useUserLocation';
import { CANTEENS } from '../lib/canteens';
import {
  buildWalkingDirectionsUrl,
  formatDistance,
  formatWalkDuration,
  haversineDistanceMeters,
  type CanteenDistanceInfo,
  type GeoPoint,
} from '../lib/geo';
import {
  getCanteenLiveStatus,
  type CanteenLiveStatus,
  type RomeNowParts,
} from '../lib/time';
import type {
  CanteenId,
  CanteenMetadata,
  CanteenWeekMenu,
  CurrentMenusPayload,
  MealType,
} from '../lib/types';

interface MapViewProps {
  menuPayload: CurrentMenusPayload;
  romeNow: RomeNowParts;
  selectedDayOfWeek: number;
  selectedMeal: MealType;
  favorites: CanteenId[];
  resolvedDark: boolean;
  isOffline?: boolean;
  userPos: UserLocation | null;
  distances: Partial<Record<CanteenId, CanteenDistanceInfo>>;
  distancesLoading: boolean;
  gpsState: GpsState;
  gpsMessage: string | null;
  onRequestGpsLocation: () => void;
  onSetManualLocation: (point: GeoPoint) => void;
  onClearLocation: () => void;
  onSelectCanteen: (id: CanteenId) => void;
}

interface CanteenMapEntry {
  meta: CanteenMetadata;
  weekMenu: CanteenWeekMenu | undefined;
  liveStatus: CanteenLiveStatus;
  mealAvailableOnSelectedDay: boolean;
  isFavorite: boolean;
  distanceInfo: CanteenDistanceInfo | null;
}

const ROME_CENTER: [number, number] = [41.896, 12.498];

type MapStyle = 'standard' | 'satellite' | 'clean';

// Mappa stradale OpenStreetMap ricca di verde e dettagli urbani
const STANDARD_TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// Fotografia aerea satellitare + strade e nomi di piazze/quartieri in sovraimpressione
const SATELLITE_TILES_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const SATELLITE_ROADS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';
const SATELLITE_LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
// Mappa topografica minimale (bianco/grigio freddo e verde menta)
const CLEAN_TILES_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';

const MAP_STYLE_OPTIONS: Array<{
  id: MapStyle;
  label: string;
  icon: typeof MapIcon;
}> = [
  { id: 'standard', label: 'Stradale', icon: MapIcon },
  { id: 'satellite', label: 'Satellitare', icon: Satellite },
  { id: 'clean', label: 'Pulita', icon: Layers },
];

function getPinDotHex(liveStatus: CanteenLiveStatus): string {
  if (liveStatus.kind === 'open') return '#10b981';
  if (liveStatus.kind === 'opening_soon') return '#f59e0b';
  if (liveStatus.kind === 'closed_now') return '#2563eb';
  return '#ef4444';
}

function getStatusBadgeClasses(liveStatus: CanteenLiveStatus): string {
  if (liveStatus.kind === 'open') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300';
  }
  if (liveStatus.kind === 'opening_soon') {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300';
  }
  if (liveStatus.kind === 'closed_now') {
    return 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300';
  }
  return 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300';
}

function getStatusPriority(liveStatus: CanteenLiveStatus): number {
  if (liveStatus.kind === 'open') return 0;
  if (liveStatus.kind === 'opening_soon') return 1;
  if (liveStatus.kind === 'closed_now') return 2;
  return 3;
}

export function MapView({
  menuPayload,
  romeNow,
  selectedDayOfWeek,
  selectedMeal,
  favorites,
  resolvedDark,
  isOffline = false,
  userPos,
  distances,
  distancesLoading,
  gpsState,
  gpsMessage,
  onRequestGpsLocation,
  onSetManualLocation,
  onClearLocation,
  onSelectCanteen,
}: MapViewProps) {
  const [browserOffline, setBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [mapStyle, setMapStyle] = useLocalStorage<MapStyle>(
    'discovery:map-style',
    'standard',
  );
  const [pickOnMapMode, setPickOnMapMode] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [sortMode, setSortMode] = useState<'status' | 'nearest'>(
    userPos ? 'nearest' : 'status',
  );
  const [selectedId, setSelectedId] = useState<CanteenId | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [tileError, setTileError] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.Layer | null>(null);
  const markersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const userLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const cardRefs = useRef<Partial<Record<CanteenId, HTMLDivElement | null>>>({});

  const pickOnMapRef = useRef(pickOnMapMode);
  pickOnMapRef.current = pickOnMapMode;
  const onSetManualRef = useRef(onSetManualLocation);
  onSetManualRef.current = onSetManualLocation;
  const prevUserPosKeyRef = useRef<string | null>(null);

  // Calcoliamo stato live e distanza (pedonale reale o stima offline) per tutte le mense
  const entries = useMemo<CanteenMapEntry[]>(() => {
    const base = CANTEENS.map((meta) => {
      const weekMenu = menuPayload.canteens[meta.id];
      const liveStatus: CanteenLiveStatus = weekMenu
        ? getCanteenLiveStatus(weekMenu, romeNow)
        : { kind: 'closed_today', label: 'Non disponibile' };
      const dayMenu = weekMenu?.days.find(
        (d) => d.dayOfWeek === selectedDayOfWeek,
      );
      const mealAvailableOnSelectedDay = Boolean(
        dayMenu?.meals[selectedMeal]?.available,
      );
      const distanceInfo = distances[meta.id] ?? null;

      return {
        meta,
        weekMenu,
        liveStatus,
        mealAvailableOnSelectedDay,
        isFavorite: favorites.includes(meta.id),
        distanceInfo,
      };
    }).filter((entry) => {
      if (!onlyOpenNow) return true;
      return (
        entry.liveStatus.kind === 'open' ||
        entry.liveStatus.kind === 'opening_soon'
      );
    });

    base.sort((a, b) => {
      if (sortMode === 'nearest' && a.distanceInfo && b.distanceInfo) {
        return a.distanceInfo.meters - b.distanceInfo.meters;
      }
      // Le sedi secondarie restano in fondo all'elenco di default salvo aggiunta ai preferiti
      const aSec = Boolean(a.meta.secondary) && !a.isFavorite;
      const bSec = Boolean(b.meta.secondary) && !b.isFavorite;
      if (aSec !== bSec) return aSec ? 1 : -1;
      const prioDiff =
        getStatusPriority(a.liveStatus) - getStatusPriority(b.liveStatus);
      if (prioDiff !== 0) return prioDiff;
      if (a.distanceInfo && b.distanceInfo) {
        return a.distanceInfo.meters - b.distanceInfo.meters;
      }
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return 0;
    });

    return base;
  }, [
    menuPayload,
    romeNow,
    selectedDayOfWeek,
    selectedMeal,
    favorites,
    distances,
    onlyOpenNow,
    sortMode,
  ]);

  const anyRouteDistance = useMemo(
    () => entries.some((e) => e.distanceInfo?.source === 'route'),
    [entries],
  );

  // Identifica la mensa più vicina in assoluto tra quelle visibili
  const nearestCanteenId = useMemo<CanteenId | null>(() => {
    if (!userPos || entries.length === 0) return null;
    let best: CanteenMapEntry | null = null;
    for (const item of entries) {
      if (!item.distanceInfo) continue;
      if (
        !best ||
        (best.distanceInfo?.meters ?? Infinity) > item.distanceInfo.meters
      ) {
        best = item;
      }
    }
    return best?.meta.id ?? null;
  }, [userPos, entries]);

  // Inizializzazione sicura di Leaflet (gestisce React StrictMode senza doppi container)
  useEffect(() => {
    let cancelled = false;
    let resizeTimer: number | undefined;

    async function initMap() {
      const container = mapContainerRef.current;
      if (!container) return;

      const [leafletModule] = await Promise.all([
        import('leaflet'),
        import('leaflet/dist/leaflet.css'),
      ]);
      if (cancelled || !mapContainerRef.current) return;

      const L = (
        'default' in leafletModule && leafletModule.default
          ? leafletModule.default
          : leafletModule
      ) as typeof LeafletNS;

      leafletRef.current = L;

      const map = L.map(mapContainerRef.current, {
        center: ROME_CENTER,
        zoom: 12,
        zoomControl: false,
        attributionControl: true,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);
      map.attributionControl.setPrefix('');

      const markersLayer = L.layerGroup().addTo(map);
      const userLayer = L.layerGroup().addTo(map);

      // Consente di toccare un punto sulla mappa quando "Scegli su mappa" è attivo
      map.on('click', (e: LeafletNS.LeafletMouseEvent) => {
        if (!pickOnMapRef.current) return;
        onSetManualRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
        setPickOnMapMode(false);
        setSortMode('nearest');
      });

      mapRef.current = map;
      markersLayerRef.current = markersLayer;
      userLayerRef.current = userLayer;

      // Inquadra subito tutte le mense dentro il riquadro con margine per le label
      const initialBounds = L.latLngBounds(
        CANTEENS.map((c) => [c.coords.lat, c.coords.lng] as [number, number]),
      );
      map.fitBounds(initialBounds, {
        paddingTopLeft: [46, 36],
        paddingBottomRight: [46, 36],
        maxZoom: 13,
      });

      resizeTimer = window.setTimeout(() => {
        if (!cancelled && !prevUserPosKeyRef.current) {
          map.invalidateSize();
          map.fitBounds(initialBounds, {
            paddingTopLeft: [46, 36],
            paddingBottomRight: [46, 36],
            maxZoom: 13,
          });
        }
      }, 150);

      setMapReady(true);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      setMapReady(false);
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Quando arriva una nuova posizione utente (GPS o pin manuale), ordina per vicinanza e inquadra la mensa più vicina
  useEffect(() => {
    const key = userPos
      ? `${userPos.lat.toFixed(6)},${userPos.lng.toFixed(6)}`
      : null;
    if (!userPos || !key) {
      prevUserPosKeyRef.current = null;
      return;
    }
    if (!mapReady || key === prevUserPosKeyRef.current) return;
    prevUserPosKeyRef.current = key;

    setSortMode('nearest');
    const closest = [...CANTEENS].sort(
      (a, b) =>
        haversineDistanceMeters(userPos, a.coords) -
        haversineDistanceMeters(userPos, b.coords),
    )[0];
    if (closest) {
      setSelectedId(closest.id);
      const map = mapRef.current;
      const L = leafletRef.current;
      if (map && L) {
        const bounds = L.latLngBounds([
          [userPos.lat, userPos.lng],
          [closest.coords.lat, closest.coords.lng],
        ]);
        map.fitBounds(bounds, {
          padding: [48, 48],
          maxZoom: 15,
          animate: true,
        });
      }
    }
  }, [userPos, mapReady]);

  // Aggiorna dinamicamente i layer della mappa al cambio tra Stradale, Satellitare e Pulita
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    setTileError(false);
    let nextLayer: LeafletNS.Layer;

    if (mapStyle === 'satellite') {
      const imagery = L.tileLayer(SATELLITE_TILES_URL, {
        maxZoom: 19,
        attribution: '&copy; Esri, Maxar, Earthstar Geographics',
      });
      const roads = L.tileLayer(SATELLITE_ROADS_URL, {
        maxZoom: 19,
        opacity: 0.72,
      });
      const labels = L.tileLayer(SATELLITE_LABELS_URL, {
        maxZoom: 19,
      });
      imagery.on('tileerror', () => {
        setTileError(true);
      });
      nextLayer = L.layerGroup([imagery, roads, labels]);
    } else if (mapStyle === 'clean') {
      const cleanLayer = L.tileLayer(CLEAN_TILES_URL, {
        maxZoom: 19,
        attribution: '&copy; Esri, OpenStreetMap contributors',
      });
      cleanLayer.on('tileerror', () => {
        setTileError(true);
      });
      nextLayer = cleanLayer;
    } else {
      const standardLayer = L.tileLayer(STANDARD_TILES_URL, {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      });
      standardLayer.on('tileerror', () => {
        setTileError(true);
      });
      nextLayer = standardLayer;
    }

    nextLayer.addTo(map);
    tileLayerRef.current = nextLayer;
  }, [mapReady, mapStyle]);

  // Centra la mappa su tutti i marker visibili (e sull'eventuale posizione utente)
  const fitAllMarkers = useCallback(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    const points: [number, number][] = entries.map((e) => [
      e.meta.coords.lat,
      e.meta.coords.lng,
    ]);
    if (userPos) {
      points.push([userPos.lat, userPos.lng]);
    }
    if (points.length === 0) {
      map.setView(ROME_CENTER, 12, { animate: true });
      return;
    }
    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [42, 42], maxZoom: 14, animate: true });
  }, [entries, userPos]);

  // Disegna e aggiorna i marker delle mense sulla mappa
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    const markersLayer = markersLayerRef.current;
    if (!mapReady || !map || !L || !markersLayer) return;

    markersLayer.clearLayers();

    for (const entry of entries) {
      const { meta, liveStatus, distanceInfo } = entry;
      const isSelected = selectedId === meta.id;
      const dotHex = getPinDotHex(liveStatus);
      const distBadge = distanceInfo
        ? `<span class="discovery-pin-dist">${formatDistance(distanceInfo.meters)}</span>`
        : '';

      const html = `
        <div class="discovery-map-pin ${isSelected ? 'discovery-map-pin-selected' : ''}">
          <span class="discovery-pin-dot" style="background:${dotHex}"></span>
          <span class="discovery-pin-label">${meta.shortName}</span>
          ${distBadge}
        </div>
      `;

      const icon = L.divIcon({
        className: 'discovery-pin-host',
        html,
        iconSize: [0, 0],
        iconAnchor: [0, 14],
      });

      const marker = L.marker([meta.coords.lat, meta.coords.lng], {
        icon,
        title: `${meta.shortName} — ${liveStatus.label}`,
        zIndexOffset: isSelected ? 500 : meta.id === nearestCanteenId ? 250 : 0,
      });

      marker.on('click', () => {
        if (pickOnMapRef.current) return;
        setSelectedId(meta.id);
        map.panTo([meta.coords.lat, meta.coords.lng], { animate: true });
        cardRefs.current[meta.id]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      });

      marker.addTo(markersLayer);
    }
  }, [mapReady, entries, selectedId, nearestCanteenId]);

  // Disegna il cursore blu e il raggio di precisione quando il GPS o pin manuale è attivo
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    const userLayer = userLayerRef.current;
    if (!mapReady || !map || !L || !userLayer) return;

    userLayer.clearLayers();
    if (!userPos) return;

    L.circle([userPos.lat, userPos.lng], {
      radius: userPos.accuracy
        ? Math.min(Math.max(userPos.accuracy, 25), 250)
        : 35,
      color: '#2563eb',
      weight: 1.5,
      fillColor: '#3b82f6',
      fillOpacity: 0.16,
    }).addTo(userLayer);

    const userIcon = L.divIcon({
      className: 'discovery-pin-host',
      html: `<div class="discovery-user-dot" title="${userPos.isManual ? 'Punto scelto su mappa' : 'La tua posizione'}"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    L.marker([userPos.lat, userPos.lng], {
      icon: userIcon,
      zIndexOffset: 700,
    }).addTo(userLayer);
  }, [mapReady, userPos]);

  // Sincronizza in tempo reale lo stato offline/online del browser
  useEffect(() => {
    const goOnline = () => setBrowserOffline(false);
    const goOffline = () => setBrowserOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const focusCanteenOnMap = (canteen: CanteenMetadata) => {
    setSelectedId(canteen.id);
    const map = mapRef.current;
    if (map) {
      map.setView(
        [canteen.coords.lat, canteen.coords.lng],
        Math.max(map.getZoom(), 14),
        { animate: true },
      );
    }
  };

  return (
    <div className="space-y-3">
      {/* Barra controlli mappa + geolocalizzazione + punto manuale */}
      <section className="glass-card space-y-2.5 rounded-3xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPickOnMapMode(false);
              onRequestGpsLocation();
            }}
            disabled={gpsState === 'locating'}
            className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-blue-600 px-3 py-2.5 text-[13px] font-bold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-60"
          >
            <LocateFixed
              className={`h-4 w-4 shrink-0 ${gpsState === 'locating' ? 'animate-spin' : ''}`}
            />
            <span>
              {gpsState === 'locating'
                ? 'Rilevamento...'
                : userPos && !userPos.isManual
                  ? 'Aggiorna GPS'
                  : 'Usa la mia posizione'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPickOnMapMode((v) => !v)}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border px-3 py-2.5 text-[13px] font-bold transition ${
              pickOnMapMode
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5 shrink-0" />
            <span>{pickOnMapMode ? 'Tocca la mappa' : 'Scegli su mappa'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyOpenNow((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
              onlyOpenNow
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                onlyOpenNow ? 'bg-white' : 'bg-emerald-500'
              }`}
            />
            Solo aperte
          </button>

          <button
            type="button"
            onClick={fitAllMarkers}
            title="Mostra tutte le mense"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Tutte</span>
          </button>

          {userPos && (
            <div className="ml-auto flex items-center gap-1.5">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setSortMode('nearest')}
                  className={`rounded-lg px-2 py-1 transition ${
                    sortMode === 'nearest'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Più vicine
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('status')}
                  className={`rounded-lg px-2 py-1 transition ${
                    sortMode === 'status'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Aperte
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPickOnMapMode(false);
                  setSortMode('status');
                  onClearLocation();
                }}
                aria-label="Rimuovi posizione"
                title="Rimuovi posizione"
                className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {pickOnMapMode && (
          <p className="rounded-2xl border border-blue-200 bg-blue-50/90 px-3 py-2 text-xs font-semibold text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-200">
            Tocca un punto qualsiasi sulla mappa per impostare la tua posizione e calcolare le distanze reali a piedi.
          </p>
        )}

        {gpsMessage && (
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/95 px-3 py-2.5 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <p>{gpsMessage}</p>
            <div className="flex flex-wrap items-center gap-2">
              {gpsState === 'insecure' && (
                <a
                  href={PUBLIC_HTTPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-700 px-2.5 py-1.5 text-[11px] font-bold text-white"
                >
                  Apri versione HTTPS
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setPickOnMapMode(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                <Crosshair className="h-3 w-3" />
                Scegli punto su mappa
              </button>
            </div>
          </div>
        )}

        {(isOffline || browserOffline || tileError) && (
          <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              Le tessere della mappa richiedono la rete: l&apos;elenco delle
              mense e i dati salvati restano comunque consultabili.
            </span>
          </div>
        )}
      </section>

      {/* Container mappa interattiva isolato su z-0 per non sovrapporsi ad header e dock */}
      <div
        className={`glass-card relative z-0 isolate overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-2xs dark:border-slate-800 dark:bg-slate-900 ${
          pickOnMapMode ? 'cursor-crosshair' : ''
        } ${resolvedDark && mapStyle !== 'satellite' ? 'discovery-map-dark-tiles' : ''}`}
      >
        {/* Selettore stile mappa sopra la canvas così resta sempre accessibile senza coprire i pin */}
        <div
          role="tablist"
          aria-label="Stile della mappa"
          className="grid grid-cols-3 gap-1 border-b border-slate-200/80 bg-white/95 p-1.5 dark:border-slate-800 dark:bg-[#111827]/95"
        >
          {MAP_STYLE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = mapStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMapStyle(opt.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div
          ref={mapContainerRef}
          aria-label="Mappa delle mense DiSCo a Roma"
          className="h-[310px] w-full sm:h-[360px]"
        />
        {/* Legenda compatta fuori dall'area dei pin così nessuna etichetta viene coperta */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white/90 px-3.5 py-2 text-[11px] font-bold text-slate-700 dark:border-slate-800 dark:bg-[#111827]/90 dark:text-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Aperta
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              A breve
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              Più tardi
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              Chiusa
            </span>
          </div>
          <span className="text-[10px] font-semibold text-slate-400">
            {pickOnMapMode ? 'Tocca un punto' : 'Tocca un pin'}
          </span>
        </div>
      </div>

      {/* Elenco mense ordinate per distanza o apertura */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            {userPos && sortMode === 'nearest'
              ? 'Ordinate per vicinanza'
              : 'Mense DiSCo a Roma'}
          </span>
          <span className="text-[11px] normal-case tracking-normal">
            {userPos
              ? distancesLoading
                ? 'Calcolo percorsi...'
                : anyRouteDistance
                  ? 'Distanza reale a piedi'
                  : 'Stima in linea d’aria'
              : `${entries.length} sedi`}
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="glass-card rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-[#111827]">
            <MapPin className="mx-auto mb-2 h-7 w-7 text-slate-400" />
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">
              Nessuna mensa aperta in questo momento
            </p>
            <button
              type="button"
              onClick={() => setOnlyOpenNow(false)}
              className="mt-3 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white"
            >
              Mostra tutte le mense
            </button>
          </div>
        ) : (
          entries.map((entry) => {
            const {
              meta,
              liveStatus,
              distanceInfo,
              mealAvailableOnSelectedDay,
            } = entry;
            const isSelected = selectedId === meta.id;
            const isNearest = nearestCanteenId === meta.id;
            const directionsUrl = buildWalkingDirectionsUrl(
              meta.coords,
              userPos,
            );

            return (
              <div
                key={meta.id}
                ref={(el) => {
                  cardRefs.current[meta.id] = el;
                }}
                className={`glass-card rounded-3xl border bg-white p-4 shadow-2xs transition dark:bg-[#111827] ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-500/25 dark:border-blue-400'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => focusCanteenOnMap(meta)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {meta.shortName}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${getStatusBadgeClasses(
                          liveStatus,
                        )}`}
                      >
                        {liveStatus.label}
                      </span>
                      {isNearest && (
                        <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          Più vicina
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      {meta.address} · {meta.area}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {liveStatus.detail ?? meta.defaultHoursSummary}
                      {!mealAvailableOnSelectedDay &&
                        ` · Non attiva a ${selectedMeal}`}
                    </p>
                  </button>

                  {distanceInfo && (
                    <div className="shrink-0 rounded-2xl bg-blue-50 px-3 py-1.5 text-right dark:bg-blue-950/60">
                      <p className="text-sm font-extrabold text-blue-700 dark:text-blue-300">
                        {formatDistance(distanceInfo.meters)}
                      </p>
                      <p className="inline-flex items-center justify-end gap-0.5 text-[11px] font-semibold text-blue-600/90 dark:text-blue-300/80">
                        <Footprints className="h-3 w-3" />
                        {formatWalkDuration(distanceInfo.walkMinutes)}
                        {distanceInfo.source === 'straight' ? ' stima' : ' a piedi'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCanteen(meta.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition active:scale-[0.98]"
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    Vedi menù
                  </button>
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <Navigation className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    Indicazioni
                  </a>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
