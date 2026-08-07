"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ACTIVITY_META, ACTIVITY_ORDER, type ActivityKey } from "./activity-meta";

export type MonthlyVolume = {
  key: string;
  label: string;
} & Record<ActivityKey, number>;

const SERIES: ActivityKey[] = [...ACTIVITY_ORDER, "other"];

type TooltipPayloadItem = {
  dataKey: ActivityKey;
  value: number;
};

function ChartTooltip({
  active,
  payload,
  label,
}: Readonly<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}>) {
  if (!active || !payload?.length) return null;

  const rows = payload.filter((entry) => entry.value > 0);
  if (rows.length === 0) return null;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2.5 shadow-xl">
      <p className="text-xs font-medium text-[#7C8B85]">{label}</p>
      <div className="mt-1.5 space-y-1">
        {rows.map((entry) => (
          <div key={entry.dataKey} className="flex items-center gap-3 text-xs">
            <span
              className="h-[2px] w-3 shrink-0 rounded-full"
              style={{ backgroundColor: ACTIVITY_META[entry.dataKey].color }}
            />
            <span className="text-[#C7D1CB]">{ACTIVITY_META[entry.dataKey].label}</span>
            <span className="ml-auto font-mono font-semibold text-white">
              {(entry.value / 60).toFixed(1)}h
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrainingVolumeChart({ data }: Readonly<{ data: MonthlyVolume[] }>) {
  const totalHours =
    data.reduce((sum, month) => sum + SERIES.reduce((s, key) => s + month[key], 0), 0) / 60;

  const present = SERIES.filter((key) => data.some((month) => month[key] > 0));

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
          Training Volume
        </p>
        <p className="text-sm text-[#7C8B85]">{totalHours.toFixed(1)}h</p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-[#7C8B85]">
          No workouts recorded yet.
        </div>
      ) : (
        <>
          <div className="mt-5 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barCategoryGap="34%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.07)" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  width={32}
                  tickFormatter={(v: number) => `${Math.round(v / 60)}h`}
                />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<ChartTooltip />} />
                {SERIES.map((key, i) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={ACTIVITY_META[key].label}
                    stackId="volume"
                    fill={ACTIVITY_META[key].color}
                    maxBarSize={22}
                    radius={i === SERIES.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#7C8B85]">
            {present.map((key) => (
              <div key={key} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: ACTIVITY_META[key].color }}
                />
                {ACTIVITY_META[key].label}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
