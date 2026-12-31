import { useState, useEffect } from 'react';
import wrappedData2025 from './data/wrapped_data.json';
import wrappedData2026 from './data/wrapped_data_2026.json';
import { Wrapped2025 } from './components/Wrapped2025';
import { Wrapped2026 } from './components/Wrapped2026';
import { WrappedData } from './types';

type Year = 2026 | 2025;

function App() {
  const [year, setYear] = useState<Year>(2026);

  const data2025 = wrappedData2025 as unknown as WrappedData;
  const data2026 = wrappedData2026 as unknown as WrappedData;

  useEffect(() => {
    document.title = `Training Wrapped ${year}`;
  }, [year]);

  return (
    <div className="relative w-full h-screen overflow-hidden">
      {/* Year Selector (stops click propagation so switching years doesn't advance the slide) */}
      <div
        className="fixed top-6 right-4 z-[60] flex items-center gap-1 p-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 shadow-lg"
        onClick={(e) => e.stopPropagation()}
        role="group"
        aria-label="Select year"
      >
        {([2026, 2025] as Year[]).map((y) => {
          const active = year === y;
          return (
            <button
              key={y}
              type="button"
              onClick={() => setYear(y)}
              className={`px-3 py-1 rounded-full text-xs font-bold tracking-wider transition-all ${
                active
                  ? y === 2026
                    ? 'bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 shadow'
                    : 'bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {y}
            </button>
          );
        })}
      </div>

      {year === 2026 ? (
        <Wrapped2026 key="2026" data={data2026} prevData={data2025} />
      ) : (
        <Wrapped2025 key="2025" data={data2025} />
      )}
    </div>
  );
}

export default App;
