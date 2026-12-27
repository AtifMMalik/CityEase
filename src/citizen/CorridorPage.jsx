import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ambulance, Info, Navigation, BellRing } from 'lucide-react';
import { Card, PageHeader, Button, Call112Button } from '../shared/components/UI';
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
      api
        .get('/api/corridors')
        .then(({ data }) => {
          setActiveCorridors(
            (data.corridors || []).filter((c) => c.status === 'active' || c.status === 'signal_lost')
          );
        })
        .catch(() => {});
    }
  }, [user]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="05 / Emergency Transit"
        title="Green Corridor"
        description="2-minute advance ambulance give-way alerts."
        backTo="/"
        backLabel="Back to Home"
      />

      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emergency-soft border-emergency-border">
        <div className="text-xs text-emergency-text leading-relaxed">
          <strong className="text-sm font-bold block">Need an ambulance right now?</strong>
          Green Corridor is a traffic clearance alert system — call 112 for dispatch.
        </div>
        <Call112Button compact className="self-start sm:self-center shrink-0" />
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-warning-soft border border-warning-border text-warning-text flex items-center justify-center shrink-0">
            <Ambulance className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-text m-0">How it works</h2>
            <p className="text-[13px] text-muted mt-1 leading-relaxed m-0">
              When an ambulance starts an active corridor, CityEase computes a forward alert zone using{' '}
              <code className="text-primary font-mono text-xs bg-surface-muted px-1.5 py-0.5 rounded">
                max(500 m, speed × 120 s)
              </code>{' '}
              buffered by 100 m on each side. Only citizens ahead on the route receive a full-screen give-way alert — once per corridor.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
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
            <BellRing className="w-4 h-4 text-emergency" aria-hidden="true" />
            Preview Full-Screen Alert
          </Button>
          {(user?.role === 'ambulance_driver' ||
            user?.role === 'super_admin' ||
            user?.role === 'dispatcher') && (
            <Link
              to="/driver"
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-[10px] bg-primary text-white text-xs sm:text-[13px] font-semibold hover:bg-primary-hover no-underline transition-colors"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              Open Driver Mode
            </Link>
          )}
        </div>
      </Card>

      {activeCorridors.length > 0 && (
        <Card className="p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-text m-0 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emergency live-dot" aria-hidden="true" />
            Active Corridors Now
          </h2>
          {activeCorridors.map((c) => (
            <div
              key={c._id}
              className="p-3.5 rounded-xl bg-warning-soft border border-warning-border text-xs"
            >
              <div className="font-bold text-text">{c.name}</div>
              <div className="text-warning-text mt-0.5 capitalize font-mono tabular-nums">
                Status: {c.status.replace('_', ' ')} · Alerted citizens: {c.alertedCount}
              </div>
            </div>
          ))}
        </Card>
      )}

      <Card className="p-4 bg-primary-soft border-primary-soft-border">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-[11px] font-mono font-bold text-primary uppercase tracking-wider m-0">
              {STRINGS.pwaLimits.title}
            </h2>
            <p className="text-xs text-text mt-1 leading-relaxed m-0">
              {STRINGS.pwaLimits.body}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
