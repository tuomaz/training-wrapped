import os
import re
import glob
import math
import json
import xml.etree.ElementTree as ET
from datetime import datetime
from collections import defaultdict, Counter

YEAR = 2026
BASE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), str(YEAR))
OUTPUT_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), f"wrapped_data_{YEAR}.json")
OUTPUT_APP = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "training-wrapped-2025",
    "src",
    "data",
    f"wrapped_data_{YEAR}.json",
)


def parse_cykel_tsv(filepath):
    print(f"--- Parsing Cycling Data from {filepath} ---")
    rides = []
    with open(filepath, "r", encoding="utf-8") as f:
        for line_num, raw in enumerate(f, 1):
            line = raw.strip()
            if not line:
                continue
            parts = line.split("\t")
            date_val = parts[0].strip()
            dist_val = 0.0
            if len(parts) > 1:
                clean_dist = parts[1].lower().replace("km", "").replace(",", ".").strip()
                try:
                    dist_val = float(clean_dist)
                except ValueError:
                    pass

            duration_str = ""
            duration_sec = 0.0
            speed_val = 0.0
            if len(parts) > 2 and parts[2].strip():
                raw_dur = parts[2].strip()
                tp = raw_dur.split(".")
                if len(tp) == 3:
                    try:
                        h, m, s = int(tp[0]), int(tp[1]), int(tp[2])
                        duration_sec = h * 3600 + m * 60 + s
                        duration_str = f"{h}:{m:02d}:{s:02d}"
                        if duration_sec > 0 and dist_val > 0:
                            speed_val = (dist_val / duration_sec) * 3600
                    except ValueError:
                        pass

            route = parts[3].strip() if len(parts) > 3 else ""
            if date_val and dist_val > 0:
                rides.append({
                    "date": date_val,
                    "distance_km": dist_val,
                    "duration_str": duration_str,
                    "duration_sec": duration_sec,
                    "speed_kmh": speed_val,
                    "route": route,
                    "source": "cykel",
                    "type": "Cycling",
                })
    print(f"Found {len(rides)} bike rides in cykel log.")
    return rides


def parse_gym_2026(filepath):
    print(f"--- Parsing Gym Data from {filepath} ---")
    workouts = []
    date_pattern = re.compile(r"^26(\d{2})(\d{2})")

    with open(filepath, "r", encoding="utf-8") as f:
        lines = f.readlines()

    current_workout = None
    for line in lines:
        s = line.strip()
        if not s:
            continue
        match = date_pattern.match(s)
        if match:
            if current_workout:
                workouts.append(current_workout)
            current_workout = {
                "date": f"2026-{match.group(1)}-{match.group(2)}",
                "exercises": [],
            }
        elif current_workout:
            current_workout["exercises"].append(s)
    if current_workout:
        workouts.append(current_workout)

    print(f"Found {len(workouts)} gym workouts.")
    return workouts


def normalize_exercise(line):
    # Extract leading alphabetic Swedish exercise name before numbers/sets/parentheses
    m = re.match(r"^([A-Za-zÅÄÖåäö][A-Za-zÅÄÖåäö\s/\-]*?)(?:\s+\d|\s*\(|\s+med\b|,|$)", line.strip())
    if not m:
        return None
    name = " ".join(m.group(1).split()).strip()
    if len(name) < 3:
        return None
    # Group minor variants consistently
    low = name.lower()
    if low.startswith("ryggresning"):
        return "Ryggresning"
    if low.startswith("mage"):
        return "Mage"
    if low.startswith("bicepscurl"):
        return "Bicepscurl"
    if low.startswith("triceps"):
        return "Triceps"
    if low.startswith("hantelpress"):
        return "Hantelpress"
    if low.startswith("benböj"):
        return "Benböj"
    if low.startswith("militärpress"):
        return "Militärpress"
    if low.startswith("skivstångsrodd"):
        return "Skivstångsrodd"
    if low.startswith("marklyft"):
        return "Marklyft"
    if low.startswith("chins"):
        return "Chins"
    if low.startswith("dips"):
        return "Dips"
    if low.startswith("flys"):
        return "Flys"
    if low.startswith("balansplatta"):
        return "Balansplatta"
    return name


def compute_top_exercises(gym_workouts, n=3):
    counts = Counter()
    for w in gym_workouts:
        seen_in_workout = set()
        for ex in w["exercises"]:
            norm = normalize_exercise(ex)
            if norm and norm not in seen_in_workout:
                seen_in_workout.add(norm)
                counts[norm] += 1
    return [name for name, _ in counts.most_common(n)], counts.most_common(10)


def haversine(lat1, lon1, lat2, lon2):
    R = 6371
    dLat = math.radians(lat2 - lat1)
    dLon = math.radians(lon2 - lon1)
    a = (
        math.sin(dLat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dLon / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def parse_tcx_fallback(tcx_path, default_type):
    if not os.path.exists(tcx_path):
        return None
    try:
        tree = ET.parse(tcx_path)
        root = tree.getroot()
        ns = {"tcx": "http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"}
        activity = root.find(".//tcx:Activity", ns)
        if activity is None:
            return None
        sport = activity.get("Sport", default_type)
        id_node = activity.find("tcx:Id", ns)
        laps = activity.findall("tcx:Lap", ns)
        total_dist_m = sum(float(l.findtext("tcx:DistanceMeters", "0", ns) or 0) for l in laps)
        total_time_s = sum(float(l.findtext("tcx:TotalTimeSeconds", "0", ns) or 0) for l in laps)
        notes = activity.findtext("tcx:Notes", "", ns) or ""
        if total_dist_m <= 0 and total_time_s <= 0:
            return None
        date_str = id_node.text[:10] if id_node is not None and id_node.text else ""
        activity_type = "Cycling" if ("Cycl" in sport or "Bik" in sport) else "Walking" if "Walk" in sport else "Running"
        return {
            "date": date_str,
            "type": activity_type,
            "distance_km": total_dist_m / 1000.0,
            "duration_sec": total_time_s,
            "source": "tcx",
            "note": notes.strip(),
        }
    except Exception:
        return None


def parse_gps_2026(directory):
    print(f"--- Parsing GPS files from {directory} ---")
    stats = []
    files = sorted(glob.glob(os.path.join(directory, f"*{YEAR}*.gpx")))
    ns = {
        "gpx": "http://www.topografix.com/GPX/1/1",
        "gpxtpx": "http://www.garmin.com/xmlschemas/TrackPointExtension/v1",
    }

    for fpath in files:
        fname = os.path.basename(fpath)
        parts = fname.split("_")
        raw_type = parts[-1].split(".")[0] if len(parts) >= 3 else "Running"
        if "Cycling" in raw_type or "Biking" in raw_type:
            activity_type = "Cycling"
        elif "Walking" in raw_type:
            activity_type = "Walking"
        else:
            activity_type = "Running"

        try:
            tree = ET.parse(fpath)
            root = tree.getroot()
            trackpoints = root.findall(".//gpx:trkpt", ns)
            if not trackpoints:
                tcx_path = os.path.splitext(fpath)[0] + ".tcx"
                fallback = parse_tcx_fallback(tcx_path, activity_type)
                if fallback:
                    print(f"  TCX fallback used for {fname}: {fallback['distance_km']:.1f} km, {fallback['duration_sec']:.0f}s ({fallback['note']})")
                    stats.append(fallback)
                continue

            total_dist = 0.0
            start_time = None
            end_time = None
            last_valid = None

            for trkpt in trackpoints:
                lat = float(trkpt.get("lat"))
                lon = float(trkpt.get("lon"))
                time_node = trkpt.find("gpx:time", ns)

                accuracy = 0.0
                ext = trkpt.find("gpx:extensions", ns)
                if ext is not None:
                    tpe = ext.find("gpxtpx:TrackPointExtension", ns)
                    if tpe is not None:
                        acc_node = tpe.find("gpxtpx:accuracy", ns)
                        if acc_node is not None:
                            try:
                                accuracy = float(acc_node.text)
                            except ValueError:
                                pass
                if accuracy > 25.0:
                    continue

                t = None
                if time_node is not None:
                    t = datetime.fromisoformat(time_node.text.replace("Z", "+00:00"))
                    if start_time is None:
                        start_time = t
                    end_time = t

                if last_valid:
                    dist = haversine(last_valid["lat"], last_valid["lon"], lat, lon)
                    if t and last_valid["time"]:
                        td = (t - last_valid["time"]).total_seconds()
                        if td > 0:
                            if (dist * 1000) / td < 15.0:
                                total_dist += dist
                                last_valid = {"lat": lat, "lon": lon, "time": t}
                        else:
                            last_valid = {"lat": lat, "lon": lon, "time": t}
                    else:
                        total_dist += dist
                        last_valid = {"lat": lat, "lon": lon, "time": t}
                else:
                    last_valid = {"lat": lat, "lon": lon, "time": t}

            duration = (end_time - start_time).total_seconds() if start_time and end_time else 0.0
            date_str = str(start_time)[:10] if start_time else parts[1][:10]
            stats.append({
                "date": date_str,
                "type": activity_type,
                "distance_km": total_dist,
                "duration_sec": duration,
                "source": "gpx",
            })
        except Exception as e:
            print(f"  Error parsing {fname}: {e}")
            continue

    print(f"Found {len(stats)} GPS/TCX activities.")
    return stats


def merge_cycling(gps_cycling, log_cycling):
    by_date_gps = defaultdict(list)
    by_date_log = defaultdict(list)
    for r in gps_cycling:
        by_date_gps[r["date"]].append(r)
    for r in log_cycling:
        by_date_log[r["date"]].append(r)

    merged = []
    all_dates = sorted(set(by_date_gps) | set(by_date_log))
    for d in all_dates:
        gs = sorted(by_date_gps.get(d, []), key=lambda x: x["distance_km"])
        ls = sorted(by_date_log.get(d, []), key=lambda x: x["distance_km"])
        used_g = set()

        for lr in ls:
            # Find closest unmatched GPS ride on same date (within 3 km)
            best_idx = None
            best_diff = 3.0
            for idx, gr in enumerate(gs):
                if idx in used_g:
                    continue
                diff = abs(lr["distance_km"] - gr["distance_km"])
                if diff <= best_diff:
                    best_diff = diff
                    best_idx = idx
            if best_idx is not None:
                gr = gs[best_idx]
                used_g.add(best_idx)
                dur_sec = lr["duration_sec"] if lr["duration_sec"] > 0 else gr["duration_sec"]
                speed = lr["speed_kmh"] if lr["speed_kmh"] > 0 else (
                    (lr["distance_km"] / dur_sec) * 3600 if dur_sec > 0 else 0.0
                )
                merged.append({
                    "date": d,
                    "type": "Cycling",
                    "distance_km": lr["distance_km"],
                    "duration_sec": dur_sec,
                    "duration_str": lr["duration_str"],
                    "speed_kmh": speed,
                    "route": lr["route"],
                    "source": "merged",
                })
            else:
                merged.append({
                    "date": d,
                    "type": "Cycling",
                    "distance_km": lr["distance_km"],
                    "duration_sec": lr["duration_sec"],
                    "duration_str": lr["duration_str"],
                    "speed_kmh": lr["speed_kmh"],
                    "route": lr["route"],
                    "source": "cykel",
                })

        for idx, gr in enumerate(gs):
            if idx not in used_g:
                speed = (gr["distance_km"] / gr["duration_sec"]) * 3600 if gr["duration_sec"] > 0 else 0.0
                merged.append({
                    "date": d,
                    "type": "Cycling",
                    "distance_km": gr["distance_km"],
                    "duration_sec": gr["duration_sec"],
                    "speed_kmh": speed,
                    "source": "gpx",
                })

    return merged


def get_more_stats(activities, gym_workouts):
    monthly_counts = defaultdict(lambda: {"run": 0, "cycle": 0, "gym": 0, "walk": 0})
    for a in activities:
        if "-" in a["date"]:
            m = int(a["date"].split("-")[1])
            atype = a.get("type", "Other").lower()
            if "run" in atype:
                cat = "run"
            elif "cycl" in atype or "bike" in atype:
                cat = "cycle"
            elif "walk" in atype:
                cat = "walk"
            else:
                cat = "run"
            monthly_counts[m][cat] += 1

    for g in gym_workouts:
        if "-" in g["date"]:
            m = int(g["date"].split("-")[1])
            monthly_counts[m]["gym"] += 1

    monthly_data = []
    for m in range(1, 13):
        d = monthly_counts[m]
        monthly_data.append({
            "month": m,
            "run": d["run"],
            "cycle": d["cycle"],
            "gym": d["gym"],
            "walk": d["walk"],
            "total": d["run"] + d["cycle"] + d["gym"] + d["walk"],
        })

    all_dates = [a["date"] for a in activities] + [g["date"] for g in gym_workouts]
    day_counts = defaultdict(int)
    for d_str in all_dates:
        dt = datetime.strptime(d_str, "%Y-%m-%d")
        day_counts[dt.weekday()] += 1
    day_names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    dow_data = [{"day": day_names[i], "count": day_counts[i]} for i in range(7)]

    unique_dates = sorted(set(all_dates))
    current_streak = 0
    max_streak = 0
    last_date = None
    for d_str in unique_dates:
        d = datetime.strptime(d_str, "%Y-%m-%d")
        if last_date:
            delta = (d - last_date).days
            if delta == 1:
                current_streak += 1
            elif delta > 1:
                max_streak = max(max_streak, current_streak)
                current_streak = 1
        else:
            current_streak = 1
        last_date = d
    max_streak = max(max_streak, current_streak)

    weekly_stats = defaultdict(lambda: {"run_dist": 0.0, "cycle_dist": 0.0, "gym_count": 0})
    for a in activities:
        dt = datetime.strptime(a["date"], "%Y-%m-%d")
        week = dt.isocalendar()[1]
        dist = a.get("distance_km", 0)
        atype = a.get("type", "").lower()
        if "run" in atype:
            weekly_stats[week]["run_dist"] += dist
        elif "cycl" in atype:
            weekly_stats[week]["cycle_dist"] += dist
    for g in gym_workouts:
        dt = datetime.strptime(g["date"], "%Y-%m-%d")
        week = dt.isocalendar()[1]
        weekly_stats[week]["gym_count"] += 1

    best_run_week = max(weekly_stats.items(), key=lambda x: x[1]["run_dist"], default=(0, {"run_dist": 0}))
    best_cycle_week = max(weekly_stats.items(), key=lambda x: x[1]["cycle_dist"], default=(0, {"cycle_dist": 0}))
    best_gym_month_idx = max(range(1, 13), key=lambda m: monthly_counts[m]["gym"], default=1)

    return {
        "monthly": monthly_data,
        "day_of_week": dow_data,
        "longest_streak": max_streak,
        "best_run_week": {"week": best_run_week[0], "distance": best_run_week[1]["run_dist"]},
        "best_cycle_week": {"week": best_cycle_week[0], "distance": best_cycle_week[1]["cycle_dist"]},
        "best_gym_month": {"month": best_gym_month_idx, "count": monthly_counts[best_gym_month_idx]["gym"]},
    }


def generate_wrapped_json():
    log_cycling = parse_cykel_tsv(os.path.join(BASE_DIR, "cykel"))
    gym = parse_gym_2026(os.path.join(BASE_DIR, "gym"))
    gps_activities = parse_gps_2026(os.path.join(BASE_DIR, "RunnerUp"))

    gps_running = [a for a in gps_activities if a["type"] == "Running"]
    gps_cycling = [a for a in gps_activities if a["type"] == "Cycling"]
    gps_walking = [a for a in gps_activities if a["type"] == "Walking"]

    all_cycling = merge_cycling(gps_cycling, log_cycling)
    all_activities = gps_running + all_cycling + gps_walking

    extra_stats = get_more_stats(all_activities, gym)
    top_exercises, _ = compute_top_exercises(gym, n=3)

    total_km_run = sum(a["distance_km"] for a in gps_running)
    total_km_cycle = sum(a["distance_km"] for a in all_cycling)

    running_with_speed = []
    for r in gps_running:
        if r.get("duration_sec", 0) > 0 and r.get("distance_km", 0) > 0.5:
            duration_sec = r["duration_sec"]
            dist_km = r["distance_km"]
            speed_kmh = (dist_km / duration_sec) * 3600
            sec_per_km = duration_sec / dist_km
            mins = int(sec_per_km // 60)
            secs = int(sec_per_km % 60)
            running_with_speed.append({**r, "speed_kmh": speed_kmh, "pace": f"{mins}:{secs:02d}"})

    top_5_longest_runs = sorted(gps_running, key=lambda x: x["distance_km"], reverse=True)[:5]
    top_5_fastest_runs = sorted(running_with_speed, key=lambda x: x["speed_kmh"], reverse=True)[:5]

    cycling_with_speed = [
        {**r, "speed_kmh": r["speed_kmh"]}
        for r in all_cycling
        if r.get("speed_kmh", 0) > 0 and r.get("distance_km", 0) > 0.5
    ]
    top_5_longest_rides = sorted(all_cycling, key=lambda x: x["distance_km"], reverse=True)[:5]
    top_5_fastest_rides = sorted(cycling_with_speed, key=lambda x: x["speed_kmh"], reverse=True)[:5]

    wrapped_data = {
        "year": YEAR,
        "summary": {
            "total_sessions": len(all_activities) + len(gym),
            "total_km": total_km_run + total_km_cycle,
            "total_km_run": total_km_run,
            "total_km_cycle": total_km_cycle,
            "total_gym": len(gym),
            "total_cardio": len(all_activities),
            "total_hours": sum(a.get("duration_sec", 0) for a in all_activities) / 3600 + len(gym),
        },
        "highlights": {
            "longest_run": max([a["distance_km"] for a in gps_running], default=0),
            "longest_ride": max([a["distance_km"] for a in all_cycling], default=0),
            "top_exercises": top_exercises,
            "longest_streak": extra_stats["longest_streak"],
            "best_run_week": extra_stats["best_run_week"],
            "best_cycle_week": extra_stats["best_cycle_week"],
            "best_gym_month": extra_stats["best_gym_month"],
            "top_5_longest_runs": top_5_longest_runs,
            "top_5_fastest_runs": top_5_fastest_runs,
            "top_5_longest_rides": top_5_longest_rides,
            "top_5_fastest_rides": top_5_fastest_rides,
        },
        "charts": {
            "monthly": extra_stats["monthly"],
            "day_of_week": extra_stats["day_of_week"],
        },
        "gym_log": gym,
        "cardio_log": all_activities,
    }

    for out in (OUTPUT_ROOT, OUTPUT_APP):
        with open(out, "w", encoding="utf-8") as f:
            json.dump(wrapped_data, f, indent=2, ensure_ascii=False)
        print(f"Generated {out}")

    print("\n=== 2026 SUMMARY ===")
    print(json.dumps(wrapped_data["summary"], indent=2))
    print("Top exercises:", top_exercises)
    print("Longest streak:", extra_stats["longest_streak"])
    print("Best run week:", extra_stats["best_run_week"])
    print("Best cycle week:", extra_stats["best_cycle_week"])
    print("Best gym month:", extra_stats["best_gym_month"])
    print("Merged cycling rides:", len(all_cycling))


if __name__ == "__main__":
    generate_wrapped_json()
