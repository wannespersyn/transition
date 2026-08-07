"use client";

import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";

export type DailyWater = {
  date: string;
  label: string;
  liters: number;
};

const WATER_COLOR = "#3987e5";

type TooltipPayloadItem = {
  payload: DailyWater;
};

function ChartTooltip({
  active,
  payload,
}: Readonly<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
}>) {
  if (!active || !payload?.length) return null;
  const { label, liters } = payload[0].payload;
  if (liters === 0) return null;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2 shadow-xl">
      <p className="text-xs text-[#7C8B85]">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold text-white">{liters.toFixed(1)} L</p>
    </div>
  );
}

export function WaterIntakeChart({
  data,
  target,
}: Readonly<{ data: DailyWater[]; target: number }>) {
  const loggedDays = data.filter((d) => d.liters > 0);
  const avg =
    loggedDays.length > 0
      ? loggedDays.reduce((sum, d) => sum + d.liters, 0) / loggedDays.length
      : 0;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">Water Intake</p>
        <p className="text-sm text-white">
          avg <span className="font-mono font-semibold">{avg.toFixed(1)}</span> L
        </p>
      </div>

      {loggedDays.length === 0 ? (
        <div className="flex h-32 items-center justify-center text-sm text-[#7C8B85]">
          No water intake logged yet.
        </div>
      ) : (
        <div className="mt-5 h-32">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barCategoryGap="30%" margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
              <XAxis dataKey="label" hide />
              <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<ChartTooltip />} />
              <ReferenceLine y={target} stroke="rgba(255,255,255,0.25)" strokeDasharray="4 4" />
              <Bar dataKey="liters" radius={[3, 3, 0, 0]} maxBarSize={16}>
                {data.map((d) => (
                  <Cell key={d.date} fill={d.liters > 0 ? WATER_COLOR : "rgba(255,255,255,0.06)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="mt-3 text-xs text-[#7C8B85]">Dashed line = target ({target.toFixed(1)} L)</p>
    </div>
  );
}
