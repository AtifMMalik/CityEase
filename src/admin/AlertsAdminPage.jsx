import { useEffect, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Polygon, useMapEvents } from 'react-leaflet';
import { Trash2, Bell, RotateCcw } from 'lucide-react';
import { Card, PageHeader, Button, SeverityBadge, ErrorBanner } from '../shared/components/UI';
import { CITY_CENTER } from '../shared/constants';
import api from '../api/client';

function PolygonDrawer({ points, setPoints }) {
  useMapEvents({
    click(e) {
      setPoints((prev) => [...prev, [Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]]);
    },
  });
  return points.length >= 2 ? (
    <Polygon positions={points} pathOptions={{ color: '#162B44', fillColor: '#0E7C6B', fillOpacity: 0.2 }} />
  ) : null;
}

export default function AlertsAdminPage() {
  const [alerts, setAlerts] = useState([]);
  const [type, setType] = useState('power');
  const [severity, setSeverity] = useState('warning');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [hoursValid, setHoursValid] = useState(6);
  const [polyPoints, setPolyPoints] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/api/alerts', { params: { scope: 'all' } });
      setAlerts(data.alerts || []);
    } catch {
      setError('Could not load alerts.');
    }
  }, []);

  useEffect(() => {
    document.title = 'Alerts | CityEase Admin';
    load();
  }, [load]);

  const handlePublish = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMsg('');
    try {
      const area =
        polyPoints.length >= 3
          ? {
              type: 'Polygon',
              coordinates: [[...polyPoints.map(([la, ln]) => [ln, la]), [polyPoints[0][1], polyPoints[0][0]]]],
            }
          : null;
      await api.post('/api/alerts', {
        type,
        severity,
        title,
        body,
        area,
        expiresAt: new Date(Date.now() + Number(hoursValid) * 3600 * 1000).toISOString(),
      });
      setTitle('');
      setBody('');
      setPolyPoints([]);
      setMsg('Alert published and broadcast in real time.');
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not publish alert.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id) => {
    await api.patch(`/api/alerts/${id}/deactivate`);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Broadcast Console"
        title="Alerts & Advisories"
        description="Compose local alerts and draw the affected area on the map."
      />

      {msg && (
        <div role="status" className="p-3.5 rounded-xl bg-accent-soft border border-accent-soft-border text-xs font-semibold text-accent-text">
          {msg}
        </div>
      )}
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-sm font-bold text-text mb-4 m-0">Compose Alert</h2>
          <form onSubmit={handlePublish} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="al-type" className="block text-xs font-semibold text-text mb-1">Type</label>
                <select id="al-type" value={type} onChange={(e) => setType(e.target.value)} className="control-compact w-full">
                  <option value="power">Power Shutdown</option>
                  <option value="weather">Weather</option>
                  <option value="civic">Civic Advisory</option>
                  <option value="corridor">Corridor Notice</option>
                </select>
              </div>
              <div>
                <label htmlFor="al-sev" className="block text-xs font-semibold text-text mb-1">Severity</label>
                <select id="al-sev" value={severity} onChange={(e) => setSeverity(e.target.value)} className="control-compact w-full">
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="al-title" className="block text-xs font-semibold text-text mb-1">Title</label>
              <input id="al-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Feeder Maintenance in Sector 4" className="control-compact w-full" />
            </div>

            <div>
              <label htmlFor="al-body" className="block text-xs font-semibold text-text mb-1">Message</label>
              <textarea id="al-body" required rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Clear instructions for affected residents..." className="control-input" />
            </div>

            <div>
              <label htmlFor="al-exp" className="block text-xs font-semibold text-text mb-1">Expires in (hours)</label>
              <input id="al-exp" type="number" min="1" max="168" value={hoursValid} onChange={(e) => setHoursValid(e.target.value)} className="control-compact w-32 tabular-nums" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-text">
                  Click map to draw target area <span className="font-mono text-muted">({polyPoints.length} pts)</span>
                </span>
                {polyPoints.length > 0 && (
                  <button type="button" onClick={() => setPolyPoints([])} className="text-xs font-semibold text-primary inline-flex items-center gap-1 underline cursor-pointer">
                    <RotateCcw className="w-3 h-3" aria-hidden="true" /> Clear
                  </button>
                )}
              </div>
              <div className="h-52 rounded-xl overflow-hidden border border-border-strong/60">
                <MapContainer center={[CITY_CENTER.lat, CITY_CENTER.lng]} zoom={12} style={{ height: '100%', width: '100%' }}>
                  <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <PolygonDrawer points={polyPoints} setPoints={setPolyPoints} />
                </MapContainer>
              </div>
            </div>

            <Button type="submit" loading={saving} className="w-full">
              <Bell className="w-4 h-4" aria-hidden="true" /> Publish Alert
            </Button>
          </form>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-text m-0">
            Active Broadcast Alerts <span className="font-mono tabular-nums text-muted">({alerts.length})</span>
          </h2>
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto thin-scroll">
            {alerts.map((a) => (
              <div key={a._id} className="p-4 rounded-xl border border-border bg-surface-subtle space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-sm text-text">{a.title}</div>
                  <SeverityBadge severity={a.severity} />
                </div>
                <p className="text-xs text-muted leading-relaxed m-0">{a.body}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-muted pt-1">
                  <span className="capitalize">{a.type} · Expires {new Date(a.expiresAt).toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => handleDeactivate(a._id)}
                    className="inline-flex items-center gap-1 font-sans font-semibold text-emergency-text hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" /> Deactivate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
