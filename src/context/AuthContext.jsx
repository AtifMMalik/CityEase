import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { getOfflineQueue, removeOfflineReport, buildFormDataFromQueued } from '../shared/offlineQueue';
import { CITY_CENTER } from '../shared/constants';

const AuthContext = createContext(null);

const STORAGE = {
  token: 'cityease_token',
  cachedUser: 'cityease_cached_user',
  dummyRole: 'cityease_dummy_role',
  signedOut: 'cityease_signed_out',
};

export const DUMMY_CREDENTIALS = [
  { label: 'Citizen (User)', role: 'citizen', email: 'citizen@cityease.gov', phone: '+919876543210', password: 'demo1234', otp: '123456' },
  { label: 'Super Admin', role: 'super_admin', email: 'admin@cityease.gov', password: 'CityEase@123' },
  { label: 'Police Officer', role: 'police_officer', email: 'police@cityease.gov', password: 'CityEase@123' },
  { label: 'Vigilance Officer', role: 'vigilance_officer', email: 'vigilance@cityease.gov', password: 'CityEase@123' },
  { label: 'Municipal Officer (Ward 1)', role: 'municipal_officer', email: 'ward1@cityease.gov', password: 'CityEase@123' },
  { label: 'Department Officer (Ward 2)', role: 'department_officer', email: 'officer@cityease.gov', password: 'CityEase@123' },
  { label: 'Dispatcher', role: 'dispatcher', email: 'dispatcher@cityease.gov', password: 'CityEase@123' },
  { label: 'Ambulance Driver', role: 'ambulance_driver', email: 'driver@cityease.gov', password: 'CityEase@123' },
];

export const DUMMY_USERS = {
  citizen: {
    _id: 'demo-citizen-1',
    name: 'Aarav Sharma',
    phone: '+919876543210',
    email: 'citizen@cityease.gov',
    role: 'citizen',
    ward: 'Ward 1 (West)',
    locationConsent: true,
    lastLocation: { type: 'Point', coordinates: [CITY_CENTER.lng - 0.008, CITY_CENTER.lat + 0.004] },
    lastLocationAt: new Date().toISOString(),
    hasPushSubscription: false,
    isDummy: true,
  },
  super_admin: {
    _id: 'demo-admin-1',
    name: 'Priya Nair',
    email: 'admin@cityease.gov',
    role: 'super_admin',
    department: { name: 'CityEase Administration', code: 'HQ', type: 'general' },
    locationConsent: false,
    isDummy: true,
  },
  police_officer: {
    _id: 'demo-police-1',
    name: 'Insp. Rajesh Verma',
    email: 'police@cityease.gov',
    role: 'police_officer',
    department: { name: 'Central Police Station', code: 'CPS-01', type: 'police' },
    locationConsent: false,
    isDummy: true,
  },
  vigilance_officer: {
    _id: 'demo-vigilance-1',
    name: 'Meera Kulkarni',
    email: 'vigilance@cityease.gov',
    role: 'vigilance_officer',
    department: { name: 'State Vigilance Bureau', code: 'SVB-01', type: 'vigilance' },
    locationConsent: false,
    isDummy: true,
  },
  municipal_officer: {
    _id: 'demo-ward1-1',
    name: 'Suresh Gupta',
    email: 'ward1@cityease.gov',
    role: 'municipal_officer',
    ward: 'Ward 1 (West)',
    department: { name: 'Ward 1 Municipal Office (West)', code: 'WARD-1', type: 'municipal' },
    locationConsent: false,
    isDummy: true,
  },
  department_officer: {
    _id: 'demo-ward2-1',
    name: 'Ananya Rao',
    email: 'officer@cityease.gov',
    role: 'department_officer',
    ward: 'Ward 2 (East)',
    department: { name: 'Ward 2 Public Works & Sanitation (East)', code: 'WARD-2', type: 'municipal' },
    locationConsent: false,
    isDummy: true,
  },
  dispatcher: {
    _id: 'demo-dispatcher-1',
    name: 'Vikram Menon',
    email: 'dispatcher@cityease.gov',
    role: 'dispatcher',
    department: { name: 'Emergency Control Room', code: 'ECR-01', type: 'health' },
    locationConsent: false,
    isDummy: true,
  },
  ambulance_driver: {
    _id: 'demo-driver-1',
    name: 'Ramesh Yadav',
    phone: '+919876543299',
    email: 'driver@cityease.gov',
    role: 'ambulance_driver',
    locationConsent: true,
    isOnDuty: true,
    isDummy: true,
  },
};

function readCachedUser() {
  try {
    const raw = localStorage.getItem(STORAGE.cachedUser);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCachedUser(userObj) {
  try {
    if (userObj) localStorage.setItem(STORAGE.cachedUser, JSON.stringify(userObj));
    else localStorage.removeItem(STORAGE.cachedUser);
  } catch {
    // ignore storage quota
  }
}

function getInitialUser() {
  if (localStorage.getItem(STORAGE.signedOut) === '1') return null;
  const cached = readCachedUser();
  if (cached) return cached;
  const savedRole = localStorage.getItem(STORAGE.dummyRole) || 'citizen';
  return DUMMY_USERS[savedRole] || DUMMY_USERS.citizen;
}

function matchDummyCredential(identifier, password) {
  const id = String(identifier || '').trim().toLowerCase();
  const pw = String(password || '');
  return DUMMY_CREDENTIALS.find(
    (c) =>
      (c.email.toLowerCase() === id || (c.phone && c.phone === identifier?.trim())) &&
      c.password === pw
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getInitialUser());
  const [token, setToken] = useState(() => localStorage.getItem(STORAGE.token));
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [queuedCount, setQueuedCount] = useState(() => getOfflineQueue().length);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const persistUser = useCallback((nextUser) => {
    setUser(nextUser);
    saveCachedUser(nextUser);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine || !localStorage.getItem(STORAGE.token)) return 0;
    const queue = getOfflineQueue();
    let synced = 0;
    for (const entry of queue) {
      try {
        const fd = buildFormDataFromQueued(entry);
        await api.post('/api/reports', fd);
        removeOfflineReport(entry.localId);
        synced += 1;
      } catch {
        // leave in queue to retry later
      }
    }
    setQueuedCount(getOfflineQueue().length);
    return synced;
  }, []);

  // Automatically upgrade a local dummy session to a real backend JWT when the API server is running
  const hydrateRealTokenForDummy = useCallback(async (role) => {
    if (localStorage.getItem(STORAGE.signedOut) === '1') return;
    if (localStorage.getItem(STORAGE.token)) return;
    const cred = DUMMY_CREDENTIALS.find((c) => c.role === role) || DUMMY_CREDENTIALS[0];
    try {
      const { data } = await api.post('/api/auth/login', {
        identifier: cred.email,
        password: cred.password,
      });
      if (data?.token && data?.user) {
        localStorage.setItem(STORAGE.token, data.token);
        setToken(data.token);
        persistUser(data.user);
      }
    } catch {
      // Backend offline — stay cleanly on local dummy session
    }
  }, [persistUser]);

  const refreshMe = useCallback(async () => {
    const saved = localStorage.getItem(STORAGE.token);
    if (!saved) {
      const initial = getInitialUser();
      persistUser(initial);
      if (initial) await hydrateRealTokenForDummy(initial.role);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/api/auth/me');
      persistUser(data.user);
      setToken(saved);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem(STORAGE.token);
        setToken(null);
        const fallback = getInitialUser();
        if (fallback) await hydrateRealTokenForDummy(fallback.role);
      }
    } finally {
      setLoading(false);
    }
  }, [persistUser, hydrateRealTokenForDummy]);

  useEffect(() => {
    if (localStorage.getItem(STORAGE.signedOut) === '1') return;
    if (localStorage.getItem(STORAGE.token)) {
      refreshMe();
    } else {
      const savedRole = localStorage.getItem(STORAGE.dummyRole) || 'citizen';
      hydrateRealTokenForDummy(savedRole);
    }
  }, [refreshMe, hydrateRealTokenForDummy]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    const onQueue = () => setQueuedCount(getOfflineQueue().length);
    const onUnauth = () => {
      if (!localStorage.getItem(STORAGE.token)) return;
      localStorage.removeItem(STORAGE.token);
      setToken(null);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('cityease:queue-updated', onQueue);
    window.addEventListener('cityease:unauthorized', onUnauth);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('cityease:queue-updated', onQueue);
      window.removeEventListener('cityease:unauthorized', onUnauth);
    };
  }, [syncOfflineQueue]);

  const finishAuth = (newToken, newUser) => {
    localStorage.removeItem(STORAGE.signedOut);
    localStorage.removeItem(STORAGE.dummyRole);
    localStorage.setItem(STORAGE.token, newToken);
    setToken(newToken);
    persistUser(newUser);
    setAuthModalOpen(false);
    syncOfflineQueue();
    return newUser;
  };

  const loginAsDummy = (role = 'citizen', overrides = {}) => {
    const base = DUMMY_USERS[role] || DUMMY_USERS.citizen;
    const dummy = { ...base, ...overrides };
    localStorage.removeItem(STORAGE.token);
    localStorage.removeItem(STORAGE.signedOut);
    localStorage.setItem(STORAGE.dummyRole, role);
    setToken(null);
    persistUser(dummy);
    setAuthModalOpen(false);
    return dummy;
  };

  const loginWithPassword = async (identifier, password) => {
    try {
      const { data } = await api.post('/api/auth/login', { identifier, password });
      return finishAuth(data.token, data.user);
    } catch (err) {
      const match = matchDummyCredential(identifier, password);
      if (match && (!err.response || err.response?.status >= 500)) {
        return loginAsDummy(match.role);
      }
      throw err;
    }
  };

  const requestOtp = async (phone) => {
    try {
      const { data } = await api.post('/api/auth/otp/request', { phone });
      return data;
    } catch (err) {
      if (!err.response || err.response.status >= 500) {
        return { ok: true, devOtp: '123456', offlineDemo: true };
      }
      throw err;
    }
  };

  const verifyOtp = async (phone, code, name) => {
    try {
      const { data } = await api.post('/api/auth/otp/verify', { phone, code, name });
      return finishAuth(data.token, data.user);
    } catch (err) {
      if ((!err.response || err.response.status >= 500) && String(code).trim() === '123456') {
        return loginAsDummy('citizen', {
          phone: phone.trim(),
          ...(name?.trim() ? { name: name.trim() } : {}),
        });
      }
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem(STORAGE.token);
    localStorage.removeItem(STORAGE.cachedUser);
    localStorage.removeItem(STORAGE.dummyRole);
    localStorage.setItem(STORAGE.signedOut, '1');
    setToken(null);
    setUser(null);
  };

  const updateLocationConsent = async (consent) => {
    if (user?.isDummy && !token) {
      const updated = { ...user, locationConsent: consent };
      persistUser(updated);
      return updated;
    }
    const { data } = await api.patch('/api/auth/profile', { locationConsent: consent });
    persistUser({ ...user, ...data.user });
    return data.user;
  };

  const pushCurrentLocation = async (lat, lng, consent = true) => {
    if (token) {
      await api.post('/api/auth/location', { lat, lng, consent });
    }
    const updated = user
      ? {
          ...user,
          locationConsent: consent,
          lastLocation: { type: 'Point', coordinates: [lng, lat] },
          lastLocationAt: new Date().toISOString(),
        }
      : null;
    if (updated) persistUser(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isOnline,
        queuedCount,
        authModalOpen,
        setAuthModalOpen,
        loginAsDummy,
        loginWithPassword,
        requestOtp,
        verifyOtp,
        logout,
        refreshMe,
        updateLocationConsent,
        pushCurrentLocation,
        syncOfflineQueue,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
