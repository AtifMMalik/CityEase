import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Ambulance, Info, Navigation, BellRing } from 'lucide-react';
import { Card, Button, Call112Button } from '../shared/components/UI';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { STRINGS } from '../shared/strings';
import api from '../api/client';

export default function CorridorPage() {
  const { user } = useAuth();
  const { triggerCorridorAlert } = useSocket();
  const [activeCorridors, setActiveCorridors] = useState([]);

  useEffect(() => {
    document.title = 'Green Corridor | CityEase';
    if (user) {
      api.get('/api/corridors').then(({ data }) => {
        setActiveCorridors((data.corridors || []).filter((c) => c.status === 'active' || c.status === 'signal_lost'));
      }).catch(() => {});
    }
  }, [user]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link to="/" aria-label="Back to Home" className="w-10 h-10 rounded-lg hover:bg-[#EBF2F6] inline-flex items-center justify-center text-[#0B3D5C]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-[#0B3D5C]">Green Corridor</h1>
          <p className="text-xs text-[#52606D]">2-minute advance ambulance give-way alerts.</p>
        </div>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FCEBEC] border-[#F2B8BA]">
        <div className="text-xs text-[#8E2226]">
          <strong className="text-sm block">Need an ambulance right now?</strong>
          Green Corridor is a traffic clearance alert system — call 112 for dispatch.
        </div>
        <Call112Button compact />
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#FDF5E3] text-[#8C5E04] flex items-center justify-center shrink-0">
            <Ambulance className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#17202A]">How it works</h2>
            <p className="text-xs text-[#52606D] mt-1 leading-relaxed">
              When an ambulance starts an active corridor, CityEase computes a forward alert zone using{' '}
              <code className="text-[#0B3D5C] font-mono">max(500 m, speed × 120 s)</code> buffered by 100 m
              on each side. Only citizens ahead on the route receive a full-screen give-way alert — once per corridor.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              triggerCorridorAlert({
                title: 'Ambulance Approaching — Give Way',
                etaSeconds: 75,
                corridorId: 'preview',
              })
            }
          >
            <BellRing className="w-4 h-4" aria-hidden="true" />
            Preview Full-Screen Alert
          </Button>
          {(user?.role === 'ambulance_driver' || user?.role === 'super_admin' || user?.role === 'dispatcher') && (
            <Link
              to="/driver"
              className="inline-flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg bg-[#0B3D5C] text-white text-sm font-medium hover:bg-[#082F47]"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              Open Driver Mode
            </Link>
          )}
        </div>
      </Card>

      {activeCorridors.length > 0 && (
        <Card className="p-4 space-y-2">
          <h2 className="text-sm font-semibold text-[#17202A]">Active Corridors Now</h2>
          {activeCorridors.map((c) => (
            <div key={c._id} className="p-3 rounded-lg bg-[#FDF5E3] border border-[#F2D99C] text-xs">
              <div className="font-semibold text-[#17202A]">{c.name}</div>
              <div className="text-[#8C5E04] mt-0.5 capitalize">
                Status: {c.status.replace('_', ' ')} · Alerted citizens: {c.alertedCount}
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* Mandatory PWA limits notice */}
      <Card className="p-4 bg-[#EBF2F6] border-[#C8DCE8]">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#0B3D5C] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-xs font-semibold text-[#0B3D5C] uppercase tracking-wider">
              {STRINGS.pwaLimits.title}
            </h2>
            <p className="text-xs text-[#17202A] mt-1 leading-relaxed">
              {STRINGS.pwaLimits.body}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
