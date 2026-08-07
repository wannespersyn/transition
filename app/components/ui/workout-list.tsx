"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACTIVITY_META, classifyActivity } from "./activity-meta";

export type WorkoutListItem = {
  activity_type: string;
  start_date: string;
  duration_min: number | null;
  distance_km: number | null;
  energy_kcal: number | null;
  pendingDuplicatePairKey?: string;
};

function formatDuration(minutes: number | null): string {
  if (!minutes) return "—";
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function DuplicateBadgeRow({ pairKey }: Readonly<{ pairKey: string }>) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  async function decide(decision: "duplicate" | "distinct") {
    setSubmitting(true);
    try {
      await fetch("/api/workout-duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pairKey, decision }),
      });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-1 flex items-center gap-2">
      <span className="rounded-full border border-[#F0A63C]/30 bg-[#F0A63C]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#F0A63C]">
        Possible duplicate
      </span>
      <button
        type="button"
        disabled={submitting}
        onClick={() => decide("duplicate")}
        className="text-[11px] font-medium text-[#C8F169] hover:underline disabled:opacity-50"
      >
        Merge
      </button>
      <button
        type="button"
        disabled={submitting}
        onClick={() => decide("distinct")}
        className="text-[11px] font-medium text-[#7C8B85] hover:underline disabled:opacity-50"
      >
        Not a duplicate
      </button>
    </div>
  );
}

export function WorkoutList({ workouts }: Readonly<{ workouts: WorkoutListItem[] }>) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
        Recent Workouts
      </p>

      {workouts.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-[#7C8B85]">
          No workouts recorded yet.
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-white/5">
          {workouts.map((workout, i) => {
            const key = classifyActivity(workout.activity_type);
            const meta = ACTIVITY_META[key];

            return (
              <li key={`${workout.start_date}-${i}`} className="flex items-start gap-3 py-3">
                <span
                  className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">
                    {key === "other" ? workout.activity_type : meta.label}
                  </p>
                  <p className="text-xs text-[#7C8B85]">{formatDate(workout.start_date)}</p>
                  {workout.pendingDuplicatePairKey ? (
                    <DuplicateBadgeRow pairKey={workout.pendingDuplicatePairKey} />
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-3 font-mono text-xs text-[#7C8B85]">
                  <span>{formatDuration(workout.duration_min)}</span>
                  {workout.distance_km ? <span>{workout.distance_km.toFixed(1)} km</span> : null}
                  {workout.energy_kcal ? <span>{Math.round(workout.energy_kcal)} kcal</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
