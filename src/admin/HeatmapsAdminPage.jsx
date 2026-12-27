import { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Circle, Polygon, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.heat';
import { Crosshair } from 'lucide-react';
import { Card, PageHeader, ErrorBanner, LoadingState } from '../shared/components/UI';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

const JAMMU_DEFAULT = [32.7266, 74.857];

/**
 * Color ramp: more complaints -> brighter, more vivid red (NammaKasa style).
 */
function getDotColor(weight) {
  if (weight >= 6) return '#DC2626'; // bright vivid red
  if (weight >= 4) return '#E53935'; // bright red
  if (weight === 3) return '#EF4444'; // red-orange
  if (weight === 2) return '#F97316'; // vivid orange
  return '#F5B014'; // warm yellow-amber
}

/**
 * True geographic radius in meters (stays fixed on the ground and zooms with the map).
 * Base 35 m + 8 m per additional complaint, gently capped at 140 m.
 */
function getRadiusMeters(weight) {
  return Math.min(140, 35 + (weight - 1) * 8);
}

function SoftRedGlow({ points }) {
  const map = useMap();
  useEffect(() => {
    if (!points?.length) return undefined;
    const layer = L.heatLayer(points, {
      radius: 36,
      blur: 28,
      maxZoom: 15,
      minOpacity: 0.08,
      gradient: {
        0.2: 'rgba(254, 202, 202, 0.25)',
        0.55: 'rgba(248, 113, 113, 0.38)',
        0.9: 'rgba(220, 38, 38, 0.5)',
      },
    }).addTo(map);
    return () => {
      map.removeLayer(layer);
    };
  }, [map, points]);
  return null;
}

function FitJammuBounds({ boundary, recenterTick }) {
  const map = useMap();
  useEffect(() => {
    if (!boundary?.length) return;
    const t = setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(boundary), { padding: [24, 24], animate: true });
    }, 80);
    return () => clearTimeout(t);
  }, [map, boundary, recenterTick]);
  return null;
}

export default function HeatmapsAdminPage() {
  const { user } = useAuth();
  const [layer, setLayer] = useState('garbage');
  const [statusFilter, setStatusFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mapData, setMapData] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [showPolygons, setShowPolygons] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recenterTick, setRecenterTick] = useState(0);
  const [hoveredId, setHoveredId] = useState(null);

  const canViewCrime = ['police_officer', 'super_admin'].includes(user?.role);

  useEffect(() => {
    document.title = 'Map & Heatmaps | CityEase Admin';
    if (user?.role === 'police_officer') setLayer('crime');
  }, [user]);

  useEffect(() => {
    let active = true;
    const params = { layer, hexSize: 50 };
    if (from) params.from = from;
    if (to) params.to = to;

    api
      .get('/api/admin/heatmaps', { params })
      .then(({ data }) => {
        if (!active) return;
        setError('');
        setMapData(data);
        setDepartments(data.departments || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.error || 'Could not load hotspot map.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [layer, from, to]);

  const rawSpots = useMemo(() => mapData?.hexagons || [], [mapData]);
  const spots = useMemo(() => {
    if (!statusFilter) return rawSpots;
    return rawSpots.filter((s) =>
      statusFilter === 'open'
        ? (s.statuses?.open || 0) > 0
        : statusFilter === 'resolved'
        ? (s.statuses?.resolved || 0) > 0
        : (s.statuses?.rejected || 0) > 0
    );
  }, [rawSpots, statusFilter]);

  const totalActive = useMemo(
    () => rawSpots.reduce((acc, s) => acc + (s.statuses?.open || 0), 0),
    [rawSpots]
  );
  const totalReports = mapData?.totalComplaints ?? 0;

  const glowPoints = useMemo(
    () => spots.map((s) => [s.center[0], s.center[1], Math.min(1, 0.3 + s.weight * 0.14)]),
    [spots]
  );

  const cityBoundary = mapData?.cityBoundary || [];
  const center = mapData?.cityCenter
    ? [mapData.cityCenter.lat, mapData.cityCenter.lng]
    : JAMMU_DEFAULT;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Spatial Intelligence"
        title="Jammu Hotspot Map"
        description="As complaints rise at a spot, its marker grows slightly larger and turns brighter red. Hover any dot for full details."
      />

      {/* Filter Bar */}
      <search>
        <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Map layer">
            {[
              { key: 'garbage', label: 'Garbage' },
              { key: 'grievance', label: 'Grievances' },
              ...(canViewCrime ? [{ key: 'crime', label: 'Crime (Restricted)' }] : []),
            ].map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={layer === l.key}
                onClick={() => {
                  setLoading(true);
                  setLayer(l.key);
                }}
                className={`px-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-semibold cursor-pointer border transition-colors ${
                  layer === l.key
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white text-muted border-border-strong/60 hover:border-primary hover:text-text'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="control-compact text-xs"
          >
            <option value="">All Status</option>
            <option value="open">Has Active / Open</option>
            <option value="resolved">Has Resolved</option>
            <option value="rejected">Has Rejected</option>
          </select>

          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            aria-label="From date"
            className="control-compact text-xs tabular-nums"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label="To date"
            className="control-compact text-xs tabular-nums"
          />

          <label className="inline-flex items-center gap-2 text-xs font-medium text-text cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={showPolygons}
              onChange={(e) => setShowPolygons(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            Show ward polygons
          </label>
        </Card>
      </search>

      <ErrorBanner message={error} />

      {/* Map Container */}
      <div className="relative rounded-2xl overflow-hidden border border-border shadow-[0_1px_3px_rgba(20,23,29,0.06)] h-[580px] bg-[#ECEBE6]">
        {/* Floating Summary Pill (Active | Reports) */}
        <div className="absolute top-3 left-3 z-[400] bg-white/95 backdrop-blur-sm border border-border rounded-xl px-4 py-2 shadow-sm flex items-center gap-3 text-sm">
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-emergency tabular-nums">{totalActive}</span>
            <span className="text-xs text-muted font-medium">Active</span>
          </div>
          <span className="h-5 w-px bg-[#E3E1DA]" aria-hidden="true" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-[#A84D31] tabular-nums">{totalReports}</span>
            <span className="text-xs text-muted font-medium">Reports</span>
          </div>
        </div>

        {/* Floating Recenter Button */}
        <button
          type="button"
          onClick={() => setRecenterTick((t) => t + 1)}
          aria-label="Recenter map on Jammu"
          title="Recenter on Jammu"
          className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 hover:bg-white border border-border-strong/60 shadow-sm text-xs font-semibold text-text cursor-pointer"
        >
          <Crosshair className="w-4 h-4 text-emergency" aria-hidden="true" />
          Recenter
        </button>

        {/* Compact Dot Scale Legend */}
        <div className="absolute bottom-4 left-4 z-[400] bg-white/95 backdrop-blur-sm border border-border rounded-xl px-3.5 py-2 shadow-sm flex items-center gap-3 text-[11px] font-mono text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full bg-[#F5B014] ring-2 ring-white shadow-xs" />
            1
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3.5 h-3.5 rounded-full bg-[#F97316] ring-2 ring-white shadow-xs" />
            2
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 h-4 rounded-full bg-[#EF4444] ring-2 ring-white shadow-xs" />
            3–5
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-5 h-5 rounded-full bg-[#DC2626] ring-2 ring-white shadow-xs" />
            6+
          </span>
        </div>

        {loading && !mapData ? (
          <div className="h-full flex items-center justify-center">
            <LoadingState label="Loading Jammu hotspot map..." />
          </div>
        ) : (
          <MapContainer
            center={center}
            zoom={13}
            style={{ height: '100%', width: '100%' }}
          >
            {/* Free OpenStreetMap tiles softly muted via CSS for the clean light map look (no API key required) */}
            <TileLayer
              attribution='&copy; OpenStreetMap contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              className="hotspot-light-tiles"
            />
            <FitJammuBounds boundary={cityBoundary} recenterTick={recenterTick} />

            {/* Soft red ambient glow beneath clustered spots */}
            <SoftRedGlow points={glowPoints} />

            {/* Subtle dashed Jammu City boundary */}
            {cityBoundary.length > 0 && (
              <Polygon
                positions={cityBoundary}
                pathOptions={{
                  color: '#DC2626',
                  opacity: 0.45,
                  weight: 2,
                  dashArray: '6 5',
                  fillOpacity: 0,
                  interactive: false,
                }}
              />
            )}

            {/* Optional Ward Polygons */}
            {showPolygons &&
              departments.map((d) => {
                const coords = d.jurisdiction?.coordinates?.[0];
                if (!coords) return null;
                const color =
                  d.type === 'police' ? '#162B44' : d.type === 'vigilance' ? '#7A4F02' : '#0E7C6B';
                return (
                  <Polygon
                    key={d._id}
                    positions={coords.map(([lng, lat]) => [lat, lng])}
                    pathOptions={{ color, weight: 1.5, fillOpacity: 0.03, interactive: false }}
                  />
                );
              })}

            {/* Crisp white-ringed hotspot circles using geographic meter radius (zooms naturally with map) */}
            {spots.map((spot) => {
              const color = getDotColor(spot.weight);
              const radiusMeters = getRadiusMeters(spot.weight);
              const isHovered = hoveredId === spot.id;

              return (
                <Circle
                  key={spot.id}
                  center={spot.center}
                  radius={isHovered ? radiusMeters + 8 : radiusMeters}
                  eventHandlers={{
                    mouseover: () => setHoveredId(spot.id),
                    mouseout: () => setHoveredId((prev) => (prev === spot.id ? null : prev)),
                  }}
                  pathOptions={{
                    color: '#FFFFFF',
                    weight: isHovered ? 3 : 2,
                    fillColor: color,
                    fillOpacity: 0.9,
                  }}
                >
                  <Tooltip direction="top" offset={[0, -6]} opacity={0.98}>
                    <div className="min-w-[200px] text-xs leading-snug p-0.5">
                      <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] pb-1 mb-1.5">
                        <span className="font-bold text-text">Hotspot</span>
                        <span
                          className="px-2 py-0.5 rounded-full font-bold text-white text-[10px]"
                          style={{ backgroundColor: color }}
                        >
                          {spot.weight} {spot.weight === 1 ? 'report' : 'reports'}
                        </span>
                      </div>

                      {spot.address && (
                        <div className="text-[11px] text-muted mb-1.5 truncate max-w-[230px]">
                          {spot.address}
                        </div>
                      )}

                      <div className="mb-1.5">
                        <div className="font-semibold text-muted text-[10px] uppercase tracking-wider mb-0.5">
                          Category Breakdown
                        </div>
                        <ul className="m-0 p-0 list-none space-y-0.5">
                          {spot.categoryBreakdown.map((c) => (
                            <li key={c.name} className="flex justify-between gap-2 text-[11px]">
                              <span>{c.name}</span>
                              <span className="font-semibold font-mono">{c.count}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex items-center gap-2.5 pt-1 border-t border-border text-[10px] text-muted">
                        <span>Open: <strong>{spot.statuses.open}</strong></span>
                        <span>Resolved: <strong>{spot.statuses.resolved}</strong></span>
                        {spot.statuses.rejected > 0 && (
                          <span>Rejected: <strong>{spot.statuses.rejected}</strong></span>
                        )}
                      </div>
                    </div>
                  </Tooltip>
                </Circle>
              );
            })}
          </MapContainer>
        )}
      </div>
    </div>
  );
}
