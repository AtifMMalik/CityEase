import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ShieldCheck, Lock, CheckCircle2, X, MapPin } from 'lucide-react';
import { Button, Card, PageHeader, Call112Button, ErrorBanner } from '../shared/components/UI';
import { CITY_CENTER, SAFEREPORT_TYPES } from '../shared/constants';
import { compressImageFile, validateVideoFile } from '../shared/imageCompress';
import { enqueueOfflineReport } from '../shared/offlineQueue';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function SafeReportPage() {
  const navigate = useNavigate();
  const { user, setAuthModalOpen, isOnline } = useAuth();
  const cameraInputRef = useRef(null);

  const [selected, setSelected] = useState(null);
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

  const handleSelectType = (item) => {
    setSelected(item);
    setError('');
    captureLocation();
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
      <Card className="p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#E5F3ED] border border-accent-soft-border text-accent-text flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-text m-0">
          {savedOffline ? 'Saved Offline (Not sent yet)' : 'SafeReport Received'}
        </h1>
        {done ? (
          <>
            <p className="text-sm text-muted m-0">
              Tracking ID:{' '}
              <strong className="font-mono tabular-nums text-primary">#{done.trackingId}</strong>
            </p>
            <p className="text-xs text-muted m-0">
              {done.type === 'bribery'
                ? 'Routed exclusively to the State Vigilance Bureau (never police).'
                : `Routed to ${done.departmentId?.name || 'your jurisdiction police station'}.`}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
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
      <PageHeader
        eyebrow="03 / SafeReport"
        title="Private Safety Reporting"
        description="Crime & corruption reporting — no public feed or public map."
        backTo="/"
        backLabel="Back to Home"
      />

      {/* Emergency Call 112 Banner */}
      <Card className="p-4 bg-emergency-soft border-emergency-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-emergency-text leading-relaxed">
          <strong className="block text-sm font-bold">In immediate danger?</strong>
          SafeReport does not replace police dispatch. Call emergency services immediately.
        </div>
        <Call112Button compact className="shrink-0 self-start sm:self-center" />
      </Card>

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
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-text m-0">
            Tap incident type to open camera
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAFEREPORT_TYPES.map((item) => {
              const isBribery = item.type === 'bribery';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectType(item)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer min-h-[82px] shadow-[0_1px_2px_rgba(20,23,29,0.03)] hover:-translate-y-0.5 ${
                    isBribery
                      ? 'bg-warning-soft border-warning-border hover:border-[#7A4F02]'
                      : 'bg-white border-border hover:border-primary hover:shadow-[0_8px_18px_-8px_rgba(20,23,29,0.12)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-text">{item.label}</span>
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isBribery ? 'bg-white/70 text-warning-text' : 'bg-primary-soft text-primary'
                      }`}
                    >
                      {isBribery ? (
                        <Lock className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Camera className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-muted mt-1.5 m-0 leading-snug">{item.desc}</p>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted flex items-center gap-2 pt-1 m-0">
            <ShieldCheck className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
            Reports are strictly private. Video limit: 30 seconds / 25 MB.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-muted">
                  {selected.type === 'bribery' ? 'Vigilance Only (Private)' : 'Police Jurisdiction Report'}
                </div>
                <div className="text-lg font-bold text-text">{selected.label}</div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  clearMedia();
                  setSelected(null);
                }}
              >
                Change
              </Button>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-muted">
              <MapPin className="w-3.5 h-3.5 text-accent-text shrink-0" aria-hidden="true" />
              <span>
                {lat.toFixed(4)}, {lng.toFixed(4)} · {capturedAt}
              </span>
            </div>

            {preview ? (
              <div className="relative rounded-xl overflow-hidden border border-border bg-[#14171D]">
                {isVideo ? (
                  <video src={preview} controls className="w-full max-h-64" />
                ) : (
                  <img
                    src={preview}
                    alt="Captured evidence"
                    className="w-full max-h-64 object-contain"
                  />
                )}
                <button
                  type="button"
                  onClick={clearMedia}
                  aria-label="Remove evidence"
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="w-full py-7 rounded-xl border-2 border-dashed border-[#B9B4A6] bg-surface-subtle hover:border-primary flex flex-col items-center gap-1.5 text-sm font-semibold text-primary cursor-pointer transition-colors"
              >
                <Camera className="w-6 h-6" aria-hidden="true" />
                <span>Capture Photo or Video (max 30 s / 25 MB)</span>
              </button>
            )}
          </Card>

          {selected.type === 'bribery' && (
            <Card className="p-5 space-y-3.5 border-warning-border bg-[#FEF9EC]">
              <h2 className="text-sm font-bold text-warning-text m-0">Vigilance Details</h2>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymous}
                  onChange={(e) => setAnonymous(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-primary"
                />
                <span className="text-sm text-text">
                  <strong>Anonymous to officers</strong>
                  <span className="block text-xs text-muted mt-0.5">
                    Your name, phone, and email are stripped from officer &amp; admin views and API responses.
                  </span>
                </span>
              </label>

              <div>
                <label htmlFor="bribe-office" className="block text-xs font-semibold text-text mb-1.5">
                  Government office / counter <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="bribe-office"
                  type="text"
                  value={briberyOffice}
                  onChange={(e) => setBriberyOffice(e.target.value)}
                  placeholder="e.g., Building Permit Desk"
                  className="control-input"
                />
              </div>
              <div>
                <label htmlFor="bribe-amount" className="block text-xs font-semibold text-text mb-1.5">
                  Amount demanded <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="bribe-amount"
                  type="number"
                  min="0"
                  value={amountDemanded}
                  onChange={(e) => setAmountDemanded(e.target.value)}
                  placeholder="e.g., 2000"
                  className="control-input tabular-nums"
                />
              </div>
            </Card>
          )}

          <Card className="p-5">
            <label htmlFor="safe-desc" className="block text-[13px] font-semibold text-text mb-1.5">
              Additional note <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea
              id="safe-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Any helpful context (vehicle plate, landmark, time)..."
              className="control-input"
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
