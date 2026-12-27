import { useEffect, useState, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Play, Square, Sun, Radio, Crosshair } from 'lucide-react';
import { Card, PageHeader, Button, ErrorBanner, EmptyState, Call112Button } from '../shared/components/UI';
import { CITY_CENTER } from '../shared/constants';
import { STRINGS } from '../shared/strings';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

const ambIcon = L.divIcon({
  className: '',
  html: `<div class="ambulance-marker" style="width:20px;height:20px;border-radius:50%;background:#C02E34;border:3px solid #fff;"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function DriverMapAutoCenter({ corridorId, routeLatLngs, recenterTick }) {
  const map = useMap();
  useEffect(() => {
    if (!routeLatLngs || routeLatLngs.length === 0) return;
    const t = setTimeout(() => {
      map.invalidateSize();
      if (routeLatLngs.length > 1) {
        map.fitBounds(L.latLngBounds(routeLatLngs), { padding: [36, 36], maxZoom: 15, animate: true });
      } else {
        map.setView(routeLatLngs[0], 14, { animate: true });
      }
    }, 80);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, corridorId, recenterTick]);
  return null;
}

export default function DriverModePage() {
  const { user, setAuthModalOpen } = useAuth();
  const [corridors, setCorridors] = useState([]);
  const [selected, setSelected] = useState(null);
  const [wakeActive, setWakeActive] = useState(false);
  const [lastPing, setLastPing] = useState(null);
  const [alertedCount, setAlertedCount] = useState(0);
  const [recenterTick, setRecenterTick] = useState(0);
  const [error, setError] = useState('');
  const wakeLockRef = useRef(null);
  const pingTimerRef = useRef(null);

  const loadCorridors = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get('/api/corridors');
      const list = data.corridors || [];
      setCorridors(list);
      if (!selected && list.length > 0) {
        setSelected(list[0]);
        setAlertedCount(list[0].alertedCount || 0);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load corridors.');
    }
  }, [user, selected]);

  useEffect(() => {
    document.title = 'Driver Mode | CityEase';
    loadCorridors();
  }, [loadCorridors]);

  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        setWakeActive(true);
        wakeLockRef.current.addEventListener('release', () => setWakeActive(false));
      }
    } catch {
      setWakeActive(false);
    }
  };

  const releaseWakeLock = () => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
    setWakeActive(false);
  };

  const stopPinging = () => {
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopPinging();
      releaseWakeLock();
    };
  }, []);

  const sendLocationPing = async (corridorId) => {
    const fallback = selected?.currentLocation?.coordinates || [CITY_CENTER.lng, CITY_CENTER.lat];
    const send = async (lat, lng, speed) => {
      try {
        const { data } = await api.post(`/api/corridors/${corridorId}/location`, { lat, lng, speed });
        setLastPing(new Date().toLocaleTimeString());
        setAlertedCount(data.alertedCount || 0);
        setSelected((prev) =>
          prev
            ? {
                ...prev,
                status: data.status,
                currentLocation: { type: 'Point', coordinates: [lng, lat] },
              }
            : prev
        );
        if (data.autoEnded) {
          stopPinging();
          releaseWakeLock();
        }
      } catch (err) {
        setError(err.response?.data?.error || 'GPS ping failed.');
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => send(pos.coords.latitude, pos.coords.longitude, pos.coords.speed ?? 11.1),
        () => send(fallback[1], fallback[0], 11.1),
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      send(fallback[1], fallback[0], 11.1);
    }
  };

  const handleStart = async () => {
    if (!selected) return;
    setError('');
    try {
      await api.patch(`/api/corridors/${selected._id}`, { status: 'active' });
      setSelected((prev) => ({ ...prev, status: 'active' }));
      await requestWakeLock();
      sendLocationPing(selected._id);
      stopPinging();
      pingTimerRef.current = setInterval(() => sendLocationPing(selected._id), 10000);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start corridor.');
    }
  };

  const handleEnd = async () => {
    if (!selected) return;
    stopPinging();
    releaseWakeLock();
    try {
      await api.patch(`/api/corridors/${selected._id}`, { status: 'ended' });
      setSelected((prev) => ({ ...prev, status: 'ended' }));
    } catch (err) {
      setError(err.response?.data?.error || 'Could not end corridor.');
    }
  };

  if (!user || !['ambulance_driver', 'super_admin', 'dispatcher'].includes(user.role)) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Transit" title="Driver Mode" />
        <EmptyState
          icon={Radio}
          title="Ambulance Driver Access Required"
          description="Sign in with an ambulance driver or dispatcher account to operate corridors."
          action={<Button onClick={() => setAuthModalOpen(true)}>Sign In</Button>}
        />
      </div>
    );
  }

  const routeLatLngs = (selected?.route?.coordinates || []).map(([lng, lat]) => [lat, lng]);
  const ambPos = selected?.currentLocation?.coordinates
    ? [selected.currentLocation.coordinates[1], selected.currentLocation.coordinates[0]]
    : routeLatLngs[0] || [CITY_CENTER.lat, CITY_CENTER.lng];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Live Dispatch"
        title="Driver Mode"
        description="Location sent every 10 s while active."
        backTo="/corridor"
        backLabel="Back to Green Corridor"
        action={<Call112Button compact />}
      />

      <ErrorBanner message={error} />

      {corridors.length === 0 ? (
        <EmptyState
          icon={Radio}
          title="No corridor assigned"
          description="Wait for a dispatcher to assign an ambulance corridor to your account."
        />
      ) : (
        <>
          <Card className="p-4 space-y-1.5">
            <label htmlFor="driver-corridor-select" className="block text-xs font-semibold text-muted">
              Assigned Corridor
            </label>
            <select
              id="driver-corridor-select"
              value={selected?._id || ''}
              onChange={(e) => {
                const c = corridors.find((x) => x._id === e.target.value);
                setSelected(c);
                setAlertedCount(c?.alertedCount || 0);
              }}
              className="control-input"
            >
              {corridors.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.status})
                </option>
              ))}
            </select>
          </Card>

          <div className="relative rounded-2xl overflow-hidden border border-border-strong/60 shadow-[0_1px_2px_rgba(20,23,29,0.04)] h-64">
            <button
              type="button"
              onClick={() => setRecenterTick((t) => t + 1)}
              aria-label="Recenter map on corridor route"
              className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white border border-border-strong/60 shadow-sm text-xs font-semibold text-primary cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
              Recenter
            </button>
            <MapContainer center={ambPos} zoom={14} style={{ height: '100%', width: '100%' }}>
              <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <DriverMapAutoCenter
                corridorId={selected?._id}
                routeLatLngs={routeLatLngs}
                recenterTick={recenterTick}
              />
              {routeLatLngs.length > 1 && <Polyline positions={routeLatLngs} color="#0E7C6B" weight={5} />}
              {routeLatLngs.length > 0 && (
                <CircleMarker
                  center={routeLatLngs[0]}
                  radius={7}
                  pathOptions={{ color: '#162B44', fillColor: '#fff', fillOpacity: 1 }}
                />
              )}
              {routeLatLngs.length > 1 && (
                <CircleMarker
                  center={routeLatLngs[routeLatLngs.length - 1]}
                  radius={8}
                  pathOptions={{ color: '#0E7C6B', fillColor: '#0E7C6B', fillOpacity: 1 }}
                />
              )}
              <Marker position={ambPos} icon={ambIcon} />
            </MapContainer>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <Card className="p-3.5">
              <div className="text-[11px] font-mono text-muted uppercase">Status</div>
              <div className="text-sm font-bold text-primary capitalize mt-0.5">
                {selected?.status?.replace('_', ' ')}
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="text-[11px] font-mono text-muted uppercase">Alerted</div>
              <div className="text-sm font-bold text-accent-text tabular-nums mt-0.5">
                {alertedCount}
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="text-[11px] font-mono text-muted uppercase">Wake Lock</div>
              <div className="text-sm font-bold text-text inline-flex items-center justify-center gap-1 mt-0.5">
                <Sun
                  className={`w-3.5 h-3.5 ${wakeActive ? 'text-[#D68F0B]' : 'text-[#8A877E]'}`}
                  aria-hidden="true"
                />
                {wakeActive ? 'On' : 'Off'}
              </div>
            </Card>
          </div>

          {lastPing && (
            <p className="text-xs font-mono tabular-nums text-center text-muted m-0">
              Last GPS ping sent at {lastPing}
            </p>
          )}

          <div className="flex gap-3">
            {selected?.status !== 'active' ? (
              <Button variant="accent" size="lg" className="flex-1" onClick={handleStart}>
                <Play className="w-5 h-5" aria-hidden="true" />
                Start Corridor
              </Button>
            ) : (
              <Button variant="emergency" size="lg" className="flex-1" onClick={handleEnd}>
                <Square className="w-5 h-5" aria-hidden="true" />
                End Corridor
              </Button>
            )}
          </div>
        </>
      )}

      <p className="text-[11.5px] text-muted leading-relaxed m-0">{STRINGS.pwaLimits.body}</p>
    </div>
  );
}
