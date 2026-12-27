import { useEffect, useState } from 'react';
import { Ambulance, X, Phone } from 'lucide-react';
import { useSocket } from '../../context/SocketContext';

export default function GreenCorridorOverlay() {
  const { activeCorridorAlert, dismissCorridorAlert } = useSocket();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!activeCorridorAlert) return;
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => {
      clearInterval(timer);
      setElapsed(0);
    };
  }, [activeCorridorAlert]);

  if (!activeCorridorAlert) return null;
  const initialEta = Math.max(10, Number(activeCorridorAlert.etaSeconds || 60));
  const secondsLeft = Math.max(0, initialEta - elapsed);

  return (
    <div
      className="fixed inset-0 z-[9999] bg-[#C02E34] text-white flex flex-col items-center justify-between p-6 text-center"
      role="alertdialog"
      aria-live="assertive"
      aria-labelledby="corridor-alert-heading"
    >
      <div className="w-full max-w-2xl flex justify-between items-center">
        <span className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest bg-white/15 border border-white/25 px-3 py-1.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-white live-dot" aria-hidden="true" />
          Green Corridor Alert
        </span>
        <button
          type="button"
          onClick={dismissCorridorAlert}
          aria-label="Dismiss ambulance alert"
          className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col items-center max-w-md my-auto">
        <div className="w-24 h-24 rounded-3xl bg-white text-[#C02E34] flex items-center justify-center mb-6 shadow-[0_20px_40px_rgba(0,0,0,0.2)]">
          <Ambulance className="w-12 h-12" aria-hidden="true" />
        </div>
        <h1 id="corridor-alert-heading" className="text-3xl sm:text-4xl font-extrabold tracking-tight m-0">
          Give Way Now
        </h1>
        <p className="text-xl sm:text-2xl font-medium mt-4 leading-snug m-0">
          Ambulance approaching in about{' '}
          <span className="font-mono font-bold tabular-nums underline underline-offset-4">
            {secondsLeft} s
          </span>
        </p>
        <p className="text-sm text-white/90 mt-4 leading-relaxed max-w-sm">
          Move safely to the left lane and keep intersections clear. Do not block emergency vehicles.
        </p>
      </div>

      <div className="w-full max-w-md flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={dismissCorridorAlert}
          className="flex-1 min-h-[52px] rounded-xl bg-white text-[#8E1F24] font-bold text-base hover:bg-white/95 cursor-pointer shadow-lg transition-colors"
        >
          I Have Cleared the Way
        </button>
        <a
          href="tel:112"
          className="min-h-[52px] px-5 rounded-xl bg-[#162B44] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#0F1F33] no-underline transition-colors"
        >
          <Phone className="w-4 h-4" aria-hidden="true" /> Call 112
        </a>
      </div>
    </div>
  );
}
