export interface WrappedData {
  year: number;
  summary: {
    total_sessions: number;
    total_km: number;
    total_km_run: number;
    total_km_cycle: number;
    total_gym: number;
    total_cardio: number;
    total_hours: number;
  };
  highlights: {
    longest_run: number;
    longest_ride: number;
    most_active_month?: string;
    top_exercises: string[];
    longest_streak: number;
    best_run_week: { week: number; distance: number };
    best_cycle_week: { week: number; distance: number };
    best_gym_month: { month: number; count: number };
    top_5_longest_runs: { date: string; distance_km: number; duration_sec?: number }[];
    top_5_fastest_runs: {
      date: string;
      distance_km: number;
      duration_sec?: number;
      speed_kmh: number;
      pace: string;
    }[];
    top_5_longest_rides: {
      date: string;
      distance_km: number;
      duration_sec?: number;
      duration_str?: string;
      speed_kmh?: number;
      route?: string;
    }[];
    top_5_fastest_rides: {
      date: string;
      distance_km: number;
      duration_sec?: number;
      duration_str?: string;
      speed_kmh: number;
      route?: string;
    }[];
  };
  charts: {
    monthly: { month: number; run: number; cycle: number; gym: number; total: number }[];
    day_of_week: { day: string; count: number }[];
  };
  gym_log: {
    date: string;
    exercises: string[];
  }[];
  cardio_log: {
    date: string;
    type: string;
    distance_km: number;
    duration_sec?: number;
  }[];
}

export const MONTH_NAMES = [
  '',
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
