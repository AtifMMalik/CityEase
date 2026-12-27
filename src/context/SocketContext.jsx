import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { API_BASE } from '../shared/constants';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

function playEmergencyTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.18);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.36);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.72);
  } catch {
    // audio autoplay blocked until interaction
  }
}

export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [activeCorridorAlert, setActiveCorridorAlert] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ id: Date.now(), message, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 4500);
  }, []);

  const triggerCorridorAlert = useCallback((payload) => {
    setActiveCorridorAlert(payload);
    playEmergencyTone();
    if (navigator.vibrate) {
      navigator.vibrate([300, 120, 300, 120, 400]);
    }
  }, []);

  const dismissCorridorAlert = useCallback(() => {
    setActiveCorridorAlert(null);
  }, []);

  useEffect(() => {
    const s = io(API_BASE || window.location.origin, {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'], // long-polling fallback
      reconnectionAttempts: 10,
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    s.on('corridor:alert', (payload) => {
      triggerCorridorAlert(payload);
    });

    s.on('alert:new', (payload) => {
      if (payload?.title) {
        showToast(payload.title, payload.severity === 'emergency' ? 'emergency' : payload.severity === 'warning' ? 'warning' : 'info');
      }
    });

    s.on('report:status', (payload) => {
      if (payload?.title) showToast(payload.title, 'info');
    });

    s.on('report:message', (payload) => {
      if (payload?.title) showToast(payload.title, 'info');
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [token, triggerCorridorAlert, showToast]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        activeCorridorAlert,
        triggerCorridorAlert,
        dismissCorridorAlert,
        toast,
        showToast,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
