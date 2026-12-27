import React, { useEffect, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Polygon, useMapEvents } from 'react-leaflet';
import { Trash2, Bell, RotateCcw } from 'lucide-react';
import { Card, Button, SeverityBadge, ErrorBanner } from '../shared/components/UI';
import { CITY_CENTER } from '../shared/constants';
import api from '../api/client';

function PolygonDrawer({ points, setPoints }) {
  useMapEvents({
    click(e) {
      setPoints((prev) => [...prev, [Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]]);
    },
  });
  return points.length >= 2 ? (
    <Polygon positions={points} pathOptions={{ color: '#0B3D5C', fillColor: '#0F9D8A', fillOpacity: 0.2 }} />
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
      <div>
        <h1 className="text-2xl font-bold text-[#0B3D5C]">Alerts Console</h1>
        <p className="text-sm text-[#52606D]">Compose local alerts and draw the affected area on the map.</p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#E6F6F3] border border-[#9ADACD] text-xs font-medium text-[#0B6E5F]">{msg}</div>}
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#17202A] mb-3">Compose Alert</h2>
          <form onSubmit={handlePublish} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="al-type" className="block text-xs font-medium text-[#17202A] mb-1">Type</label>
                <select id="al-type" value={type} onChange={(e) => setType(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white">
                  <option value="power">Power Shutdown</option>
                  <option value="weather">Weather</option>
                  <option value="civic">Civic Advisory</option>
                  <option value="corridor">Corridor Notice</option>
                </select>
              </div>
              <div>
                <label htmlFor="al-sev" className="block text-xs font-medium text-[#17202A] mb-1">Severity</label>
                <select id="al-sev" value={severity} onChange={(e) => setSeverity(e.target.value)} className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm bg-white">
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="al-title" className="block text-xs font-medium text-[#17202A] mb-1">Title</label>
              <input id="al-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Feeder Maintenance in Sector 4" className="w-full px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm" />
            </div>

            <div>
              <label htmlFor="al-body" className="block text-xs font-medium text-[#17202A] mb-1">Message</label>
              <textarea id="al-body" required rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Clear instructions for affected residents..." className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm" />
            </div>

            <div>
              <label htmlFor="al-exp" className="block text-xs font-medium text-[#17202A] mb-1">Expires in (hours)</label>
              <input id="al-exp" type="number" min="1" max="168" value={hoursValid} onChange={(e) => setHoursValid(e.target.value)} className="w-32 px-3 py-2 min-h-[40px] rounded-lg border border-[#CBD5E1] text-sm" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#17202A]">Click map to draw target area ({polyPoints.length} pts)</span>
                {polyPoints.length > 0 && (
                  <button type="button" onClick={() => setPolyPoints([])} className="text-xs text-[#0B3D5C] inline-flex items-center gap-1 underline cursor-pointer">
                    <RotateCcw className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
              <div className="h-52 rounded-lg overflow-hidden border border-[#CBD5E1]">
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
          <h2 className="text-sm font-semibold text-[#17202A]">Active Broadcast Alerts ({alerts.length})</h2>
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto thin-scroll">
            {alerts.map((a) => (
              <div key={a._id} className="p-3.5 rounded-lg border border-[#E2E8F0] space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-[#17202A]">{a.title}</div>
                  <SeverityBadge severity={a.severity} />
                </div>
                <p className="text-xs text-[#52606D]">{a.body}</p>
                <div className="flex items-center justify-between text-[11px] text-[#52606D] pt-1">
                  <span className="capitalize">{a.type} · Expires {new Date(a.expiresAt).toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => handleDeactivate(a._id)}
                    className="inline-flex items-center gap-1 text-[#8E2226] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Deactivate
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
