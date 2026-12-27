import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Camera, MapPin, X, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Button, Card, ErrorBanner } from '../shared/components/UI';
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
      <Card className="p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#E6F6F3] text-[#0F9D8A] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[#0B3D5C]">
          {savedOffline ? 'Saved Offline (Not sent yet)' : 'Grievance Submitted'}
        </h1>
        {submittedReport ? (
          <>
            <p className="text-sm text-[#52606D]">
              Tracking ID: <strong className="font-mono text-[#0B3D5C]">{submittedReport.trackingId}</strong>
            </p>
            <p className="text-xs text-[#52606D]">
              Routed to <strong>{submittedReport.departmentId?.name || 'assigned ward office'}</strong>.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <Button onClick={() => navigate(`/reports/${submittedReport._id}`)}>Track Report</Button>
              <Button variant="secondary" onClick={() => navigate('/')}>Back to Home</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-[#52606D]">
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
      <div className="flex items-center gap-2">
        <Link to="/" aria-label="Back to Home" className="w-10 h-10 rounded-lg hover:bg-[#EBF2F6] inline-flex items-center justify-center text-[#0B3D5C]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-[#0B3D5C]">File a Grievance</h1>
          <p className="text-xs text-[#52606D]">Automatically routed to the responsible ward office.</p>
        </div>
      </div>

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="p-4 space-y-4">
          <div>
            <label htmlFor="grv-category" className="block text-sm font-medium text-[#17202A] mb-1">
              Category
            </label>
            <select
              id="grv-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm bg-white"
            >
              {GRIEVANCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="grv-title" className="block text-sm font-medium text-[#17202A] mb-1">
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
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>

          <div>
            <label htmlFor="grv-desc" className="block text-sm font-medium text-[#17202A] mb-1">
              Description
            </label>
            <textarea
              id="grv-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share brief details that help the field crew find and fix it."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#17202A]">Photos (up to 3)</h2>
            <span className="text-xs text-[#52606D]">{files.length}/3 added · compressed on device</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {previews.map((src, idx) => (
              <div key={src} className="relative aspect-square rounded-lg overflow-hidden border border-[#E2E8F0]">
                <img src={src} alt={`Attachment ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePhoto(idx)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {files.length < 3 && (
              <label className="aspect-square rounded-lg border-2 border-dashed border-[#CBD5E1] hover:border-[#0B3D5C] flex flex-col items-center justify-center text-[#52606D] cursor-pointer text-xs font-medium gap-1">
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

        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#17202A]">Location</h2>
            <Button size="sm" variant="secondary" loading={locLoading} onClick={handleUseMyLocation}>
              <MapPin className="w-4 h-4" aria-hidden="true" />
              Use my GPS
            </Button>
          </div>
          <p className="text-xs text-[#52606D]">{STRINGS.locationConsent.reason}</p>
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
            <label htmlFor="grv-address" className="block text-xs font-medium text-[#52606D] mb-1">
              Landmark or address (optional)
            </label>
            <input
              id="grv-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={`${lat.toFixed(4)}, ${lng.toFixed(4)}`}
              className="w-full px-3 py-2 min-h-[44px] rounded-lg border border-[#CBD5E1] text-sm"
            />
          </div>
        </Card>

        <Button type="submit" loading={submitting} className="w-full" size="lg">
          {user ? 'Submit Grievance' : 'Sign in & Submit Grievance'}
        </Button>
      </form>
    </div>
  );
}
