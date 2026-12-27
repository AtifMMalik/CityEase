import { useState, useEffect, useRef } from 'react';
import { Search, LocateFixed, Loader2, MapPin, X } from 'lucide-react';

/**
 * Free location search using OpenStreetMap Nominatim + Live GPS button.
 * No API key required.
 */
export default function MapPlaceSearch({
  onSelect,
  placeholder = 'Search place, hospital, road, or address...',
  showGpsButton = true,
  gpsLabel = 'Live GPS',
  className = '',
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [open, setOpen] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setGpsError('');
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5&q=${encodeURIComponent(trimmed)}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Search unavailable');
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setGpsError('Location search is temporarily unavailable.');
        }
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handlePick = (item) => {
    const lat = Number(Number(item.lat).toFixed(6));
    const lng = Number(Number(item.lon).toFixed(6));
    const shortLabel = (item.display_name || '').split(',').slice(0, 2).join(',').trim();
    setQuery(shortLabel);
    setOpen(false);
    setResults([]);
    onSelect?.({ lat, lng, label: shortLabel, fullAddress: item.display_name || shortLabel });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let label = 'Current Live Location';
        try {
          const rev = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
            { headers: { Accept: 'application/json' } }
          );
          if (rev.ok) {
            const data = await rev.json();
            if (data?.display_name) {
              label = data.display_name.split(',').slice(0, 2).join(',').trim();
            }
          }
        } catch {
          // keep fallback label
        }
        setQuery(label);
        setLocating(false);
        setOpen(false);
        onSelect?.({ lat, lng, label, fullAddress: label, isGps: true });
      },
      (err) => {
        setLocating(false);
        setGpsError(
          err.code === 1
            ? 'Location permission denied. Allow location access in your browser.'
            : 'Could not get a live GPS fix.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div ref={wrapRef} className={`relative space-y-1.5 ${className}`}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              const v = e.target.value;
              setQuery(v);
              if (v.trim().length < 3) {
                setResults([]);
                setOpen(false);
              }
            }}
            onFocus={() => {
              if (results.length > 0) setOpen(true);
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            className="control-compact w-full pl-9 pr-8 min-h-[42px]"
          />
          {searching ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary absolute right-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          ) : (
            query && (
              <button
                type="button"
                onClick={() => { setQuery(''); setResults([]); setOpen(false); }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-text cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )
          )}

          {open && results.length > 0 && (
            <ul
              className="absolute left-0 right-0 top-[calc(100%+4px)] z-[1000] bg-white border border-border-strong/60 rounded-xl shadow-[0_14px_32px_-8px_rgba(20,23,29,0.16)] max-h-56 overflow-y-auto thin-scroll m-0 p-1.5 list-none"
              role="listbox"
            >
              {results.map((item) => (
                <li key={item.place_id}>
                  <button
                    type="button"
                    onClick={() => handlePick(item)}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-muted flex items-start gap-2 cursor-pointer transition-colors"
                  >
                    <MapPin className="w-4 h-4 text-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="text-xs text-text leading-snug line-clamp-2">
                      {item.display_name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {showGpsButton && (
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[42px] rounded-[10px] border border-[#8A877E] bg-white hover:bg-surface-subtle hover:border-primary text-xs font-semibold text-primary shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
            title="Use current live GPS location"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="w-4 h-4 text-accent-text" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{gpsLabel}</span>
          </button>
        )}
      </div>

      {gpsError && <p className="text-[11.5px] text-emergency-text m-0">{gpsError}</p>}
    </div>
  );
}
