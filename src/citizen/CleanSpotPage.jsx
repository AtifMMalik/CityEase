import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, MapPin, ThumbsUp, CheckCircle2, X } from 'lucide-react';
import { Button, Card, PageHeader, ErrorBanner, StatusBadge } from '../shared/components/UI';
import LocationPickerMap from '../shared/components/LocationPickerMap';
import { CITY_CENTER, GARBAGE_CATEGORIES } from '../shared/constants';
import { compressImageFile } from '../shared/imageCompress';
import { enqueueOfflineReport } from '../shared/offlineQueue';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function CleanSpotPage() {
  const navigate = useNavigate();
  const { user, setAuthModalOpen, isOnline } = useAuth();

  const [category, setCategory] = useState(GARBAGE_CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [lat, setLat] = useState(CITY_CENTER.lat);
  const [lng, setLng] = useState(CITY_CENTER.lng);
  const [duplicate, setDuplicate] = useState(null);
  const [dismissedDup, setDismissedDup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [supporting, setSupporting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [savedOffline, setSavedOffline] = useState(false);

  useEffect(() => {
    document.title = 'CleanSpot | CityEase';
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(Number(pos.coords.latitude.toFixed(6)));
          setLng(Number(pos.coords.longitude.toFixed(6)));
        },
        () => {},
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  }, []);

  const checkNearby = useCallback(async (checkLat, checkLng) => {
    if (!user || !isOnline) return;
    try {
      const { data } = await api.get('/api/reports/nearby', {
        params: { lat: checkLat, lng: checkLng, radius: 30 },
      });
      setDuplicate(data.duplicate || null);
      setDismissedDup(false);
    } catch {
      setDuplicate(null);
    }
  }, [user, isOnline]);

  useEffect(() => {
    const t = setTimeout(() => checkNearby(lat, lng), 400);
    return () => clearTimeout(t);
  }, [lat, lng, checkNearby]);

  const handlePhoto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const compressed = await compressImageFile(f);
    setFile(compressed);
    setPreview(URL.createObjectURL(compressed));
    e.target.value = '';
  };

  const handleMeToo = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSupporting(true);
    try {
      const { data } = await api.post(`/api/reports/${duplicate._id}/support`);
      setDuplicate((prev) => ({ ...prev, supporterCount: data.supporterCount, userSupported: true }));
    } catch (err) {
      setError(err.response?.data?.error || 'Could not add support.');
    } finally {
      setSupporting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setError('');
    setSubmitting(true);

    const fields = {
      type: 'garbage',
      category,
      title: `${category} reported`,
      description: note.trim(),
      lat,
      lng,
      address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    };

    if (!isOnline) {
      await enqueueOfflineReport(fields, file ? [file] : []);
      setSavedOffline(true);
      setSubmitting(false);
      return;
    }

    try {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v)));
      if (file) fd.append('media', file);
      const { data } = await api.post('/api/reports', fd);
      setDone(data.report);
    } catch (err) {
      if (!err.response) {
        await enqueueOfflineReport(fields, file ? [file] : []);
        setSavedOffline(true);
      } else {
        setError(err.response?.data?.error || 'Could not submit CleanSpot report.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (done || savedOffline) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#E5F3ED] border border-accent-soft-border text-accent-text flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-text m-0">
          {savedOffline ? 'Saved Offline (Not sent yet)' : 'CleanSpot Reported'}
        </h1>
        {done ? (
          <>
            <p className="text-sm text-muted m-0">
              Tracking ID:{' '}
              <strong className="font-mono tabular-nums text-primary">#{done.trackingId}</strong>
            </p>
            <p className="text-xs text-muted m-0">
              Routed to{' '}
              <strong className="text-text">
                {done.departmentId?.name || 'municipal ward'}
              </strong>
              . Resolution requires an after photo.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              <Button onClick={() => navigate(`/reports/${done._id}`)}>Track Report</Button>
              <Button variant="secondary" onClick={() => navigate('/')}>Home</Button>
            </div>
          </>
        ) : (
          <Button onClick={() => navigate('/reports')}>View My Reports</Button>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="02 / CleanSpot"
        title="Report Waste & Litter"
        description="Snap a photo of garbage to alert the ward sanitation crew."
        backTo="/"
        backLabel="Back to Home"
      />

      <ErrorBanner message={error} />

      {/* Duplicate Detection Card (within 30 m) */}
      {duplicate && !dismissedDup && (
        <Card className="p-4 border-accent-soft-border bg-accent-soft space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-bold text-accent-text uppercase tracking-wider">
                Existing Report Within 30 m
              </div>
              <div className="text-sm font-bold text-text">{duplicate.title}</div>
              <div className="text-xs text-muted flex flex-wrap items-center gap-2 pt-0.5">
                <span className="font-mono tabular-nums font-semibold">#{duplicate.trackingId}</span>
                <StatusBadge status={duplicate.status} />
                <span className="font-medium tabular-nums">
                  {duplicate.supporterCount || 1} supporter(s)
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="accent"
              size="sm"
              loading={supporting}
              onClick={handleMeToo}
              disabled={duplicate.userSupported}
            >
              <ThumbsUp className="w-4 h-4" aria-hidden="true" />
              {duplicate.userSupported ? 'Supported (Me too!)' : 'Me too (Add support)'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDismissedDup(true)}>
              Report as separate issue
            </Button>
          </div>
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-text m-0">Photo</h2>
          {preview ? (
            <div className="relative rounded-xl overflow-hidden border border-border">
              <img src={preview} alt="Garbage spot" className="w-full max-h-64 object-cover" />
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(preview);
                  setFile(null);
                  setPreview('');
                }}
                aria-label="Remove photo"
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#14171D]/80 text-white flex items-center justify-center cursor-pointer hover:bg-[#14171D]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <label className="w-full py-9 rounded-xl border-2 border-dashed border-[#B9B4A6] bg-surface-subtle hover:border-[#3B6353] hover:bg-[#E7F0EC]/50 flex flex-col items-center gap-2 text-sm font-semibold text-[#3B6353] cursor-pointer transition-colors">
              <Camera className="w-7 h-7" aria-hidden="true" />
              <span>Take or upload photo</span>
              <span className="text-[11.5px] font-normal text-muted">
                Automatically compressed on device
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhoto}
                className="sr-only"
              />
            </label>
          )}
        </Card>

        <Card className="p-5 space-y-3.5">
          <div>
            <label htmlFor="clean-category" className="block text-[13px] font-semibold text-text mb-1.5">
              Waste type
            </label>
            <select
              id="clean-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="control-input"
            >
              {GARBAGE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="clean-note" className="block text-[13px] font-semibold text-text mb-1.5">
              Note <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea
              id="clean-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Beside main gate, blocking footpath"
              className="control-input"
            />
          </div>
        </Card>

        <Card className="p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-text m-0">Location (auto-routed by ward)</h2>
            <span className="text-xs font-mono tabular-nums text-muted flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </span>
          </div>
          <LocationPickerMap
            lat={lat}
            lng={lng}
            searchable
            trackLive
            onChange={(la, ln) => {
              setLat(la);
              setLng(ln);
            }}
          />
        </Card>

        <Button type="submit" variant="accent" loading={submitting} size="lg" className="w-full">
          {user ? 'Send CleanSpot Report' : 'Sign in & Send Report'}
        </Button>
      </form>
    </div>
  );
}
