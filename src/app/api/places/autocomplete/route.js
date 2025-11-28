// src/app/api/places/autocomplete/route.js

// Reuse the same env var you use for the map script
const GOOGLE_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const input = searchParams.get('input') || '';

  if (!input || input.trim().length < 3) {
    return new Response(
      JSON.stringify({ predictions: [] }),
      { headers: { 'content-type': 'application/json' } }
    );
  }

  // If key is missing, don't 500 – just return empty suggestions
  if (!GOOGLE_API_KEY) {
    console.error('Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY env var');
    return new Response(
      JSON.stringify({ predictions: [] }),
      { headers: { 'content-type': 'application/json' } }
    );
  }

  const url =
    'https://maps.googleapis.com/maps/api/place/autocomplete/json?' +
    `input=${encodeURIComponent(input)}&` +
    'types=geocode&' +
    `key=${GOOGLE_API_KEY}`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      console.error('Places autocomplete error', data);
    }

    const predictions = (data.predictions || []).map((p) => ({
      description: p.description,
      place_id: p.place_id,
      main_text: p.structured_formatting?.main_text,
      secondary_text: p.structured_formatting?.secondary_text,
    }));

    return new Response(
      JSON.stringify({ predictions }),
      { headers: { 'content-type': 'application/json' } }
    );
  } catch (err) {
    console.error('Autocomplete fetch failed', err);
    // Also just return empty list instead of 500, so UI doesn't explode
    return new Response(
      JSON.stringify({ predictions: [] }),
      { headers: { 'content-type': 'application/json' } }
    );
  }
}
