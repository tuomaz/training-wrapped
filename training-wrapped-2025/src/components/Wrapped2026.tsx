import { useState, useEffect } from 'react';
import { Slide } from './Slide';
import {
  Dumbbell,
  Activity,
  Trophy,
  Bike,
  Footprints,
  Flame,
  Clock,
  Zap,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { WrappedData, MONTH_NAMES } from '../types';
import spotlightsData from '../data/spotlights_2026.json';

interface SpotlightItem {
  badge: string;
  title: string;
  date: string;
  primary: string;
  secondary: string;
  duration: string;
  route?: string;
  eleGainM: number;
  track: string;
  startX: number;
  startY: number;
}

const spotlights = spotlightsData as {
  running: SpotlightItem[];
  cycling: SpotlightItem[];
  bonus: {
    tripleDay: string;
    multiSessionDays: number;
    earliestRun: { date: string; time: string };
  };
};

function RouteCard({
  item,
  accent,
  glow,
  badgeClass,
  isActive,
}: {
  item: SpotlightItem;
  accent: string;
  glow: string;
  badgeClass: string;
  isActive: boolean;
}) {
  return (
    <div className="bg-white/[0.04] backdrop-blur-md border border-white/10 rounded-3xl p-5 flex flex-col gap-3 shadow-2xl shadow-black/40 text-left">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] border ${badgeClass}`}
        >
          {item.badge}
        </span>
        <span className="text-xs text-slate-400 tabular-nums">{item.date}</span>
      </div>

      {/* Minimalist GPS Route Outline */}
      <div
        className="relative w-full aspect-square max-h-44 rounded-2xl bg-[#070a0f] border border-white/10 overflow-hidden flex items-center justify-center"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      >
        <svg viewBox="0 0 200 200" className="w-full h-full">
          <polyline
            points={item.track}
            fill="none"
            stroke={glow}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.35"
          />
          <polyline
            key={isActive ? `${item.date}-on` : `${item.date}-off`}
            points={item.track}
            fill="none"
            stroke={accent}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={item.startX} cy={item.startY} r="4.5" fill="#f8fafc" stroke={accent} strokeWidth="2" />
        </svg>
      </div>

      <div className="space-y-1">
        <div className="text-sm font-bold text-white leading-tight">{item.title}</div>
        {item.route && (
          <div className="text-[11px] text-slate-400 truncate" title={item.route}>
            {item.route}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2 pt-1 tabular-nums">
          <span className="text-2xl font-black text-white">{item.primary}</span>
          <span className="text-xs font-semibold text-slate-300">{item.secondary}</span>
        </div>
        <div className="text-[11px] text-slate-400 tabular-nums">Duration {item.duration}</div>
      </div>
    </div>
  );
}

interface Props {
  data: WrappedData;
  prevData: WrappedData;
}

function DeltaBadge({
  current,
  previous,
  unit = '',
  decimals = 0,
}: {
  current: number;
  previous: number;
  unit?: string;
  decimals?: number;
}) {
  const diff = current - previous;
  const absDiff = Math.abs(diff);
  const formatted = decimals > 0 ? absDiff.toFixed(decimals) : Math.round(absDiff).toString();
  const isUp = diff > 0.05;
  const isDown = diff < -0.05;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide tabular-nums border ${
        isUp
          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
          : isDown
            ? 'bg-rose-500/15 text-rose-300 border-rose-400/25'
            : 'bg-white/10 text-slate-300 border-white/15'
      }`}
    >
      {isUp ? (
        <TrendingUp className="w-3 h-3" />
      ) : isDown ? (
        <TrendingDown className="w-3 h-3" />
      ) : (
        <Minus className="w-3 h-3" />
      )}
      {isUp ? '+' : isDown ? '-' : ''}
      {formatted}
      {unit} vs 2025
    </span>
  );
}

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatPace(distanceKm: number, durationSec?: number): string {
  if (!distanceKm || !durationSec || durationSec <= 0) return '';
  const secPerKm = durationSec / distanceKm;
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.floor(secPerKm % 60);
  return `${mins}:${secs.toString().padStart(2, '0')} /km`;
}

function findLongestStreakRange(data: WrappedData): { start: string; end: string } | null {
  const uniqueDates = Array.from(
    new Set([...data.cardio_log.map((a) => a.date), ...data.gym_log.map((g) => g.date)]),
  ).sort();
  if (uniqueDates.length === 0) return null;

  let bestLen = 0;
  let bestStart = uniqueDates[0];
  let bestEnd = uniqueDates[0];
  let curLen = 0;
  let curStart = uniqueDates[0];
  let prevDayMs: number | null = null;

  for (const s of uniqueDates) {
    const dayMs = Date.parse(`${s}T00:00:00Z`);
    if (Number.isNaN(dayMs)) continue;
    if (prevDayMs !== null && Math.round((dayMs - prevDayMs) / 86_400_000) === 1) {
      curLen += 1;
    } else {
      curLen = 1;
      curStart = s;
    }
    if (curLen > bestLen) {
      bestLen = curLen;
      bestStart = curStart;
      bestEnd = s;
    }
    prevDayMs = dayMs;
  }

  return { start: bestStart, end: bestEnd };
}

export function Wrapped2026({ data, prevData }: Props) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const totalSlides = 14;

  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % totalSlides);
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const prevMonthMap = new Map(prevData.charts.monthly.map((m) => [m.month, m]));
  const monthlyChartData = data.charts.monthly
    .map((d) => ({
      ...d,
      name: MONTH_NAMES[d.month],
      prevTotal: prevMonthMap.get(d.month)?.total ?? 0,
    }))
    .sort((a, b) => a.month - b.month);

  const powerDay = [...data.charts.day_of_week].sort((a, b) => b.count - a.count)[0]?.day;

  const countMilestones = (d: WrappedData) => {
    const runs = d.cardio_log.filter((a) => a.type === 'Running');
    const rides = d.cardio_log.filter((a) => a.type === 'Cycling');
    return {
      runs10k: runs.filter((a) => a.distance_km >= 10).length,
      runs15k: runs.filter((a) => a.distance_km >= 14.5).length,
      rides30k: rides.filter((a) => a.distance_km > 30).length,
      rides40k: rides.filter((a) => a.distance_km >= 40).length,
      rides50k: rides.filter((a) => a.distance_km >= 50).length,
    };
  };
  const ms = countMilestones(data);
  const prevMs = countMilestones(prevData);
  const streakRange = findLongestStreakRange(data);

  const comparisonRows = [
    {
      label: 'Total Sessions',
      curr: data.summary.total_sessions,
      prev: prevData.summary.total_sessions,
      unit: '',
      color: 'from-amber-400 to-orange-500',
    },
    {
      label: 'Total Distance',
      curr: Math.round(data.summary.total_km),
      prev: Math.round(prevData.summary.total_km),
      unit: ' km',
      color: 'from-emerald-400 to-teal-500',
    },
    {
      label: 'Running',
      curr: Math.round(data.summary.total_km_run),
      prev: Math.round(prevData.summary.total_km_run),
      unit: ' km',
      color: 'from-amber-300 to-yellow-500',
    },
    {
      label: 'Cycling',
      curr: Math.round(data.summary.total_km_cycle),
      prev: Math.round(prevData.summary.total_km_cycle),
      unit: ' km',
      color: 'from-emerald-300 to-green-500',
    },
    {
      label: 'Gym Sessions',
      curr: data.summary.total_gym,
      prev: prevData.summary.total_gym,
      unit: '',
      color: 'from-orange-400 to-rose-500',
    },
    {
      label: 'Longest Streak',
      curr: data.highlights.longest_streak,
      prev: prevData.highlights.longest_streak,
      unit: ' d',
      color: 'from-amber-400 to-rose-400',
    },
  ];

  const baseBg = 'bg-[#090d12]';
  const cardCls =
    'bg-white/[0.04] backdrop-blur-md border border-white/10 rounded-3xl shadow-2xl shadow-black/40';

  return (
    <div
      className={`relative w-full h-screen overflow-hidden ${baseBg} text-slate-50 select-none`}
      onClick={nextSlide}
    >
      {/* Subtle Nordic-Athletic Ambient Glow */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[34rem] h-[34rem] rounded-full bg-amber-500/10 blur-[120px]" />
        <div className="absolute -bottom-40 -right-32 w-[36rem] h-[36rem] rounded-full bg-emerald-500/10 blur-[130px]" />
      </div>

      {/* Progress Bar */}
      <div className="absolute top-0 left-0 right-0 flex gap-1.5 px-4 pt-3 z-50">
        {Array.from({ length: totalSlides }).map((_, idx) => (
          <div
            key={idx}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${
              idx <= currentSlide
                ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-400'
                : 'bg-white/10'
            }`}
          />
        ))}
      </div>

      {/* Slide 1: Intro */}
      <Slide isActive={currentSlide === 0} color="bg-transparent">
        <span className="px-3.5 py-1 rounded-full text-xs font-semibold uppercase tracking-[0.28em] bg-amber-400/10 text-amber-300 border border-amber-400/20 mb-6">
          Year in Motion
        </span>
        <h1 className="text-7xl md:text-8xl font-black tracking-tight tabular-nums leading-none mb-3 text-white">
          2026
        </h1>
        <h2 className="text-3xl md:text-5xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-emerald-300">
          TRAINING WRAPPED
        </h2>
        <p className="mt-8 text-sm uppercase tracking-[0.25em] text-slate-400 animate-pulse">
          Tap or use arrow keys
        </p>
      </Slide>

      {/* Slide 2: The Grind */}
      <Slide isActive={currentSlide === 1} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400 mb-3">
          Volume
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-10">The Grind</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">
          <div className={`${cardCls} p-8 flex flex-col items-center gap-3`}>
            <div className="p-3 rounded-2xl bg-emerald-400/10 border border-emerald-400/20">
              <Activity className="w-8 h-8 text-emerald-300" />
            </div>
            <div className="text-6xl font-black tabular-nums">{data.summary.total_sessions}</div>
            <div className="text-slate-400 uppercase tracking-[0.2em] text-xs">Total Sessions</div>
            <DeltaBadge current={data.summary.total_sessions} previous={prevData.summary.total_sessions} />
          </div>

          <div className={`${cardCls} p-8 flex flex-col items-center gap-3`}>
            <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-400/20">
              <Clock className="w-8 h-8 text-amber-300" />
            </div>
            <div className="text-6xl font-black tabular-nums">{Math.round(data.summary.total_hours)}</div>
            <div className="text-slate-400 uppercase tracking-[0.2em] text-xs">Hours Sweating</div>
            <DeltaBadge
              current={data.summary.total_hours}
              previous={prevData.summary.total_hours}
              unit=" h"
              decimals={1}
            />
          </div>
        </div>
      </Slide>

      {/* Slide 3: Streak */}
      <Slide isActive={currentSlide === 2} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-orange-400 mb-3">
          Consistency
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-8">Unstoppable</h2>
        <div
          className={`group relative ${cardCls} px-12 py-10 flex flex-col items-center cursor-default hover:border-orange-400/30 transition-colors`}
        >
          <Flame className="w-20 h-20 text-orange-400 mb-4 drop-shadow-[0_0_24px_rgba(251,146,60,0.45)]" />
          <div className="text-8xl font-black tabular-nums leading-none mb-2">
            {data.highlights.longest_streak}
          </div>
          <div className="text-sm uppercase tracking-[0.25em] text-slate-300 mb-4">Day Streak</div>
          <DeltaBadge
            current={data.highlights.longest_streak}
            previous={prevData.highlights.longest_streak}
            unit=" d"
          />
          {streakRange && (
            <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute -bottom-12 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap rounded-xl bg-slate-950/95 border border-orange-400/30 px-3.5 py-1.5 text-xs text-slate-200 shadow-xl backdrop-blur-md tabular-nums">
              <span className="font-semibold text-orange-300">{streakRange.start}</span>
              <span className="text-slate-500 mx-1.5">→</span>
              <span className="font-semibold text-orange-300">{streakRange.end}</span>
            </div>
          )}
        </div>
        <p className="mt-8 text-slate-400 text-sm">You kept showing up.</p>
        <p className="mt-2 text-[11px] uppercase tracking-[0.2em] text-slate-500">
          Hover the card for dates
        </p>
      </Slide>

      {/* Slide 4: Monthly Breakdown vs 2025 */}
      <Slide isActive={currentSlide === 3} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400 mb-2">
          Rhythm
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-6">Year in Review</h2>
        <div className={`${cardCls} w-full max-w-4xl h-80 p-4 md:p-6`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthlyChartData}>
              <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '12px',
                  color: '#f8fafc',
                }}
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              />
              <Legend verticalAlign="top" height={36} />
              <Bar dataKey="run" stackId="a" fill="#f59e0b" name="Running" radius={[0, 0, 0, 0]} />
              <Bar dataKey="cycle" stackId="a" fill="#10b981" name="Cycling" radius={[0, 0, 0, 0]} />
              <Bar dataKey="gym" stackId="a" fill="#fb7185" name="Gym" radius={[4, 4, 0, 0]} />
              <Line
                type="monotone"
                dataKey="prevTotal"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ r: 3, fill: '#cbd5e1' }}
                name="2025 Total"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-5 text-xs uppercase tracking-[0.2em] text-slate-400">
          2026 Sessions vs 2025 Monthly Total
        </p>
      </Slide>

      {/* Slide 5: Peak Performance */}
      <Slide isActive={currentSlide === 4} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400 mb-3">
          Highs
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-10">Peak Performance</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
          <div className={`${cardCls} p-6 flex flex-col items-center gap-2`}>
            <Zap className="text-amber-400 mb-2 w-9 h-9" />
            <div className="text-4xl font-black tabular-nums">
              {data.highlights.best_run_week.distance.toFixed(0)} km
            </div>
            <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Best Run Week</div>
            <div className="text-xs text-slate-500 mb-1">Week {data.highlights.best_run_week.week}</div>
            <DeltaBadge
              current={data.highlights.best_run_week.distance}
              previous={prevData.highlights.best_run_week.distance}
              unit=" km"
            />
          </div>

          <div className={`${cardCls} p-6 flex flex-col items-center gap-2`}>
            <Bike className="text-emerald-400 mb-2 w-9 h-9" />
            <div className="text-4xl font-black tabular-nums">
              {data.highlights.best_cycle_week.distance.toFixed(0)} km
            </div>
            <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Best Bike Week</div>
            <div className="text-xs text-slate-500 mb-1">Week {data.highlights.best_cycle_week.week}</div>
            <DeltaBadge
              current={data.highlights.best_cycle_week.distance}
              previous={prevData.highlights.best_cycle_week.distance}
              unit=" km"
            />
          </div>

          <div className={`${cardCls} p-6 flex flex-col items-center gap-2`}>
            <Dumbbell className="text-rose-400 mb-2 w-9 h-9" />
            <div className="text-4xl font-black tabular-nums">
              {data.highlights.best_gym_month.count}
            </div>
            <div className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Best Gym Month ({MONTH_NAMES[data.highlights.best_gym_month.month]})
            </div>
            <div className="text-xs text-slate-500 mb-1">Sessions</div>
            <DeltaBadge
              current={data.highlights.best_gym_month.count}
              previous={prevData.highlights.best_gym_month.count}
            />
          </div>
        </div>
      </Slide>

      {/* Slide 6: Iron Paradise */}
      <Slide isActive={currentSlide === 5} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-rose-400 mb-3">
          Strength
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-6">Iron Paradise</h2>
        <div className="p-4 rounded-2xl bg-rose-400/10 border border-rose-400/20 mb-4">
          <Dumbbell className="w-12 h-12 text-rose-300" />
        </div>
        <div className="text-7xl font-black tabular-nums leading-none mb-2">
          {data.summary.total_gym}
        </div>
        <div className="text-xs uppercase tracking-[0.25em] text-slate-400 mb-3">Gym Sessions</div>
        <div className="mb-8">
          <DeltaBadge current={data.summary.total_gym} previous={prevData.summary.total_gym} />
        </div>

        <div className={`${cardCls} p-6 w-full max-w-md`}>
          <h3 className="text-slate-400 text-xs uppercase mb-4 tracking-[0.25em]">
            Most Frequent Lifts
          </h3>
          <div className="space-y-3">
            {data.highlights.top_exercises.map((ex, i) => (
              <div key={i} className="flex items-center justify-between text-lg font-semibold">
                <span>{ex}</span>
                <span className="text-rose-300 tabular-nums">#{i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </Slide>

      {/* Slide 7: On The Move */}
      <Slide isActive={currentSlide === 6} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400 mb-3">
          Endurance
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-8">On The Move</h2>

        <div className="mb-8 flex flex-col items-center gap-2">
          <div className="text-7xl md:text-8xl font-black tabular-nums text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-emerald-300 leading-none">
            {Math.round(data.summary.total_km)} km
          </div>
          <div className="text-xs uppercase tracking-[0.25em] text-slate-400 mb-1">
            Total Kilometers
          </div>
          <DeltaBadge
            current={data.summary.total_km}
            previous={prevData.summary.total_km}
            unit=" km"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 md:gap-6 w-full max-w-3xl">
          <div className={`${cardCls} p-6 flex flex-col items-center gap-1.5`}>
            <Footprints className="w-8 h-8 text-amber-300 mb-1" />
            <span className="text-3xl font-black tabular-nums">
              {Math.round(data.summary.total_km_run)} km
            </span>
            <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Running (Longest {data.highlights.longest_run.toFixed(1)})
            </span>
            <DeltaBadge
              current={data.summary.total_km_run}
              previous={prevData.summary.total_km_run}
              unit=" km"
            />
          </div>

          <div className={`${cardCls} p-6 flex flex-col items-center gap-1.5`}>
            <Bike className="w-8 h-8 text-emerald-300 mb-1" />
            <span className="text-3xl font-black tabular-nums">
              {Math.round(data.summary.total_km_cycle)} km
            </span>
            <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Cycling (Longest {data.highlights.longest_ride.toFixed(1)})
            </span>
            <DeltaBadge
              current={data.summary.total_km_cycle}
              previous={prevData.summary.total_km_cycle}
              unit=" km"
            />
          </div>
        </div>
      </Slide>

      {/* Slide 8: Distance Milestones */}
      <Slide isActive={currentSlide === 7} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400 mb-3">
          Milestones
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-10">Going the Distance</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-3xl mb-6">
          <div className={`${cardCls} p-8 flex flex-col items-center gap-3`}>
            <div className="p-3 rounded-2xl bg-amber-400/10 border border-amber-400/20">
              <Footprints className="w-8 h-8 text-amber-300" />
            </div>
            <div className="text-7xl font-black tabular-nums leading-none text-amber-200">
              {ms.runs15k}
            </div>
            <div className="text-sm uppercase tracking-[0.2em] text-slate-300 font-semibold">
              Runs ~15 km+ <span className="text-slate-400 font-normal">(≥14.5 km)</span>
            </div>
            <DeltaBadge current={ms.runs15k} previous={prevMs.runs15k} />
          </div>

          <div className={`${cardCls} p-8 flex flex-col items-center gap-3`}>
            <div className="p-3 rounded-2xl bg-emerald-400/10 border border-emerald-400/20">
              <Bike className="w-8 h-8 text-emerald-300" />
            </div>
            <div className="text-7xl font-black tabular-nums leading-none text-emerald-200">
              {ms.rides30k}
            </div>
            <div className="text-sm uppercase tracking-[0.2em] text-slate-300 font-semibold">
              Bike tours longer than 30 km
            </div>
            <DeltaBadge current={ms.rides30k} previous={prevMs.rides30k} />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 md:gap-4 w-full max-w-3xl">
          <div className={`${cardCls} p-4 flex flex-col items-center gap-1`}>
            <span className="text-2xl font-black tabular-nums text-white">{ms.runs10k}</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              Runs 10 km+
            </span>
            <DeltaBadge current={ms.runs10k} previous={prevMs.runs10k} />
          </div>
          <div className={`${cardCls} p-4 flex flex-col items-center gap-1`}>
            <span className="text-2xl font-black tabular-nums text-white">{ms.rides40k}</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              Rides 40 km+
            </span>
            <DeltaBadge current={ms.rides40k} previous={prevMs.rides40k} />
          </div>
          <div className={`${cardCls} p-4 flex flex-col items-center gap-1`}>
            <span className="text-2xl font-black tabular-nums text-white">{ms.rides50k}</span>
            <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              Rides 50 km+
            </span>
            <DeltaBadge current={ms.rides50k} previous={prevMs.rides50k} />
          </div>
        </div>
      </Slide>

      {/* Slide 9: 2026 vs 2025 Head-to-Head */}
      <Slide isActive={currentSlide === 8} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400 mb-2">
          Progress
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-8">2026 vs 2025</h2>
        <div className={`${cardCls} w-full max-w-3xl p-6 md:p-8 space-y-5`}>
          {comparisonRows.map((row) => {
            const maxVal = Math.max(row.curr, row.prev, 1);
            const currPct = (row.curr / maxVal) * 100;
            const prevPct = (row.prev / maxVal) * 100;
            return (
              <div key={row.label} className="text-left space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-slate-200">{row.label}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-slate-400 text-xs">
                      2025: {row.prev}
                      {row.unit}
                    </span>
                    <span className="font-black text-white">
                      {row.curr}
                      {row.unit}
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="h-2.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${row.color}`}
                      style={{ width: `${currPct}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-500/60"
                      style={{ width: `${prevPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Slide>

      {/* Slide 10: Running Hall of Fame */}
      <Slide isActive={currentSlide === 9} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400 mb-2">
          Leaderboard
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-8">Running Hall of Fame</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">
          <div className={`${cardCls} p-6`}>
            <h3 className="text-amber-300 text-xs uppercase tracking-[0.25em] mb-4 flex items-center gap-2 font-semibold">
              <Footprints className="w-4 h-4" /> Top 5 Distance
            </h3>
            <div className="space-y-1">
              {data.highlights.top_5_longest_runs.map((run, i) => {
                const pace = formatPace(run.distance_km, run.duration_sec);
                const speed =
                  run.duration_sec && run.duration_sec > 0
                    ? (run.distance_km / run.duration_sec) * 3600
                    : 0;
                const dur = formatDuration(run.duration_sec);
                return (
                  <div
                    key={i}
                    className="group relative flex justify-between items-center border-b border-white/5 py-2 px-2 -mx-2 rounded-lg last:border-0 hover:bg-white/[0.06] transition-colors cursor-default"
                  >
                    <span className="text-slate-400 text-sm tabular-nums">{run.date}</span>
                    <span className="font-bold tabular-nums">{run.distance_km.toFixed(1)} km</span>
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute bottom-full right-0 mb-2 z-30 whitespace-nowrap rounded-xl bg-slate-950/95 border border-amber-400/30 px-3 py-1.5 text-xs text-slate-200 shadow-xl backdrop-blur-md">
                      {pace && <span className="font-semibold text-amber-300">{pace}</span>}
                      {speed > 0 && <span className="text-slate-400 ml-2">{speed.toFixed(1)} km/h</span>}
                      {dur && <span className="text-slate-400 ml-2">· {dur}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`${cardCls} p-6`}>
            <h3 className="text-orange-300 text-xs uppercase tracking-[0.25em] mb-4 flex items-center gap-2 font-semibold">
              <Zap className="w-4 h-4" /> Top 5 Pace
            </h3>
            <div className="space-y-1">
              {data.highlights.top_5_fastest_runs.map((run, i) => {
                const dur = formatDuration(run.duration_sec);
                return (
                  <div
                    key={i}
                    className="group relative flex justify-between items-center border-b border-white/5 py-2 px-2 -mx-2 rounded-lg last:border-0 hover:bg-white/[0.06] transition-colors cursor-default"
                  >
                    <span className="text-slate-400 text-sm tabular-nums">{run.date}</span>
                    <span className="font-bold tabular-nums">{run.pace} /km</span>
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute bottom-full right-0 mb-2 z-30 whitespace-nowrap rounded-xl bg-slate-950/95 border border-orange-400/30 px-3 py-1.5 text-xs text-slate-200 shadow-xl backdrop-blur-md">
                      <span className="font-semibold text-orange-300">
                        {run.distance_km.toFixed(1)} km
                      </span>
                      <span className="text-slate-400 ml-2">{run.speed_kmh.toFixed(1)} km/h</span>
                      {dur && <span className="text-slate-400 ml-2">· {dur}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-slate-500">
          Hover a row for pace, speed &amp; distance
        </p>
      </Slide>

      {/* Slide 11: Running Spotlight */}
      <Slide isActive={currentSlide === 10} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400 mb-2">
          Spotlight
        </span>
        <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-6">
          Standout Runs
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5 w-full max-w-5xl">
          {spotlights.running.map((item) => (
            <RouteCard
              key={item.badge}
              item={item}
              accent="#fbbf24"
              glow="#f59e0b"
              badgeClass="bg-amber-400/15 text-amber-300 border-amber-400/25"
              isActive={currentSlide === 10}
            />
          ))}
        </div>
      </Slide>

      {/* Slide 12: Cycling Hall of Fame */}
      <Slide isActive={currentSlide === 11} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400 mb-2">
          Leaderboard
        </span>
        <h2 className="text-4xl font-black tracking-tight mb-8">Cycling Hall of Fame</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">
          <div className={`${cardCls} p-6`}>
            <h3 className="text-emerald-300 text-xs uppercase tracking-[0.25em] mb-4 flex items-center gap-2 font-semibold">
              <Bike className="w-4 h-4" /> Top 5 Distance
            </h3>
            <div className="space-y-1">
              {data.highlights.top_5_longest_rides.map((ride, i) => {
                const dur = ride.duration_str || formatDuration(ride.duration_sec);
                return (
                  <div
                    key={i}
                    className="group relative flex justify-between items-center border-b border-white/5 py-2 px-2 -mx-2 rounded-lg last:border-0 hover:bg-white/[0.06] transition-colors cursor-default"
                  >
                    <span className="text-slate-400 text-sm tabular-nums">{ride.date}</span>
                    <span className="font-bold tabular-nums">{ride.distance_km.toFixed(1)} km</span>
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute bottom-full right-0 mb-2 z-30 max-w-xs rounded-xl bg-slate-950/95 border border-emerald-400/30 px-3 py-1.5 text-left text-xs text-slate-200 shadow-xl backdrop-blur-md">
                      <div className="whitespace-nowrap">
                        {ride.speed_kmh && ride.speed_kmh > 0 && (
                          <span className="font-semibold text-emerald-300">
                            {ride.speed_kmh.toFixed(1)} km/h
                          </span>
                        )}
                        {dur && <span className="text-slate-400 ml-2">· {dur}</span>}
                      </div>
                      {ride.route && (
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {ride.route}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`${cardCls} p-6`}>
            <h3 className="text-amber-300 text-xs uppercase tracking-[0.25em] mb-4 flex items-center gap-2 font-semibold">
              <Zap className="w-4 h-4" /> Top 5 Speed
            </h3>
            <div className="space-y-1">
              {data.highlights.top_5_fastest_rides.map((ride, i) => {
                const dur = ride.duration_str || formatDuration(ride.duration_sec);
                return (
                  <div
                    key={i}
                    className="group relative flex justify-between items-center border-b border-white/5 py-2 px-2 -mx-2 rounded-lg last:border-0 hover:bg-white/[0.06] transition-colors cursor-default"
                  >
                    <span className="text-slate-400 text-sm tabular-nums">{ride.date}</span>
                    <span className="font-bold tabular-nums">{ride.speed_kmh.toFixed(1)} km/h</span>
                    <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute bottom-full right-0 mb-2 z-30 max-w-xs rounded-xl bg-slate-950/95 border border-amber-400/30 px-3 py-1.5 text-left text-xs text-slate-200 shadow-xl backdrop-blur-md">
                      <div className="whitespace-nowrap">
                        <span className="font-semibold text-amber-300">
                          {ride.distance_km.toFixed(1)} km
                        </span>
                        {dur && <span className="text-slate-400 ml-2">· {dur}</span>}
                      </div>
                      {ride.route && (
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {ride.route}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-slate-500">
          Hover a row for speed, distance &amp; route
        </p>
      </Slide>

      {/* Slide 13: Cycling Spotlight */}
      <Slide isActive={currentSlide === 12} color="bg-transparent">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400 mb-2">
          Spotlight
        </span>
        <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-6">
          Standout Rides
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-5 w-full max-w-5xl">
          {spotlights.cycling.map((item) => (
            <RouteCard
              key={item.badge}
              item={item}
              accent="#34d399"
              glow="#10b981"
              badgeClass="bg-emerald-400/15 text-emerald-300 border-emerald-400/25"
              isActive={currentSlide === 12}
            />
          ))}
        </div>
        <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-slate-500">
          Longest overall: 58.6 km on 2026-06-27 (manual log, no GPX)
        </p>
      </Slide>

      {/* Slide 14: Outro */}
      <Slide isActive={currentSlide === 13} color="bg-transparent">
        <Trophy className="w-28 h-28 text-amber-300 mb-6 drop-shadow-[0_0_28px_rgba(252,211,77,0.35)]" />
        <h1 className="text-5xl md:text-6xl font-black tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-emerald-300">
          What a Year!
        </h1>
        <p className="text-xl text-slate-300 mb-6">
          1,000+ km running and {data.summary.total_sessions} sessions strong. See you in 2027.
        </p>
        <div className="flex flex-wrap justify-center gap-3 max-w-2xl">
          <div className={`${cardCls} px-5 py-2.5 text-sm text-slate-300`}>
            <span className="text-amber-300 font-semibold">{powerDay}s</span> were your power days.
          </div>
          <div className={`${cardCls} px-5 py-2.5 text-sm text-slate-300 tabular-nums`}>
            Triple-threat day: <span className="text-emerald-300 font-semibold">{spotlights.bonus.tripleDay}</span>
          </div>
          <div className={`${cardCls} px-5 py-2.5 text-sm text-slate-300 tabular-nums`}>
            Earliest run: <span className="text-orange-300 font-semibold">{spotlights.bonus.earliestRun.time}</span> ({spotlights.bonus.earliestRun.date})
          </div>
        </div>
      </Slide>
    </div>
  );
}
