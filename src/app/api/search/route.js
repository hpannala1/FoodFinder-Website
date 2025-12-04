// src/app/api/search/route.js
import { searchYelp } from '@/lib/providers/yelp';
import { searchGooglePlaces } from '@/lib/providers/google';
import { normalizePlace } from '@/lib/normalize';

export async function GET(request) {
  const { searchParams } = new URL(request.url);

  const location = searchParams.get('location') || 'Dallas, TX';
  const cuisine = searchParams.get('cuisine') || '';
  const price = searchParams.get('price') || ''; // "$", "$$", ...
  const radiusMiles = Number(searchParams.get('radius') || '5');
  const minRating = Number(searchParams.get('minRating') || '0');

  // Yelp wants radius in meters and price as "1,2" style
  const radiusMeters = Math.min(
    Math.max(radiusMiles * 1609.34, 1000),
    40000
  ); // clamp 1km–40km
ss
  const yelpPrice =
    price === '$' ? '1' :
    price === '$$' ? '1,2' :
    price === '$$$' ? '2,3' :
    price === '$$$$' ? '3,4' :
    ''; // let Yelp decide if user didn’t pick

  const yelpCategories = cuisine ? cuisine : undefined; // e.g. "thai", "mexican"

  // Fetch Yelp + Google in parallel
  const [yelpBusinesses, googlePlaces] = await Promise.all([
    searchYelp({
      term: 'restaurants',
      location,
      radiusMeters,
      price: yelpPrice || undefined,
      categories: yelpCategories,
    }),
    searchGooglePlaces({
      location,
      radiusMeters,
      cuisine: cuisine || undefined,
    }),
  ]);

  // Normalize into common shape
  let places = [
    ...(yelpBusinesses || []).map((b) => normalizePlace(b, 'yelp')),
    ...(googlePlaces || []).map((g) => normalizePlace(g, 'google')),
  ];

  // Local filter for minRating
  if (minRating > 0) {
    places = places.filter((p) => (p.rating ?? 0) >= minRating);
  }

  // --- Combined ranking algorithm ---

  const maxDistanceMiles = radiusMiles || 5;

  places = places.map((p) => {
    const rating = p.rating ?? 0;                    // 0–5
    const reviews = p.user_ratings_total ?? 0;       // 0..N
    const distance = p.distanceMiles ?? maxDistanceMiles; // if missing, treat as edge of radius

    const ratingScore = rating / 5; // 0–1

    // log-based popularity so 50 vs 5000 reviews is different,
    // but doesn't totally dominate rating
    const popularityRaw = Math.log10(reviews + 1); // 0..~4
    const popularityScore = popularityRaw / 3;     // roughly 0–1.33, we’ll weight it

    // Closer = better; if distance >= radius, score → 0
    const distanceScore =
      1 - Math.min(distance / maxDistanceMiles, 1); // 1 (very close) → 0 (far)

    const score =
      ratingScore * 0.6 +
      popularityScore * 0.25 +
      distanceScore * 0.15;

    return { ...p, score };
  });

  // Sort by combined score (highest first)
  places.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return new Response(
    JSON.stringify({ places }),
    { headers: { 'content-type': 'application/json' } },
  );
}
