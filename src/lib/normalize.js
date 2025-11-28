export function normalizePlace(raw, source) {
  // YELP NORMALIZATION
  if (source === 'yelp') {
    return {
      id: `yelp:${raw.id}`,
      source: 'yelp',
      name: raw.name,
      lat: raw.coordinates?.latitude ?? null,
      lng: raw.coordinates?.longitude ?? null,
      address: raw.location?.display_address?.join(', ') ?? '',
      price: raw.price || null,                       // "$".."$$$$"
      price_level: raw.price ? raw.price.length : null, // $ → 1, $$ → 2, ...
      rating: raw.rating ?? null,
      user_ratings_total: raw.review_count ?? null,
      cuisineTags: raw.categories?.map((c) => c.title) ?? [],
      distanceMiles: raw.distance != null ? raw.distance / 1609.34 : null,
    };
  }

  // GOOGLE NORMALIZATION
  if (source === 'google') {
    const priceMap = {
      0: undefined,
      1: '$',
      2: '$$',
      3: '$$$',
      4: '$$$$',
    };

    return {
      id: `google:${raw.place_id}`,
      source: 'google',
      name: raw.name || '',
      address: raw.vicinity || raw.formatted_address || '',
      rating: raw.rating ?? null,
      user_ratings_total: raw.user_ratings_total ?? null,
      price: priceMap[raw.price_level] || undefined,
      cuisineTags: raw.types
        ? raw.types.filter((t) =>
            !['restaurant', 'food', 'point_of_interest', 'establishment'].includes(t)
          )
        : [],
      lat: raw.geometry?.location?.lat ?? null,
      lng: raw.geometry?.location?.lng ?? null,
      // this assumes you added distanceMeters in searchGooglePlaces
      distanceMiles:
        raw.distanceMeters != null ? raw.distanceMeters / 1609.34 : null,
    };
  }

  // FALLBACK (any other source / unexpected shape)
  return {
    id:
      raw.id ||
      raw.place_id ||
      `${source}:${Math.random().toString(36).slice(2)}`,
    source,
    name: raw.name ?? 'Unknown',
    lat:
      raw.coordinates?.latitude ??
      raw.geometry?.location?.lat ??
      null,
    lng:
      raw.coordinates?.longitude ??
      raw.geometry?.location?.lng ??
      null,
    address:
      raw.location?.display_address?.join?.(', ') ??
      raw.vicinity ??
      raw.formatted_address ??
      '',
    price:
      raw.price ??
      (typeof raw.price_level === 'number'
        ? '$'.repeat(raw.price_level)
        : null),
    price_level:
      raw.price ? raw.price.length : raw.price_level ?? null,
    rating: raw.rating ?? null,
    user_ratings_total: raw.review_count ?? raw.user_ratings_total ?? null,
    cuisineTags: [],
    distanceMiles: null,
  };
}
