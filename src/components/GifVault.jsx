import React, { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';

const GIPHY_API_KEY = 'MD6rWdoJ7SJP70gpWgf4vcW857EURENb';

export default function GifVault({ onSelectGif, onClose }) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('gifs'); // 'gifs' | 'stickers'
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const q = query.trim();
        const endpoint = q
          ? `https://api.giphy.com/v1/${mode}/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13`
          : `https://api.giphy.com/v1/${mode}/trending?api_key=${GIPHY_API_KEY}&limit=24&rating=pg-13`;

        const res = await fetch(endpoint);
        const json = await res.json();

        if (active && json?.data) {
          const urls = json.data
            .map((g) => g.images?.fixed_height?.url)
            .filter(Boolean);
          setItems(urls);
        }
      } catch (err) {
        console.error('GIF load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, mode]);

  return (
    <div className="fixed inset-x-2 top-15 bottom-33 sm:absolute sm:inset-x-3 sm:top-auto sm:bottom-36 sm:h-80 max-w-3xl mx-auto bg-white dark:bg-zinc-900 border-2 border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl z-50 flex flex-col p-2.5 sm:p-3">
      {/* Results Grid (Top on mobile so search bar stays visible above keyboard) */}
      <div className="flex-1 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-1.5 sm:gap-2 mb-2 order-1 sm:order-3">
        {loading ? (
          <div className="col-span-full flex items-center justify-center text-xs text-zinc-400 font-semibold">
            Fetching live {mode}...
          </div>
        ) : items.length === 0 ? (
          <div className="col-span-full flex items-center justify-center text-xs text-zinc-400 text-center px-2">
            No {mode} found for "{query}". Try another keyword!
          </div>
        ) : (
          items.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => onSelectGif(url)}
              className="cursor-pointer overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:ring-2 ring-rose-600 transition h-18 sm:h-20 flex items-center justify-center"
            >
              <img
                src={url}
                alt=""
                loading="lazy"
                className={`w-full h-full ${mode === 'stickers' ? 'object-contain p-1' : 'object-cover'}`}
              />
            </button>
          ))
        )}
      </div>

      {/* GIFs vs Stickers Switcher + Quick Chips */}
      <div className="flex gap-1.5 mb-2 overflow-x-auto pb-0.5 shrink-0 order-2">
        {['gifs', 'stickers'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMode(tab)}
            className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide cursor-pointer transition shrink-0 ${
              mode === tab
                ? 'bg-rose-600 text-white'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {tab}
          </button>
        ))}
        {['Brahmi', 'Telugu', 'Laugh', 'Love', 'Bye'].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => setQuery(chip)}
            className="px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800/70 text-zinc-500 hover:text-rose-600 cursor-pointer shrink-0"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Search Bar & Close (Pinned right above keyboard on mobile!) */}
      <div className="flex items-center gap-2 shrink-0 order-3 sm:order-1 sm:mb-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search (brahmi, telugu, laugh, hi)..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs outline-none focus:border-rose-600"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-rose-600 flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}