import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, Tooltip } from 'react-leaflet';
import { Building2 } from 'lucide-react';
import { Card, ErrorBanner, LoadingState } from '../shared/components/UI';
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
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#0B3D5C]">Departments & Jurisdictions</h1>
        <p className="text-sm text-[#52606D]">
          Reports are routed automatically by GeoJSON polygon containment and strict category isolation.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="rounded-lg overflow-hidden border border-[#CBD5E1] h-72">
        <MapContainer center={[CITY_CENTER.lat, CITY_CENTER.lng]} zoom={11} style={{ height: '100%', width: '100%' }}>
          <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {departments.map((d) => {
            const coords = d.jurisdiction?.coordinates?.[0];
            if (!coords) return null;
            const color = d.type === 'police' ? '#0B3D5C' : d.type === 'vigilance' ? '#8C5E04' : '#0F9D8A';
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
          <Card key={d._id} className="p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#EBF2F6] text-[#0B3D5C] flex items-center justify-center">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#17202A]">{d.name}</h2>
                  <div className="text-xs text-[#52606D] font-mono">{d.code} · {d.type}</div>
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E6F6F3] text-[#0B6E5F]">
                SLA: {d.escalationMinutes} min
              </span>
            </div>
            <div className="text-xs text-[#52606D] space-y-1 pt-1 border-t border-[#E2E8F0]">
              <div><strong>Categories:</strong> {(d.categories || []).join(', ') || '—'}</div>
              <div><strong>Emails:</strong> {(d.emails || []).join(', ') || '—'}</div>
              <div><strong>Contacts:</strong> {(d.contacts || []).join(', ') || '—'}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
