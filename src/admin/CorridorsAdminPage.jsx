import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Polyline, Polygon, Marker, Circle, CircleMarker, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Play, Square, Plus, Ambulance, Radio, MapPin, Crosshair, Trash2 } from 'lucide-react';
import { Card, Button, ErrorBanner, NativeDialog } from '../shared/components/UI';
import MapPlaceSearch from '../shared/components/MapPlaceSearch';
import { CITY_CENTER } from '../shared/constants';
import { useSocket } from '../context/SocketContext';
import api from '../api/client';

const ambIcon = L.divIcon({
  className: '',
  html: `<div class="ambulance-marker" style="width:20px;height:20px;border-radius:50%;background:#D64045;border:3px solid #fff;"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const originPinIcon = L.divIcon({
  className: '',
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#0B3D5C;border:3px solid #fff;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.3);">A</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const destPinIcon = L.divIcon({
  className: '',
  html: `<div style="width:28px;height:28px;border-radius:50%;background:#0F9D8A;border:3px solid #fff;color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.3);">B</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function MapResizeFix({ trigger }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(t);
  }, [map, trigger]);
  return null;
}

function MainMapAutoCenter({ corridorId, routeLatLngs, recenterTick }) {
  const map = useMap();

  useEffect(() => {
    if (!routeLatLngs || routeLatLngs.length === 0) return;
    const t = setTimeout(() => {
      map.invalidateSize();
      if (routeLatLngs.length > 1) {
        const bounds = L.latLngBounds(routeLatLngs);
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
      } else {
        map.setView(routeLatLngs[0], 14, { animate: true });
      }
    }, 80);
    return () => clearTimeout(t);
    // Only auto-fit when corridor selection changes or user explicitly taps Recenter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, corridorId, recenterTick]);

  return null;
}

function FitRouteBounds({ originLat, originLng, destLat, destLng }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.latLngBounds(
      [Number(originLat), Number(originLng)],
      [Number(destLat), Number(destLng)]
    );
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
  }, [map, originLat, originLng, destLat, destLng]);
  return null;
}

function CorridorPinPicker({
  activePin,
  originLat,
  originLng,
  destLat,
  destLng,
  onPickOrigin,
  onPickDest,
  previewRoute,
  dialogOpen,
  livePos,
}) {
  const originRef = useRef(null);
  const destRef = useRef(null);

  function ClickHandler() {
    useMapEvents({
      click(e) {
        const la = Number(e.latlng.lat.toFixed(6));
        const ln = Number(e.latlng.lng.toFixed(6));
        if (activePin === 'origin') onPickOrigin(la, ln);
        else onPickDest(la, ln);
      },
    });
    return null;
  }

  const originHandlers = useMemo(
    () => ({
      dragend() {
        const m = originRef.current;
        if (m) {
          const p = m.getLatLng();
          onPickOrigin(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
        }
      },
    }),
    [onPickOrigin]
  );

  const destHandlers = useMemo(
    () => ({
      dragend() {
        const m = destRef.current;
        if (m) {
          const p = m.getLatLng();
          onPickDest(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
        }
      },
    }),
    [onPickDest]
  );

  const centerLat = (Number(originLat) + Number(destLat)) / 2;
  const centerLng = (Number(originLng) + Number(destLng)) / 2;
  const previewLatLngs = (previewRoute?.coordinates || []).map(([lng, lat]) => [lat, lng]);

  return (
    <div className="rounded-lg overflow-hidden border border-[#CBD5E1] h-64">
      <MapContainer center={[centerLat, centerLng]} zoom={12} style={{ height: '100%', width: '100%' }}>
        <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapResizeFix trigger={dialogOpen} />
        <FitRouteBounds originLat={originLat} originLng={originLng} destLat={destLat} destLng={destLng} />
        <ClickHandler />
        {livePos && (
          <>
            <Circle
              center={[livePos.lat, livePos.lng]}
              radius={livePos.accuracy}
              pathOptions={{ color: '#2563EB', fillColor: '#3B82F6', fillOpacity: 0.14, weight: 1 }}
            />
            <CircleMarker
              center={[livePos.lat, livePos.lng]}
              radius={6}
              pathOptions={{ color: '#FFFFFF', fillColor: '#2563EB', fillOpacity: 1, weight: 2 }}
            >
              <Popup>Your live location</Popup>
            </CircleMarker>
          </>
        )}
        {previewLatLngs.length > 1 && <Polyline positions={previewLatLngs} color="#0F9D8A" weight={4} opacity={0.85} />}
        <Marker
          position={[Number(originLat), Number(originLng)]}
          icon={originPinIcon}
          draggable
          ref={originRef}
          eventHandlers={originHandlers}
        >
          <Popup>Origin (A) — Drag to adjust</Popup>
        </Marker>
        <Marker
          position={[Number(destLat), Number(destLng)]}
          icon={destPinIcon}
          draggable
          ref={destRef}
          eventHandlers={destHandlers}
        >
          <Popup>Destination (B) — Drag to adjust</Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}

export default function CorridorsAdminPage() {
  const { socket } = useSocket();
  const [corridors, setCorridors] = useState([]);
  const [selected, setSelected] = useState(null);
  const [simUsers, setSimUsers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('Emergency Transfer AMB-109');
  const [originLabel, setOriginLabel] = useState('Origin Hospital');
  const [destLabel, setDestLabel] = useState('Destination Trauma Center');
  const [originLat, setOriginLat] = useState(Number((CITY_CENTER.lat - 0.015).toFixed(6)));
  const [originLng, setOriginLng] = useState(Number((CITY_CENTER.lng - 0.02).toFixed(6)));
  const [destLat, setDestLat] = useState(Number((CITY_CENTER.lat + 0.015).toFixed(6)));
  const [destLng, setDestLng] = useState(Number((CITY_CENTER.lng + 0.02).toFixed(6)));
  const [activePin, setActivePin] = useState('origin'); // 'origin' | 'dest'
  const [routes, setRoutes] = useState([]);
  const [pickedRouteIdx, setPickedRouteIdx] = useState(0);
  const [driverId, setDriverId] = useState('');
  const [livePos, setLivePos] = useState(null);
  const [recenterTick, setRecenterTick] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) return undefined;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setLivePos({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.min(pos.coords.accuracy || 30, 250),
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const load = useCallback(async () => {
    try {
      const [cRes, uRes, dRes] = await Promise.all([
        api.get('/api/corridors'),
        api.get('/api/admin/simulated-users'),
        api.get('/api/corridors/drivers'),
      ]);
      const list = cRes.data.corridors || [];
      setCorridors(list);
      setSimUsers(uRes.data.users || []);
      setDrivers(dRes.data.drivers || []);
      if (!selected && list.length > 0) setSelected(list[0]);
      else if (selected) {
        const fresh = list.find((x) => x._id === selected._id);
        if (fresh) setSelected(fresh);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load corridors.');
    }
  }, [selected]);

  useEffect(() => {
    document.title = 'Green Corridors | CityEase Admin';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onLoc = (snap) => {
      setCorridors((prev) =>
        prev.map((c) =>
          c._id === snap.corridorId
            ? { ...c, ...snap, alertedCount: snap.alertedCount }
            : c
        )
      );
      setSelected((prev) =>
        prev && prev._id === snap.corridorId
          ? { ...prev, ...snap, alertedCount: snap.alertedCount }
          : prev
      );
    };
    const onUpd = (u) => {
      setCorridors((prev) =>
        prev.map((c) => (c._id === u.corridorId ? { ...c, status: u.status, alertedCount: u.alertedCount ?? c.alertedCount } : c))
      );
      setSelected((prev) =>
        prev && prev._id === u.corridorId ? { ...prev, status: u.status, alertedCount: u.alertedCount ?? prev.alertedCount } : prev
      );
    };
    const onDel = ({ corridorId }) => {
      setCorridors((prev) => prev.filter((c) => c._id !== corridorId));
      setSelected((prev) => (prev && prev._id === corridorId ? null : prev));
    };
    socket.on('corridor:location', onLoc);
    socket.on('corridor:updated', onUpd);
    socket.on('corridor:deleted', onDel);
    return () => {
      socket.off('corridor:location', onLoc);
      socket.off('corridor:updated', onUpd);
      socket.off('corridor:deleted', onDel);
    };
  }, [socket]);

  const fetchRoutesFor = useCallback(async (oLat, oLng, dLat, dLng) => {
    setError('');
    try {
      const { data } = await api.post('/api/corridors/routes', {
        origin: { lat: Number(oLat), lng: Number(oLng) },
        destination: { lat: Number(dLat), lng: Number(dLng) },
      });
      setRoutes(data.routes || []);
      setPickedRouteIdx(0);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not compute routes.');
    }
  }, []);

  const handleFetchRoutes = () => fetchRoutesFor(originLat, originLng, destLat, destLng);

  const handlePickOrigin = useCallback(
    (la, ln) => {
      setOriginLat(la);
      setOriginLng(ln);
      fetchRoutesFor(la, ln, destLat, destLng);
    },
    [destLat, destLng, fetchRoutesFor]
  );

  const handlePickDest = useCallback(
    (la, ln) => {
      setDestLat(la);
      setDestLng(ln);
      fetchRoutesFor(originLat, originLng, la, ln);
    },
    [originLat, originLng, fetchRoutesFor]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const chosen = routes[pickedRouteIdx];
      const { data } = await api.post('/api/corridors', {
        name,
        origin: { label: originLabel || 'Origin Hospital', lat: Number(originLat), lng: Number(originLng) },
        destination: { label: destLabel || 'Destination Trauma Center', lat: Number(destLat), lng: Number(destLng) },
        route: chosen?.geometry,
        distanceMeters: chosen?.distanceMeters,
        estimatedDurationSeconds: chosen?.durationSeconds,
        driverId: driverId || null,
      });
      setCreateOpen(false);
      setSelected(data.corridor);
      setMsg('Corridor created.');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create corridor.');
    }
  };

  const handleSimulate = async (id) => {
    setError('');
    setMsg('');
    try {
      await api.post(`/api/corridors/${id}/simulate`);
      setMsg('Simulation running — watch the ambulance alert only citizens ahead along the route!');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start simulation.');
    }
  };

  const handleEnd = async (id) => {
    try {
      await api.patch(`/api/corridors/${id}`, { status: 'ended' });
      setMsg('Corridor ended.');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not end corridor.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setMsg('');
    try {
      await api.delete(`/api/corridors/${deleteTarget._id}`);
      const remaining = corridors.filter((c) => c._id !== deleteTarget._id);
      setCorridors(remaining);
      setSelected((prev) => (prev && prev._id === deleteTarget._id ? remaining[0] || null : prev));
      setMsg(`Deleted corridor "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete corridor.');
    } finally {
      setDeleting(false);
    }
  };

  const routeLatLngs = (selected?.route?.coordinates || []).map(([lng, lat]) => [lat, lng]);
  const zoneLatLngs =
    selected?.alertZone?.type === 'Polygon'
      ? selected.alertZone.coordinates[0].map(([lng, lat]) => [lat, lng])
      : null;
  const ambPos = selected?.currentLocation?.coordinates
    ? [selected.currentLocation.coordinates[1], selected.currentLocation.coordinates[0]]
    : routeLatLngs[0] || [CITY_CENTER.lat, CITY_CENTER.lng];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B3D5C]">Green Corridors</h1>
          <p className="text-sm text-[#52606D]">
            Forward look-ahead zone <code className="font-mono">max(500m, speed × 120s)</code> with 100 m buffer.
          </p>
        </div>
        <Button onClick={() => { setCreateOpen(true); handleFetchRoutes(); }}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Create Corridor
        </Button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#E6F6F3] border border-[#9ADACD] text-xs font-medium text-[#0B6E5F]">{msg}</div>}
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Corridor list */}
        <Card className="p-3 space-y-2 max-h-[520px] overflow-y-auto thin-scroll">
          {corridors.map((c) => (
            <button
              key={c._id}
              type="button"
              onClick={() => setSelected(c)}
              className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                selected?._id === c._id
                  ? 'border-[#0B3D5C] bg-[#EBF2F6]'
                  : 'border-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#17202A] truncate">{c.name}</span>
                <span
                  className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                    c.status === 'active'
                      ? 'bg-[#FCEBEC] text-[#B83236]'
                      : c.status === 'signal_lost'
                      ? 'bg-[#FDF5E3] text-[#8C5E04]'
                      : 'bg-[#F1F5F9] text-[#52606D]'
                  }`}
                >
                  {c.status.replace('_', ' ')}
                </span>
              </div>
              <div className="text-xs text-[#52606D] mt-1">
                Alerted: <strong>{c.alertedCount || 0}</strong> · {((c.distanceMeters || 0) / 1000).toFixed(1)} km
              </div>
            </button>
          ))}
        </Card>

        {/* Live Tracking Map */}
        <div className="lg:col-span-2 space-y-3">
          {selected && (
            <Card className="p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-[#0B3D5C]">
                  <Ambulance className="w-4 h-4 text-[#D64045]" /> {selected.status.replace('_', ' ').toUpperCase()}
                </span>
                <span>Alerted: <strong className="text-[#0F9D8A]">{selected.alertedCount || 0}</strong></span>
                <span>Look-ahead: <strong>{selected.lookAheadMeters || 500} m</strong></span>
                {selected.distanceToDestinationMeters != null && (
                  <span>To Dest: <strong>{selected.distanceToDestinationMeters} m</strong></span>
                )}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="accent" onClick={() => handleSimulate(selected._id)}>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" /> Run Simulation
                </Button>
                {selected.status === 'active' && (
                  <Button size="sm" variant="emergency" onClick={() => handleEnd(selected._id)}>
                    <Square className="w-3.5 h-3.5" aria-hidden="true" /> End
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setDeleteTarget(selected)}
                  aria-label={`Delete corridor ${selected.name}`}
                  className="text-[#8E2226] border-[#F2B8BA] hover:bg-[#FCEBEC]"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Delete
                </Button>
              </div>
            </Card>
          )}

          <div className="relative rounded-lg overflow-hidden border border-[#CBD5E1] h-[440px]">
            <button
              type="button"
              onClick={() => setRecenterTick((t) => t + 1)}
              aria-label="Recenter map on corridor route"
              title="Recenter on route"
              className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/95 hover:bg-white border border-[#CBD5E1] shadow-md text-xs font-semibold text-[#0B3D5C] cursor-pointer"
            >
              <Crosshair className="w-4 h-4 text-[#0F9D8A]" aria-hidden="true" />
              Recenter
            </button>
            <MapContainer center={ambPos} zoom={13} style={{ height: '100%', width: '100%' }}>
              <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <MainMapAutoCenter
                corridorId={selected?._id}
                routeLatLngs={routeLatLngs}
                recenterTick={recenterTick}
              />
              {livePos && (
                <>
                  <Circle
                    center={[livePos.lat, livePos.lng]}
                    radius={livePos.accuracy}
                    pathOptions={{ color: '#2563EB', fillColor: '#3B82F6', fillOpacity: 0.12, weight: 1 }}
                  />
                  <CircleMarker
                    center={[livePos.lat, livePos.lng]}
                    radius={6}
                    pathOptions={{ color: '#FFFFFF', fillColor: '#2563EB', fillOpacity: 1, weight: 2 }}
                  >
                    <Popup>Your live location</Popup>
                  </CircleMarker>
                </>
              )}
              {routeLatLngs.length > 1 && <Polyline positions={routeLatLngs} color="#0B3D5C" weight={4} />}
              {zoneLatLngs && (
                <Polygon
                  positions={zoneLatLngs}
                  pathOptions={{ color: '#0F9D8A', fillColor: '#0F9D8A', fillOpacity: 0.25, weight: 2 }}
                />
              )}
              {simUsers.map((u) => {
                if (!u.lastLocation?.coordinates) return null;
                const pos = [u.lastLocation.coordinates[1], u.lastLocation.coordinates[0]];
                const isAlerted = (selected?.alertedUserIds || []).some((id) => String(id) === String(u._id));
                return (
                  <CircleMarker
                    key={u._id}
                    center={pos}
                    radius={7}
                    pathOptions={{
                      color: isAlerted ? '#D64045' : '#0B3D5C',
                      fillColor: isAlerted ? '#D64045' : '#64748B',
                      fillOpacity: 0.9,
                      weight: 2,
                    }}
                  >
                    <Popup>
                      <strong>{u.name}</strong>
                      <br />
                      {isAlerted ? 'ALERTED (ahead on route)' : 'Not alerted'}
                    </Popup>
                  </CircleMarker>
                );
              })}
              <Marker position={ambPos} icon={ambIcon} />
            </MapContainer>
          </div>
          <p className="text-xs text-[#52606D] flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><Radio className="w-3.5 h-3.5 text-[#D64045]" /> Red dot = alerted citizen</span>
            <span>Slate dot = not alerted (far/off-corridor)</span>
            <span>Teal zone = live look-ahead buffer</span>
          </p>
        </div>
      </div>

      {/* Create Corridor Dialog */}
      <NativeDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Green Corridor"
        titleId="create-corridor-title"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label htmlFor="cor-name" className="block text-xs font-medium text-[#17202A] mb-1">Corridor name</label>
            <input id="cor-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm" />
          </div>

          {/* Interactive Pin Mode Toggle */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#17202A]">Tap map or drag pins to set Origin &amp; Destination</span>
              <div className="flex gap-1.5" role="group" aria-label="Choose which map pin to place">
                <button
                  type="button"
                  onClick={() => setActivePin('origin')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    activePin === 'origin'
                      ? 'bg-[#0B3D5C] text-white border-[#0B3D5C]'
                      : 'bg-white text-[#0B3D5C] border-[#CBD5E1] hover:bg-[#EBF2F6]'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Set Origin (A)
                </button>
                <button
                  type="button"
                  onClick={() => setActivePin('dest')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    activePin === 'dest'
                      ? 'bg-[#0F9D8A] text-white border-[#0F9D8A]'
                      : 'bg-white text-[#0F9D8A] border-[#CBD5E1] hover:bg-[#E6F6F3]'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Set Destination (B)
                </button>
              </div>
            </div>

            {createOpen && (
              <>
                <MapPlaceSearch
                  placeholder={
                    activePin === 'origin'
                      ? 'Search Origin (A) hospital, road, or address...'
                      : 'Search Destination (B) hospital, road, or address...'
                  }
                  gpsLabel={activePin === 'origin' ? 'Use GPS for A' : 'Use GPS for B'}
                  onSelect={({ lat, lng, label }) => {
                    if (activePin === 'origin') {
                      if (label) setOriginLabel(label);
                      handlePickOrigin(lat, lng);
                    } else {
                      if (label) setDestLabel(label);
                      handlePickDest(lat, lng);
                    }
                  }}
                />
                <CorridorPinPicker
                  activePin={activePin}
                  originLat={originLat}
                  originLng={originLng}
                  destLat={destLat}
                  destLng={destLng}
                  onPickOrigin={handlePickOrigin}
                  onPickDest={handlePickDest}
                  previewRoute={routes[pickedRouteIdx]?.geometry}
                  dialogOpen={createOpen}
                  livePos={livePos}
                />
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className={`p-2.5 rounded-lg border text-xs ${activePin === 'origin' ? 'border-[#0B3D5C] bg-[#EBF2F6]/60' : 'border-[#E2E8F0] bg-[#F8FAFC]'}`}>
                <label htmlFor="cor-origin-label" className="block font-semibold text-[#0B3D5C] mb-1">
                  Origin (A) Label
                </label>
                <input
                  id="cor-origin-label"
                  value={originLabel}
                  onChange={(e) => setOriginLabel(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-xs mb-1"
                />
                <div className="font-mono text-[11px] text-[#52606D]">
                  Pin: {Number(originLat).toFixed(5)}, {Number(originLng).toFixed(5)}
                </div>
              </div>

              <div className={`p-2.5 rounded-lg border text-xs ${activePin === 'dest' ? 'border-[#0F9D8A] bg-[#E6F6F3]/70' : 'border-[#E2E8F0] bg-[#F8FAFC]'}`}>
                <label htmlFor="cor-dest-label" className="block font-semibold text-[#0F9D8A] mb-1">
                  Destination (B) Label
                </label>
                <input
                  id="cor-dest-label"
                  value={destLabel}
                  onChange={(e) => setDestLabel(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-xs mb-1"
                />
                <div className="font-mono text-[11px] text-[#52606D]">
                  Pin: {Number(destLat).toFixed(5)}, {Number(destLng).toFixed(5)}
                </div>
              </div>
            </div>
          </div>

          <Button type="button" size="sm" variant="secondary" onClick={handleFetchRoutes}>
            Refresh Route Alternatives
          </Button>

          {routes.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#52606D]">Choose Route Alternative</div>
              {routes.map((r, idx) => (
                <label key={idx} className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E2E8F0] cursor-pointer text-xs">
                  <input
                    type="radio"
                    name="routeChoice"
                    checked={pickedRouteIdx === idx}
                    onChange={() => setPickedRouteIdx(idx)}
                  />
                  <span className="font-medium text-[#17202A]">{r.label}</span>
                  <span className="ml-auto text-[#52606D]">
                    {(r.distanceMeters / 1000).toFixed(1)} km · ~{Math.round(r.durationSeconds / 60)} min
                  </span>
                </label>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="cor-driver" className="block text-xs font-medium text-[#17202A] mb-1">Assign Driver</label>
            <select id="cor-driver" value={driverId} onChange={(e) => setDriverId(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white">
              <option value="">Unassigned</option>
              {drivers.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>

          <Button type="submit" className="w-full">Create Corridor</Button>
        </form>
      </NativeDialog>

      {/* Confirm Delete Corridor Dialog */}
      <NativeDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Corridor Route?"
        titleId="delete-corridor-title"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#17202A] m-0">
            Are you sure you want to permanently delete{' '}
            <strong>{deleteTarget?.name}</strong>? Any active simulation for this route will be stopped.
          </p>
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" autoFocus onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="emergency" loading={deleting} onClick={handleConfirmDelete}>
              <Trash2 className="w-4 h-4" aria-hidden="true" /> Delete Route
            </Button>
          </div>
        </div>
      </NativeDialog>
    </div>
  );
}
