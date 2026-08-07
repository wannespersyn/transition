"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ACTIVITY_META, ACTIVITY_ORDER, type ActivityKey } from "./activity-meta";

const RING_ORDER: ActivityKey[] = [...ACTIVITY_ORDER, "other"];

type Slice = {
  key: ActivityKey;
  label: string;
  color: string;
  minutes: number;
};

function DonutTooltip({
  active,
  payload,
  totalMinutes,
}: Readonly<{
  active?: boolean;
  payload?: { payload: Slice }[];
  totalMinutes: number;
}>) {
  if (!active || !payload?.length) return null;
  const { label, color, minutes } = payload[0].payload;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2 shadow-xl">
      <div className="flex items-center gap-2 text-xs">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-[#C7D1CB]">{label}</span>
        <span className="ml-3 font-mono font-semibold text-white">{(minutes / 60).toFixed(1)}h</span>
      </div>
      <p className="mt-0.5 text-[11px] text-[#7C8B85]">
        {Math.round((minutes / totalMinutes) * 100)}% of total
      </p>
    </div>
  );
}

export function DisciplineBreakdownChart({
  totals,
}: Readonly<{ totals: Record<ActivityKey, number> }>) {
  const totalMinutes = RING_ORDER.reduce((sum, key) => sum + totals[key], 0);

  const slices: Slice[] = RING_ORDER.filter((key) => totals[key] > 0).map((key) => ({
    key,
    label: ACTIVITY_META[key].label,
    color: ACTIVITY_META[key].color,
    minutes: totals[key],
  }));

  const totalHours = totalMinutes / 60;

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
        Discipline Breakdown
      </p>

      {slices.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-[#7C8B85]">
          No workouts recorded yet.
        </div>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-40 w-40 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="minutes"
                  nameKey="label"
                  innerRadius="70%"
                  outerRadius="100%"
                  paddingAngle={slices.length > 1 ? 3 : 0}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.key} fill={slice.color} />
                  ))}
                </Pie>
                <Tooltip content={<DonutTooltip totalMinutes={totalMinutes} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="font-mono text-2xl text-white">{totalHours.toFixed(1)}h</p>
              <p className="text-[11px] text-[#7C8B85]">total</p>
            </div>
          </div>

          <div className="w-full flex-1 space-y-2.5">
            {slices.map((slice) => (
              <div key={slice.key} className="flex items-center gap-2.5 text-sm">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-[#C7D1CB]">{slice.label}</span>
                <span className="ml-auto font-mono text-xs text-[#7C8B85]">
                  {(slice.minutes / 60).toFixed(1)}h · {Math.round((slice.minutes / totalMinutes) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
