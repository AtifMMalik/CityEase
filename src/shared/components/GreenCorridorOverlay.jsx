import React, { useEffect, useState } from 'react';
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
      className="fixed inset-0 z-[9999] bg-[#D64045] text-white flex flex-col items-center justify-between p-6 text-center"
      role="alertdialog"
      aria-live="assertive"
      aria-labelledby="corridor-alert-heading"
    >
      <div className="w-full flex justify-between items-center">
        <span className="text-xs font-semibold uppercase tracking-widest bg-white/20 px-3 py-1 rounded-md">
          Green Corridor Alert
        </span>
        <button
          type="button"
          onClick={dismissCorridorAlert}
          aria-label="Dismiss ambulance alert"
          className="w-11 h-11 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="flex flex-col items-center max-w-md my-auto">
        <div className="w-24 h-24 rounded-full bg-white text-[#D64045] flex items-center justify-center mb-6 shadow-lg">
          <Ambulance className="w-12 h-12" aria-hidden="true" />
        </div>
        <h1 id="corridor-alert-heading" className="text-3xl sm:text-4xl font-bold tracking-tight">
          Give Way Now
        </h1>
        <p className="text-xl sm:text-2xl font-medium mt-4 leading-snug">
          Ambulance approaching, about <span className="font-bold underline">{secondsLeft} s</span>. Give way.
        </p>
        <p className="text-sm text-white/85 mt-4">
          Move safely to the left lane and keep intersections clear. Do not block emergency vehicles.
        </p>
      </div>

      <div className="w-full max-w-md flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={dismissCorridorAlert}
          className="flex-1 min-h-[50px] rounded-lg bg-white text-[#D64045] font-semibold text-base hover:bg-white/95 cursor-pointer"
        >
          I Have Cleared the Way
        </button>
        <a
          href="tel:112"
          className="min-h-[50px] px-5 rounded-lg bg-[#0B3D5C] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#082F47]"
        >
          <Phone className="w-4 h-4" /> Call 112
        </a>
      </div>
    </div>
  );
}
