const YELP_API_KEY = process.env.YELP_API_KEY;

export async function searchYelp({ location, term, radiusMeters, price, categories }) {
  if (!YELP_API_KEY) {
    console.warn('YELP_API_KEY is missing. Check your .env.local file.');
    return [];
  }

  const params = new URLSearchParams({
    term: term || 'restaurants',
    limit: '20',
  });

  if (location) params.set('location', location);

  // ✅ Yelp requires radius as an *integer* in meters, max 40000
  if (radiusMeters) {
    const rounded = Math.round(radiusMeters);
    const clamped = Math.max(1, Math.min(rounded, 40000));
    params.set('radius', String(clamped));
  }

  if (price) params.set('price', price);          // "1", "1,2", etc.
  if (categories) params.set('categories', categories); // "thai", "mexican", etc.

  const res = await fetch(`https://api.yelp.com/v3/businesses/search?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${YELP_API_KEY}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    console.error('Yelp error', res.status, await res.text());
    return [];
  }

  const data = await res.json();
  return data.businesses || [];
}
