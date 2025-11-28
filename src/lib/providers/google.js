const GOOGLE_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

async function geocodeLocation(location) {
  if (!GOOGLE_API_KEY) {
    console.warn('Missing GOOGLE_MAPS_API_KEY, skipping Google Places');
    return null;
  }

  const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  url.searchParams.set('address', location);
  url.searchParams.set('key', GOOGLE_API_KEY);

  const res = await fetch(url.toString());
  if (!res.ok) {
    console.error('Google geocode HTTP error', res.status);
    return null;
  }

  const data = await res.json();
  const result = data.results?.[0];
  if (!result) {
    console.warn('No geocode result for location', location);
    return null;
  }

  return result.geometry.location; // { lat, lng }
}

export async function searchGooglePlaces({ location, radiusMeters, cuisine }) {
  if (!GOOGLE_API_KEY) {
    console.warn('Missing GOOGLE_MAPS_API_KEY, not calling Google Places');
    return [];
  }

  // 1) Geocode the location string -> coords
  const coords = await geocodeLocation(location);
  if (!coords) {
    return [];
  }

  // 2) Call Places Nearby Search around those coords
  const params = new URLSearchParams({
    key:        GOOGLE_API_KEY,
    location:   `${coords.lat},${coords.lng}`,
    radius:     String(Math.round(radiusMeters)),
    type:       'restaurant',
  });

  if (cuisine) {
    // "keyword" lets us bias by cuisine type (e.g. "thai", "mexican")
    params.set('keyword', cuisine);
  }

  const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?${params.toString()}`;

  const res = await fetch(url);
  if (!res.ok) {
    console.error('Google Places HTTP error', res.status);
    return [];
  }

  const data = await res.json();
  if (data.status !== 'OK') {
    console.error('Google Places error', data.status, data.error_message);
    return [];
  }

  // 3) Add distanceMeters to each place using Haversine formula
  const withDistance = (data.results || []).map((place) => {
    if (!place.geometry?.location) return place;

    const R = 6371e3; // earth radius in meters
    const lat1 = coords.lat * (Math.PI / 180);
    const lat2 = place.geometry.location.lat * (Math.PI / 180);
    const dLat = (place.geometry.location.lat - coords.lat) * (Math.PI / 180);
    const dLng = (place.geometry.location.lng - coords.lng) * (Math.PI / 180);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const distanceMeters = R * c;

    return {
      ...place,
      distanceMeters,
    };
  });

  return withDistance;
}
