import { useMemo, useRef, useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, CircleMarker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import MapPlaceSearch from './MapPlaceSearch';

const pinIcon = L.divIcon({
  className: 'custom-civic-pin',
  html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#162B44;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 10px rgba(22,43,68,0.32);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#46C1AC;transform:rotate(45deg);"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

function ClickHandler({ onChange }) {
  useMapEvents({
    click(e) {
      onChange?.(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

function Recenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], Math.max(map.getZoom(), 14), { animate: true });
  }, [lat, lng, map]);
  return null;
}

export default function LocationPickerMap({
  lat,
  lng,
  onChange,
  onAddressChange,
  height = '220px',
  draggable = true,
  searchable = false,
  trackLive = false,
}) {
  const markerRef = useRef(null);
  const [livePos, setLivePos] = useState(null); // { lat, lng, accuracy }

  // Watch live GPS location when enabled
  useEffect(() => {
    if (!trackLive || !navigator.geolocation) return undefined;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setLivePos({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.min(pos.coords.accuracy || 25, 250),
        });
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [trackLive]);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const m = markerRef.current;
        if (m) {
          const p = m.getLatLng();
          onChange?.(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
        }
      },
    }),
    [onChange]
  );

  return (
    <div className="space-y-2">
      {searchable && draggable && (
        <MapPlaceSearch
          onSelect={({ lat: nextLat, lng: nextLng, label }) => {
            onChange?.(nextLat, nextLng);
            if (label && onAddressChange) onAddressChange(label);
          }}
        />
      )}
      <div className="rounded-xl overflow-hidden border border-border-strong/60 shadow-[0_1px_2px_rgba(20,23,29,0.04)]" style={{ height }}>
        <MapContainer
          center={[lat, lng]}
          zoom={15}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Recenter lat={lat} lng={lng} />
          {draggable && <ClickHandler onChange={onChange} />}
          {livePos && (
            <>
              <Circle
                center={[livePos.lat, livePos.lng]}
                radius={livePos.accuracy}
                pathOptions={{ color: '#2563EB', fillColor: '#3B82F6', fillOpacity: 0.14, weight: 1 }}
              />
              <CircleMarker
                center={[livePos.lat, livePos.lng]}
                radius={6}
                pathOptions={{ color: '#FFFFFF', fillColor: '#2563EB', fillOpacity: 1, weight: 2 }}
              />
            </>
          )}
          <Marker
            draggable={draggable}
            eventHandlers={eventHandlers}
            position={[lat, lng]}
            ref={markerRef}
            icon={pinIcon}
          />
        </MapContainer>
      </div>
    </div>
  );
}
