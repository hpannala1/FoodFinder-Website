'use client';

import { useMemo, useState } from 'react';
import MapView from '@/components/MapView';

// 🎡 Randomizer wheel
function RandomWheel({ items, onPickIndex }) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);

  const colors = [
    '#facc15', '#22c55e', '#38bdf8', '#fb7185', '#a855f7',
    '#f97316', '#2dd4bf', '#f9a8d4', '#4ade80', '#e879f9',
  ];

  const { gradient, anglePerSlice } = useMemo(() => {
    if (!items || items.length === 0) {
      return { gradient: '#020617', anglePerSlice: 0 };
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
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm max-h-[560px] flex flex-col overflow-hidden">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-50">Can&apos;t pick? Spin the wheel!</h2>
        <button
          onClick={spin}
          disabled={spinning || items.length === 0}
          className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-semibold text-slate-950 disabled:opacity-50"
        >
          {spinning ? 'Spinning…' : 'Spin'}
        </button>
      </div>

      <div className="relative mx-auto grid place-items-center" style={{ height: 260 }}>
        {/* Pointer */}
        <div className="absolute -top-3 z-10 h-0 w-0 border-l-[10px] border-r-[10px] border-b-[14px] border-l-transparent border-r-transparent border-b-amber-400" />
        {/* Wheel */}
        <div
          className="h-56 w-56 rounded-full border border-slate-700"
          style={{
            background: gradient,
            transform: `rotate(${rotation}deg)`,
            transition: 'transform 2.5s cubic-bezier(.2,.8,.2,1)',
          }}
        />
        {/* Hub */}
        <div className="absolute h-10 w-10 rounded-full bg-slate-900 shadow ring-1 ring-slate-700" />
      </div>

      {winner && (
        <p className="mt-3 text-center text-sm text-slate-100">
          🎉 Winner: <span className="font-semibold text-amber-300">{winner}</span>
        </p>
      )}

      {/* Legend with its own scroll */}
      {items.length > 0 && (
        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-100 pb-2">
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
        <p className="mt-2 text-sm text-slate-400">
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
  const [experience, setExperience] = useState(''); // ⭐ new: fast / casual / upscale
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

  // --- search handler ---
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
        experience: experience || '', // ⭐ pass to backend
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

  // --- autocomplete handler ---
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
    // 'best' = current backend combined ranking

    return list;
  }, [places, sortBy]);

  const wheelItems = sortedPlaces.map((p) => p.name);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50">
      {/* Brand header */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/70 bg-slate-900/80 text-[0.65rem] font-black tracking-[0.25em] text-amber-300">
              FF
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-50 drop-shadow-[0_0_20px_rgba(250,204,21,0.35)]">
                FoodFinder
              </h1>
              <p className="text-xs text-slate-400">
                Find it · Spin it · Eat it
              </p>
            </div>
          </div>
          <span className="hidden text-xs font-medium text-amber-300 md:inline">
            Revamp UI · Beta
          </span>
        </div>
      </header>

      {/* Search / filters strip */}
      <section className="border-b border-slate-800 bg-slate-900/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center">
          {/* Location input with autocomplete */}
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="Search an area or address (e.g., University of Texas at Dallas)"
              value={location}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-50 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30"
            />
            {locLoading && (
              <span className="pointer-events-none absolute right-3 top-2.5 text-xs text-slate-500">
                …
              </span>
            )}

            {locationSuggestions.length > 0 && (
              <div className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-xl text-sm">
                {locationSuggestions.map((pred) => (
                  <button
                    key={pred.place_id}
                    type="button"
                    onClick={() => handleSelectSuggestion(pred)}
                    className="block w-full px-3 py-2 text-left text-slate-100 hover:bg-slate-800"
                  >
                    <div className="font-medium">
                      {pred.main_text || pred.description}
                    </div>
                    {pred.secondary_text && (
                      <div className="text-xs text-slate-400">
                        {pred.secondary_text}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Filters + search button */}
          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            {/* Cuisine */}
            <select
              className="min-w-[120px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
            >
              <option value="">Any cuisine</option>
              <option value="thai">Thai</option>
              <option value="bbq">BBQ</option>
              <option value="mexican">Mexican</option>
              <option value="indian">Indian</option>
            </select>

            {/* ⭐ New: spot type / experience */}
            <select
              className="min-w-[130px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
            >
              <option value="">Any spot type</option>
              <option value="fast">Fast food / quick</option>
              <option value="casual">Sit-down casual</option>
              <option value="upscale">Upscale / date night</option>
            </select>

            {/* Price */}
            <select
              className="min-w-[90px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            >
              <option value="">$–$$$$</option>
              <option value="$">$</option>
              <option value="$$">$$</option>
              <option value="$$$">$$$</option>
              <option value="$$$$">$$$$</option>
            </select>

            {/* Min rating */}
            <select
              className="min-w-[110px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
            >
              <option value="">Any rating</option>
              <option value="3.5">3.5+ ⭐</option>
              <option value="4.0">4.0+ ⭐</option>
              <option value="4.5">4.5+ ⭐</option>
            </select>

            {/* Radius */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100">
              <span className="hidden sm:inline text-slate-400">Radius</span>
              <input
                type="number"
                min="1"
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-12 bg-transparent text-right outline-none"
              />
              <span className="text-slate-400">mi</span>
            </div>

            {/* Search button */}
            <button
              onClick={handleSearch}
              disabled={loading}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-950 hover:bg-amber-300 disabled:opacity-60"
            >
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </div>
      </section>

      {/* Main layout: results left, map + wheel right */}
      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* Results column */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm max-h-[620px] flex flex-col">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-50">Results</h2>
                <span className="text-sm text-slate-400">
                  {sortedPlaces.length} place{sortedPlaces.length === 1 ? '' : 's'}
                </span>
              </div>

              {sortedPlaces.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Sort by</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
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
              <p className="text-sm text-slate-400">
                Hit Search to pull places from Yelp + Google around your chosen area.
              </p>
            ) : (
              <div className="flex-1 overflow-y-auto pr-1">
                <ul className="space-y-3 pb-2">
                  {sortedPlaces.map((p) => (
                    <li
                      key={p.id}
                      onClick={() => setSelectedPlaceId(p.id)}
                      className={`cursor-pointer rounded-xl border px-4 py-3 text-sm hover:bg-slate-800/70 ${
                        p.id === selectedPlaceId
                          ? 'border-amber-400/80 bg-slate-800'
                          : 'border-slate-700 bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-50">{p.name}</p>
                          {p.address && (
                            <p className="text-xs text-slate-400">{p.address}</p>
                          )}
                          {p.cuisineTags && p.cuisineTags.length > 0 && (
                            <p className="text-xs text-slate-500">
                              {p.cuisineTags.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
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

            {error && (
              <p className="mt-2 text-sm text-red-400">
                {error}
              </p>
            )}
          </div>

          {/* Map + wheel column */}
          <div className="space-y-4">
            {/* Map is already styled internally; this just sits in the grid */}
            <MapView places={places} selectedPlaceId={selectedPlaceId} />

            <RandomWheel
              items={wheelItems}
              onPickIndex={(idx) => {
                const p = sortedPlaces[idx];
                if (p) setSelectedPlaceId(p.id);
              }}
            />
          </div>
        </div>
      </section>
    </main>
  );
}
