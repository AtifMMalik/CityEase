import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Camera, ShieldCheck, Lock, CheckCircle2, X, MapPin } from 'lucide-react';
import { Button, Card, Call112Button, ErrorBanner } from '../shared/components/UI';
import { CITY_CENTER, SAFEREPORT_TYPES } from '../shared/constants';
import { compressImageFile, validateVideoFile } from '../shared/imageCompress';
import { enqueueOfflineReport } from '../shared/offlineQueue';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function SafeReportPage() {
  const navigate = useNavigate();
  const { user, setAuthModalOpen, isOnline } = useAuth();
  const cameraInputRef = useRef(null);

  const [selected, setSelected] = useState(null); // SAFEREPORT_TYPES item
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [isVideo, setIsVideo] = useState(false);
  const [description, setDescription] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [briberyOffice, setBriberyOffice] = useState('');
  const [amountDemanded, setAmountDemanded] = useState('');
  const [lat, setLat] = useState(CITY_CENTER.lat);
  const [lng, setLng] = useState(CITY_CENTER.lng);
  const [capturedAt, setCapturedAt] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [savedOffline, setSavedOffline] = useState(false);

  useEffect(() => {
    document.title = 'SafeReport | CityEase';
  }, []);

  const captureLocation = () => {
    setCapturedAt(new Date().toLocaleString());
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
  };

  // One tap on a type opens camera immediately and attaches location & time
  const handleSelectType = (item) => {
    setSelected(item);
    setError('');
    captureLocation();
    // Open native camera on next frame
    setTimeout(() => {
      if (cameraInputRef.current) cameraInputRef.current.click();
    }, 50);
  };

  const handleMediaPicked = async (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError('');

    if (picked.type.startsWith('video/')) {
      const check = await validateVideoFile(picked, 30, 25 * 1024 * 1024);
      if (!check.ok) {
        setError(check.error);
        e.target.value = '';
        return;
      }
      setFile(picked);
      setIsVideo(true);
      setPreview(URL.createObjectURL(picked));
    } else if (picked.type.startsWith('image/')) {
      const compressed = await compressImageFile(picked);
      setFile(compressed);
      setIsVideo(false);
      setPreview(URL.createObjectURL(compressed));
    } else {
      setError('Please select a photo or MP4/WebM video.');
    }
    e.target.value = '';
  };

  const clearMedia = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview('');
    setIsVideo(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSubmitting(true);
    setError('');

    const isBribery = selected.type === 'bribery';
    const fields = {
      type: selected.type,
      category: selected.id,
      title: isBribery
        ? `Bribery complaint${briberyOffice ? ` — ${briberyOffice}` : ''}`
        : `${selected.label} incident reported`,
      description: description.trim(),
      lat,
      lng,
      address: `Captured ${capturedAt || new Date().toLocaleString()}`,
      anonymous: isBribery ? String(anonymous) : 'false',
      briberyOffice: isBribery ? briberyOffice.trim() : '',
      amountDemanded: isBribery && amountDemanded ? Number(amountDemanded) : '',
    };

    if (!isOnline) {
      await enqueueOfflineReport(fields, file ? [file] : []);
      setSavedOffline(true);
      setSubmitting(false);
      return;
    }

    try {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, String(v));
      });
      if (file) fd.append('media', file);
      const { data } = await api.post('/api/reports', fd);
      setDone(data.report);
    } catch (err) {
      if (!err.response) {
        await enqueueOfflineReport(fields, file ? [file] : []);
        setSavedOffline(true);
      } else {
        setError(err.response?.data?.error || 'Could not send report.');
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
          {savedOffline ? 'Saved Offline (Not sent yet)' : 'SafeReport Received'}
        </h1>
        {done ? (
          <>
            <p className="text-sm text-[#52606D]">
              Tracking ID: <strong className="font-mono text-[#0B3D5C]">{done.trackingId}</strong>
            </p>
            <p className="text-xs text-[#52606D]">
              {done.type === 'bribery'
                ? 'Routed exclusively to the State Vigilance Bureau (never police).'
                : `Routed to ${done.departmentId?.name || 'your jurisdiction police station'}.`}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <Button onClick={() => navigate(`/reports/${done._id}`)}>View Status</Button>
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
          <h1 className="text-xl font-bold text-[#0B3D5C]">SafeReport</h1>
          <p className="text-xs text-[#52606D]">Crime & corruption reporting — no public feed or public map.</p>
        </div>
      </div>

      {/* Mandatory Call 112 Banner on every crime/emergency screen */}
      <Card className="p-3.5 bg-[#FCEBEC] border-[#F2B8BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-[#8E2226]">
          <strong className="block text-sm">In immediate danger?</strong>
          SafeReport does not replace police dispatch. Call emergency services immediately.
        </div>
        <Call112Button compact className="shrink-0" />
      </Card>

      {/* Hidden camera input triggered directly on one tap */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime"
        capture="environment"
        onChange={handleMediaPicked}
        className="sr-only"
      />

      <ErrorBanner message={error} />

      {!selected ? (
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-[#17202A]">Tap incident type to open camera</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAFEREPORT_TYPES.map((item) => {
              const isBribery = item.type === 'bribery';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectType(item)}
                  className={`text-left p-4 rounded-lg border transition-colors cursor-pointer min-h-[76px] ${
                    isBribery
                      ? 'bg-[#FDF5E3] border-[#F2D99C] hover:border-[#E8A317]'
                      : 'bg-white border-[#E2E8F0] hover:border-[#0B3D5C]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#17202A]">{item.label}</span>
                    {isBribery ? (
                      <Lock className="w-4 h-4 text-[#8C5E04]" aria-hidden="true" />
                    ) : (
                      <Camera className="w-4 h-4 text-[#0B3D5C]" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs text-[#52606D] mt-1">{item.desc}</p>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#52606D] flex items-center gap-1.5 pt-1">
            <ShieldCheck className="w-4 h-4 text-[#0F9D8A] shrink-0" aria-hidden="true" />
            Reports are private. Video limit: 30 seconds / 25 MB.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#52606D]">
                  {selected.type === 'bribery' ? 'Vigilance Only (Private)' : 'Police Jurisdiction Report'}
                </div>
                <div className="text-base font-bold text-[#0B3D5C]">{selected.label}</div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { clearMedia(); setSelected(null); }}>
                Change
              </Button>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-[#52606D]">
              <MapPin className="w-3.5 h-3.5 text-[#0F9D8A]" aria-hidden="true" />
              <span>Location attached ({lat.toFixed(4)}, {lng.toFixed(4)}) · {capturedAt}</span>
            </div>

            {/* Camera evidence preview */}
            {preview ? (
              <div className="relative rounded-lg overflow-hidden border border-[#E2E8F0] bg-black">
                {isVideo ? (
                  <video src={preview} controls className="w-full max-h-64" />
                ) : (
                  <img src={preview} alt="Captured evidence" className="w-full max-h-64 object-contain" />
                )}
                <button
                  type="button"
                  onClick={clearMedia}
                  aria-label="Remove evidence"
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="w-full py-6 rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#0B3D5C] flex flex-col items-center gap-1.5 text-sm font-medium text-[#0B3D5C] cursor-pointer"
              >
                <Camera className="w-6 h-6" aria-hidden="true" />
                <span>Capture Photo or Video (max 30 s / 25 MB)</span>
              </button>
            )}
          </Card>

          {selected.type === 'bribery' && (
            <Card className="p-4 space-y-3 border-[#F2D99C] bg-[#FFFDF7]">
              <h2 className="text-sm font-semibold text-[#8C5E04]">Vigilance Details</h2>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymous}
                  onChange={(e) => setAnonymous(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#0B3D5C]"
                />
                <span className="text-sm text-[#17202A]">
                  <strong>Anonymous to officers</strong>
                  <span className="block text-xs text-[#52606D]">
                    Your name, phone, and email are stripped from officer & admin views and API responses.
                  </span>
                </span>
              </label>

              <div>
                <label htmlFor="bribe-office" className="block text-xs font-medium text-[#17202A] mb-1">
                  Government office / counter (optional)
                </label>
                <input
                  id="bribe-office"
                  type="text"
                  value={briberyOffice}
                  onChange={(e) => setBriberyOffice(e.target.value)}
                  placeholder="e.g., Building Permit Desk"
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
                />
              </div>
              <div>
                <label htmlFor="bribe-amount" className="block text-xs font-medium text-[#17202A] mb-1">
                  Amount demanded (optional)
                </label>
                <input
                  id="bribe-amount"
                  type="number"
                  min="0"
                  value={amountDemanded}
                  onChange={(e) => setAmountDemanded(e.target.value)}
                  placeholder="e.g., 2000"
                  className="w-full px-3 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
                />
              </div>
            </Card>
          )}

          <Card className="p-4">
            <label htmlFor="safe-desc" className="block text-sm font-medium text-[#17202A] mb-1">
              Additional note (optional)
            </label>
            <textarea
              id="safe-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Any helpful context (vehicle plate, landmark, time)..."
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] text-sm"
            />
          </Card>

          <Button type="submit" loading={submitting} size="lg" className="w-full">
            {user ? 'Send SafeReport' : 'Sign in & Send SafeReport'}
          </Button>
        </form>
      )}
    </div>
  );
}
