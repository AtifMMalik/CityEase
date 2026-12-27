import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, MapPin, X, CheckCircle2 } from 'lucide-react';
import { Button, Card, PageHeader, ErrorBanner } from '../shared/components/UI';
import LocationPickerMap from '../shared/components/LocationPickerMap';
import { CITY_CENTER, GRIEVANCE_CATEGORIES } from '../shared/constants';
import { STRINGS } from '../shared/strings';
import { compressImageFile } from '../shared/imageCompress';
import { enqueueOfflineReport } from '../shared/offlineQueue';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

export default function GrievancePage() {
  const navigate = useNavigate();
  const { user, setAuthModalOpen, isOnline, pushCurrentLocation } = useAuth();

  const [category, setCategory] = useState(GRIEVANCE_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState(CITY_CENTER.lat);
  const [lng, setLng] = useState(CITY_CENTER.lng);
  const [address, setAddress] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [locLoading, setLocLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedReport, setSubmittedReport] = useState(null);
  const [savedOffline, setSavedOffline] = useState(false);

  useEffect(() => {
    document.title = 'File Grievance | CityEase';
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser. Drag the pin on the map instead.');
      return;
    }
    setLocLoading(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLat(nextLat);
        setLng(nextLng);
        setLocLoading(false);
        if (user) pushCurrentLocation(nextLat, nextLng, true).catch(() => {});
      },
      () => {
        setLocLoading(false);
        setError('Could not get GPS fix. You can tap or drag the pin on the map.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleFileChange = async (e) => {
    const selected = Array.from(e.target.files || []);
    const remaining = Math.max(0, 3 - files.length);
    const toAdd = selected.slice(0, remaining);
    const compressed = [];
    for (const f of toAdd) {
      compressed.push(await compressImageFile(f));
    }
    setFiles((prev) => [...prev, ...compressed]);
    setPreviews((prev) => [...prev, ...compressed.map((f) => URL.createObjectURL(f))]);
    e.target.value = '';
  };

  const removePhoto = (idx) => {
    URL.revokeObjectURL(previews[idx]);
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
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
      type: 'grievance',
      category,
      title: title.trim(),
      description: description.trim(),
      lat,
      lng,
      address: address.trim() || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    };

    if (!isOnline) {
      await enqueueOfflineReport(fields, files);
      setSavedOffline(true);
      setSubmitting(false);
      return;
    }

    try {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v)));
      files.forEach((f) => fd.append('media', f));
      const { data } = await api.post('/api/reports', fd);
      setSubmittedReport(data.report);
    } catch (err) {
      if (!err.response) {
        await enqueueOfflineReport(fields, files);
        setSavedOffline(true);
      } else {
        setError(err.response?.data?.error || 'Could not submit grievance.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedReport || savedOffline) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#E5F3ED] border border-accent-soft-border text-accent-text flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-text m-0">
          {savedOffline ? 'Saved Offline (Not sent yet)' : 'Grievance Submitted'}
        </h1>
        {submittedReport ? (
          <>
            <p className="text-sm text-muted m-0">
              Tracking ID:{' '}
              <strong className="font-mono tabular-nums text-primary">
                #{submittedReport.trackingId}
              </strong>
            </p>
            <p className="text-xs text-muted m-0">
              Routed to{' '}
              <strong className="text-text">
                {submittedReport.departmentId?.name || 'assigned ward office'}
              </strong>
              .
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              <Button onClick={() => navigate(`/reports/${submittedReport._id}`)}>
                Track Report
              </Button>
              <Button variant="secondary" onClick={() => navigate('/')}>
                Back to Home
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted m-0 max-w-sm mx-auto">
              Your report is queued on this device and will upload automatically when your connection returns.
            </p>
            <Button onClick={() => navigate('/reports')}>View My Reports</Button>
          </>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="01 / Grievance"
        title="File a Grievance"
        description="Automatically routed to the responsible ward office."
        backTo="/"
        backLabel="Back to Home"
      />

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="p-5 space-y-4">
          <div>
            <label htmlFor="grv-category" className="block text-[13px] font-semibold text-text mb-1.5">
              Category
            </label>
            <select
              id="grv-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="control-input"
            >
              {GRIEVANCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="grv-title" className="block text-[13px] font-semibold text-text mb-1.5">
              Title
            </label>
            <input
              id="grv-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Broken streetlight outside Block C park"
              className="control-input"
            />
          </div>

          <div>
            <label htmlFor="grv-desc" className="block text-[13px] font-semibold text-text mb-1.5">
              Description
            </label>
            <textarea
              id="grv-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share brief details that help the field crew find and fix it."
              className="control-input"
            />
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-text m-0">Photos (up to 3)</h2>
            <span className="text-xs font-mono tabular-nums text-muted">
              {files.length}/3 added · compressed on device
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {previews.map((src, idx) => (
              <div
                key={src}
                className="relative aspect-square rounded-xl overflow-hidden border border-border"
              >
                <img src={src} alt={`Attachment ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePhoto(idx)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#14171D]/80 text-white flex items-center justify-center cursor-pointer hover:bg-[#14171D]"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            {files.length < 3 && (
              <label className="aspect-square rounded-xl border-2 border-dashed border-[#B9B4A6] bg-surface-subtle hover:border-[#A84D31] hover:bg-[#F8EAE4]/40 flex flex-col items-center justify-center text-muted hover:text-[#A84D31] cursor-pointer text-xs font-semibold gap-1.5 transition-colors">
                <Camera className="w-5 h-5" aria-hidden="true" />
                <span>Add photo</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-text m-0">Location</h2>
            <Button size="sm" variant="secondary" loading={locLoading} onClick={handleUseMyLocation}>
              <MapPin className="w-4 h-4 text-accent-text" aria-hidden="true" />
              Use my GPS
            </Button>
          </div>
          <p className="text-xs text-muted leading-relaxed m-0">
            {STRINGS.locationConsent.reason}
          </p>
          <LocationPickerMap
            lat={lat}
            lng={lng}
            searchable
            trackLive
            onChange={(nextLat, nextLng) => {
              setLat(nextLat);
              setLng(nextLng);
            }}
            onAddressChange={(label) => setAddress(label)}
          />
          <div>
            <label htmlFor="grv-address" className="block text-xs font-semibold text-muted mb-1.5">
              Landmark or address (optional)
            </label>
            <input
              id="grv-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={`${lat.toFixed(4)}, ${lng.toFixed(4)}`}
              className="control-input"
            />
          </div>
        </Card>

        <Button type="submit" variant="terracotta" loading={submitting} className="w-full" size="lg">
          {user ? 'Submit Grievance' : 'Sign in & Submit Grievance'}
        </Button>
      </form>
    </div>
  );
}
