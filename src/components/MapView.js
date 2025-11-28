'use client';

import { useEffect, useRef } from 'react';

export default function MapView({ places, selectedPlaceId }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  // Load script + (re)draw markers whenever places / selection change
  useEffect(() => {
    if (!apiKey) {
      console.error('Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY');
      return;
    }

    // If script already exists, just init/update map
    const existing = document.getElementById('google-maps-script');
    if (existing) {
      if (window.google) {
        initMap();
      }
      return;
    }

    // First time: inject script
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry,places`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      initMap();
    };
    script.onerror = () => console.error('Failed to load Google Maps script');
    document.body.appendChild(script);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, places, selectedPlaceId]);

  function initMap() {
    if (!window.google || !mapRef.current) return;

    const google = window.google;

    // Find a reasonable center from results
    const firstValid = places.find(
      (p) => typeof p.lat === 'number' && typeof p.lng === 'number'
    );

    const defaultCenter = { lat: 32.7767, lng: -96.7970 }; // Dallas fallback
    const center = firstValid
      ? { lat: firstValid.lat, lng: firstValid.lng }
      : defaultCenter;

    // Create map once
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = new google.maps.Map(mapRef.current, {
        center,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
    }

    const map = mapInstanceRef.current;

    // Clear old markers
    if (map.markers) {
      map.markers.forEach((m) => m.setMap(null));
    }
    map.markers = [];
    map.markersById = {};

    // Add markers for each place
    places.forEach((p) => {
      if (typeof p.lat !== 'number' || typeof p.lng !== 'number') return;

      const marker = new google.maps.Marker({
        position: { lat: p.lat, lng: p.lng },
        map,
        title: p.name,
      });

      marker._placeId = p.id;
      map.markers.push(marker);
      map.markersById[p.id] = marker;
    });

    // If no selection: show the overall area
    if (!selectedPlaceId) {
      if (map.markers.length > 1) {
        const bounds = new google.maps.LatLngBounds();
        map.markers.forEach((m) => bounds.extend(m.getPosition()));
        map.fitBounds(bounds);
      } else if (map.markers.length === 1) {
        map.setCenter(map.markers[0].getPosition());
        map.setZoom(14);
      } else {
        // No markers: fall back to default area
        map.setCenter(defaultCenter);
        map.setZoom(10);
      }
      return;
    }

    // If a result is selected: zoom in to that marker
    const selectedMarker = map.markersById[selectedPlaceId];
    if (selectedMarker) {
      map.panTo(selectedMarker.getPosition());
      map.setZoom(15);

      // Drop or bounce animation to highlight it
      selectedMarker.setAnimation(google.maps.Animation.DROP);
      setTimeout(() => selectedMarker.setAnimation(null), 700);
    }
  }

  return (
    <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border bg-white">
      {!apiKey && (
        <div className="grid h-full w-full place-items-center text-gray-600">
          <p>Missing Google Maps API Key</p>
        </div>
      )}

      <div ref={mapRef} className="h-full w-full" />
    </div>
  );
}
