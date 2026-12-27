import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, Tooltip } from 'react-leaflet';
import { Building2 } from 'lucide-react';
import { Card, PageHeader, ErrorBanner, LoadingState } from '../shared/components/UI';
import { CITY_CENTER } from '../shared/constants';
import api from '../api/client';

export default function DepartmentsAdminPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Departments | CityEase Admin';
    api
      .get('/api/admin/departments')
      .then(({ data }) => setDepartments(data.departments || []))
      .catch(() => setError('Could not load departments.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading departments..." />;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Departments & Jurisdictions"
        description="Reports are routed automatically by GeoJSON polygon containment and strict category isolation."
      />

      <ErrorBanner message={error} />

      <div className="rounded-2xl overflow-hidden border border-border shadow-[0_1px_2px_rgba(20,23,29,0.04)] h-72">
        <MapContainer center={[CITY_CENTER.lat, CITY_CENTER.lng]} zoom={11} style={{ height: '100%', width: '100%' }}>
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {departments.map((d) => {
            const coords = d.jurisdiction?.coordinates?.[0];
            if (!coords) return null;
            const color = d.type === 'police' ? '#162B44' : d.type === 'vigilance' ? '#7A4F02' : '#0E7C6B';
            return (
              <Polygon
                key={d._id}
                positions={coords.map(([lng, lat]) => [lat, lng])}
                pathOptions={{ color, weight: 2, fillOpacity: 0.1 }}
              >
                <Tooltip sticky>{d.name} ({d.code})</Tooltip>
              </Polygon>
            );
          })}
        </MapContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {departments.map((d) => (
          <Card key={d._id} className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary-soft-border text-primary flex items-center justify-center shrink-0">
                  <Building2 className="w-4.5 h-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-text m-0">{d.name}</h2>
                  <div className="text-xs text-muted font-mono mt-0.5">{d.code} · {d.type}</div>
                </div>
              </div>
              <span className="text-[11px] font-mono font-semibold tabular-nums px-2.5 py-0.5 rounded-full bg-accent-soft border border-accent-soft-border text-accent-text shrink-0">
                SLA: {d.escalationMinutes} min
              </span>
            </div>
            <div className="text-xs text-muted space-y-1 pt-2.5 border-t border-border">
              <div><strong className="text-text">Categories:</strong> {(d.categories || []).join(', ') || '—'}</div>
              <div><strong className="text-text">Emails:</strong> {(d.emails || []).join(', ') || '—'}</div>
              <div><strong className="text-text">Contacts:</strong> {(d.contacts || []).join(', ') || '—'}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
