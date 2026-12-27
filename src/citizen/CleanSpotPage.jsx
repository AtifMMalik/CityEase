import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, MapPin, ThumbsUp, CheckCircle2, X } from 'lucide-react';
import { Button, Card, ErrorBanner, StatusBadge } from '../shared/components/UI';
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

  // Check for existing open garbage report within 30 m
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
      <Card className="p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#E6F6F3] text-[#0F9D8A] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#0B3D5C]">
          {savedOffline ? 'Saved Offline (Not sent yet)' : 'CleanSpot Reported'}
        </h1>
        {done ? (
          <>
            <p className="text-sm text-[#52606D]">
              Tracking ID: <strong className="font-mono text-[#0B3D5C]">{done.trackingId}</strong>
            </p>
            <p className="text-xs text-[#52606D]">
              Routed to <strong>{done.departmentId?.name || 'municipal ward'}</strong>. Resolution requires an after photo.
            </p>
            <div className="flex gap-2 justify-center pt-2">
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
      <div className="flex items-center gap-2">
        <Link to="/" aria-label="Back to Home" className="w-10 h-10 rounded-lg hover:bg-[#EBF2F6] inline-flex items-center justify-center text-[#0B3D5C]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-[#0B3D5C]">CleanSpot</h1>
          <p className="text-xs text-[#52606D]">Snap a photo of garbage to alert the ward sanitation crew.</p>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* Duplicate Detection Card (within 30 m) */}
      {duplicate && !dismissedDup && (
        <Card className="p-4 border-[#9ADACD] bg-[#E6F6F3] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#0B6E5F] uppercase tracking-wider">
                Existing Report Within 30 m
              </div>
              <div className="text-sm font-semibold text-[#17202A] mt-0.5">{duplicate.title}</div>
              <div className="text-xs text-[#52606D] mt-0.5 flex items-center gap-2">
                <span className="font-mono">{duplicate.trackingId}</span>
                <StatusBadge status={duplicate.status} />
                <span>{duplicate.supporterCount || 1} supporter(s)</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="accent" size="sm" loading={supporting} onClick={handleMeToo} disabled={duplicate.userSupported}>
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
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#17202A]">Photo</h2>
          {preview ? (
            <div className="relative rounded-lg overflow-hidden border border-[#E2E8F0]">
              <img src={preview} alt="Garbage spot" className="w-full max-h-64 object-cover" />
              <button
                type="button"
                onClick={() => { URL.revokeObjectURL(preview); setFile(null); setPreview(''); }}
                aria-label="Remove photo"
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="w-full py-8 rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#0F9D8A] flex flex-col items-center gap-2 text-sm font-medium text-[#0F9D8A] cursor-pointer">
              <Camera className="w-7 h-7" aria-hidden="true" />
              <span>Take or upload photo</span>
              <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="sr-only" />
            </label>
          )}
        </Card>

        <Card className="p-4 space-y-3">
          <div>
            <label htmlFor="clean-category" className="block text-sm font-medium text-[#17202A] mb-1">
              Waste type
            </label>
            <select
              id="clean-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
            >
              {GARBAGE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="clean-note" className="block text-sm font-medium text-[#17202A] mb-1">
              Note (optional)
            </label>
            <textarea
              id="clean-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Beside main gate, blocking footpath"
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#17202A]">Location (auto-routed by ward)</h2>
            <span className="text-xs text-[#52606D] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </span>
          </div>
          <LocationPickerMap
            lat={lat}
            lng={lng}
            searchable
            trackLive
            onChange={(la, ln) => { setLat(la); setLng(ln); }}
          />
        </Card>

        <Button type="submit" variant="accent" loading={submitting} size="lg" className="w-full">
          {user ? 'Send CleanSpot Report' : 'Sign in & Send Report'}
        </Button>
      </form>
    </div>
  );
}
