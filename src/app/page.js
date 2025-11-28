'use client';

import { useMemo, useState } from 'react';
import MapView from '@/components/MapView';

function RandomWheel({ items, onPickIndex }) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);

  const colors = [
    '#fde68a', '#bfdbfe', '#fecaca', '#bbf7d0', '#ddd6fe',
    '#fed7aa', '#a7f3d0', '#fbcfe8', '#e9d5ff', '#d1fae5',
  ];

  const { gradient, anglePerSlice } = useMemo(() => {
    if (!items || items.length === 0) {
      return { gradient: '#f3f4f6', anglePerSlice: 0 };
    }
    const step = 360 / items.length;
    const stops = Array.from({ length: items.length }, (_, i) => {
      const start = i * step;
      const end = (i + 1) * step;
      const color = colors[i % colors.length];
      return `${color} ${start}deg ${end}deg`;
    });
    return { gradient: `conic-gradient(${stops.join(',')})`, anglePerSlice: step };
  }, [items]);

  const spin = () => {
    if (spinning || !items || items.length === 0) return;
    setSpinning(true);
    setWinner(null);

    const targetIndex = Math.floor(Math.random() * items.length);
    const centerOfSlice = targetIndex * anglePerSlice + anglePerSlice / 2;
    const spins = 6;
    const final = rotation + spins * 360 + (360 - centerOfSlice);

    setRotation(final);

    setTimeout(() => {
      setSpinning(false);
      setWinner(items[targetIndex]);
      if (onPickIndex) {
        onPickIndex(targetIndex); // tell parent which place won → map zoom
      }
    }, 2600);
  };

  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm max-h-[560px] flex flex-col overflow-hidden">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-black">Can't pick? Spin the wheel!</h2>
        <button
          onClick={spin}
          disabled={spinning || items.length === 0}
          className="rounded-lg bg-black px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          {spinning ? 'Spinning…' : 'Spin'}
        </button>
      </div>

      <div className="relative mx-auto grid place-items-center" style={{ height: 260 }}>
        {/* Pointer */}
        <div className="absolute -top-3 z-10 h-0 w-0 border-l-[10px] border-r-[10px] border-b-[14px] border-l-transparent border-r-transparent border-b-red-500" />
        {/* Wheel */}
        <div
          className="h-56 w-56 rounded-full border border-gray-300"
          style={{
            background: gradient,
            transform: `rotate(${rotation}deg)`,
            transition: 'transform 2.5s cubic-bezier(.2,.8,.2,1)',
          }}
        />
        {/* Hub */}
        <div className="absolute h-10 w-10 rounded-full bg-white shadow ring-1 ring-gray-200" />
      </div>

      {winner && (
        <p className="mt-3 text-center text-sm text-black">
          🎉 Winner: <span className="font-semibold">{winner}</span>
        </p>
      )}

      {/* Legend with its own scroll */}
      {items.length > 0 && (
        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-black pb-2">
            {items.map((it, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded"
                  style={{ background: colors[i % colors.length] }}
                />
                {it}
              </li>
            ))}
          </ul>
        </div>
      )}
      {items.length === 0 && (
        <p className="mt-2 text-sm text-gray-600">
          No items yet. Apply filters and try again.
        </p>
      )}
    </div>
  );
}

export default function Home() {
  // form state
  const [location, setLocation] = useState('Dallas, TX');
  const [cuisine, setCuisine] = useState('');
  const [price, setPrice] = useState('');
  const [radius, setRadius] = useState(5);
  const [minRating, setMinRating] = useState('');

  // autocomplete state
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [locLoading, setLocLoading] = useState(false);

  // results + ui state
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState('best');

  // which place is selected (controls map zoom)
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);

  async function handleSearch() {
    try {
      setLoading(true);
      setError('');
      setLocationSuggestions([]);

      const params = new URLSearchParams({
        location,
        cuisine,
        price,
        radius: String(radius || 5),
        minRating: minRating || '',
      });

      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to fetch places');
      }
      const data = await res.json();
      setPlaces(data.places || []);
      setSelectedPlaceId(null);
    } catch (err) {
      console.error(err);
      setError('Something went wrong while searching.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLocationChange(value) {
    setLocation(value);

    if (!value || value.trim().length < 3) {
      setLocationSuggestions([]);
      return;
    }

    try {
      setLocLoading(true);
      const res = await fetch(
        `/api/places/autocomplete?input=${encodeURIComponent(value)}`
      );
      if (!res.ok) throw new Error('Autocomplete failed');
      const data = await res.json();
      setLocationSuggestions(data.predictions || []);
    } catch (err) {
      console.error('Autocomplete error', err);
      setLocationSuggestions([]);
    } finally {
      setLocLoading(false);
    }
  }

  function handleSelectSuggestion(pred) {
    setLocation(pred.description);
    setLocationSuggestions([]);
  }

  const sortedPlaces = useMemo(() => {
    const list = [...places];

    if (sortBy === 'distance') {
      list.sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    } else if (sortBy === 'name') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    return list;
  }, [places, sortBy]);

  const wheelItems = sortedPlaces.map((p) => p.name);

  return (
    <main className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-black">FoodFinder</h1>
          <span className="text-xs text-black">Places</span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Filters */}
        <section className="lg:col-span-1">
          <div className="rounded-2xl border bg-white p-4 shadow-sm text-gray-400">
            <h2 className="mb-3 text-lg font-semibold text-black">Search</h2>

            <label className="mb-2 block text-sm font-medium text-black">Location</label>
            <div className="relative">
              <input
                type="text"
                placeholder="e.g., Dallas, TX"
                value={location}
                onChange={(e) => handleLocationChange(e.target.value)}
                className="mb-1 w-full rounded-xl border px-3 py-2 outline-none focus:ring-2 focus:ring-black/10 placeholder:text-gray-400 text-sm text-black"
              />
              {locLoading && (
                <p className="absolute right-3 top-2.5 text-xs text-gray-500">…</p>
              )}

              {locationSuggestions.length > 0 && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border bg-white shadow-lg max-h-60 overflow-y-auto text-sm text-black">
                  {locationSuggestions.map((pred) => (
                    <button
                      key={pred.place_id}
                      type="button"
                      onClick={() => handleSelectSuggestion(pred)}
                      className="block w-full text-left px-3 py-2 hover:bg-gray-100"
                    >
                      <div className="font-medium">
                        {pred.main_text || pred.description}
                      </div>
                      {pred.secondary_text && (
                        <div className="text-xs text-gray-500">
                          {pred.secondary_text}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-2 block text-sm font-medium text-black">Cuisine</label>
                <select
                  className="w-full rounded-xl border px-3 py-2 text-sm text-black"
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                >
                  <option value="">Any</option>
                  <option value="thai">Thai</option>
                  <option value="bbq">BBQ</option>
                  <option value="mexican">Mexican</option>
                  <option value="indindian">Indian</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-black">Price</label>
                <select
                  className="w-full rounded-xl border px-3 py-2 text-sm text-black"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                >
                  <option value="">$–$$$$</option>
                  <option value="$">$</option>
                  <option value="$$">$$</option>
                  <option value="$$$">$$$</option>
                  <option value="$$$$">$$$$</option>
                </select>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-2 block text-sm font-medium text-black">Radius (mi)</label>
                <input
                  type="number"
                  min="1"
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="w-full rounded-xl border px-3 py-2 text-sm text-black"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-black">
                  Minimum Rating
                </label>
                <select
                  className="w-full rounded-xl border px-3 py-2 text-sm text-black"
                  value={minRating}
                  onChange={(e) => setMinRating(e.target.value)}
                >
                  <option value="">Any</option>
                  <option value="3.5">3.5+</option>
                  <option value="4.0">4.0+</option>
                  <option value="4.5">4.5+</option>
                </select>
              </div>
            </div>

            <button
              className="mt-5 w-full rounded-xl bg-black px-4 py-2 text-white hover:bg-black/90 disabled:opacity-60"
              onClick={handleSearch}
              disabled={loading}
            >
              {loading ? 'Searching…' : 'Search'}
            </button>

            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
          </div>
        </section>

        {/* Map + Results + Wheel */}
        <section className="lg:col-span-2 space-y-4">
          <MapView places={places} selectedPlaceId={selectedPlaceId} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Results */}
            <div className="rounded-2xl border bg-white p-4 shadow-sm max-h-[560px] flex flex-col">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-black">Results</h2>
                  <span className="text-sm text-black">
                    {sortedPlaces.length} place{sortedPlaces.length === 1 ? '' : 's'}
                  </span>
                </div>

                {sortedPlaces.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-gray-600">Sort by</span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="rounded-lg border px-2 py-1 text-xs text-black"
                    >
                      <option value="best">Best match</option>
                      <option value="distance">Distance</option>
                      <option value="rating">Rating</option>
                      <option value="name">Name A–Z</option>
                    </select>
                  </div>
                )}
              </div>

              {sortedPlaces.length === 0 ? (
                <p className="text-sm text-gray-600">
                  When you hit Search, results from Yelp + Google will appear here.
                </p>
              ) : (
                <div className="flex-1 overflow-y-auto pr-1">
                  <ul className="space-y-3 pb-2">
                    {sortedPlaces.map((p) => (
                      <li
                        key={p.id}
                        onClick={() => setSelectedPlaceId(p.id)}
                        className="cursor-pointer rounded-xl border px-4 py-3 text-sm text-black hover:bg-gray-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">{p.name}</p>
                            {p.address && (
                              <p className="text-xs text-gray-600">{p.address}</p>
                            )}
                            {p.cuisineTags && p.cuisineTags.length > 0 && (
                              <p className="text-xs text-gray-500">
                                {p.cuisineTags.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-700">
                          {p.rating != null && <span>⭐ {p.rating}</span>}
                          {p.price && <span>{p.price}</span>}
                          {p.distanceMiles != null && (
                            <span>{p.distanceMiles.toFixed(1)} mi</span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Wheel – tell it how to map index → place */}
            <RandomWheel
              items={wheelItems}
              onPickIndex={(idx) => {
                const p = sortedPlaces[idx];
                if (p) setSelectedPlaceId(p.id);
              }}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
