"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { STATUS_COLOR } from "./status-colors";

export type DailySleep = {
  date: string;
  label: string;
  hours: number;
};

type TooltipPayloadItem = {
  payload: DailySleep;
};

function ChartTooltip({
  active,
  payload,
}: Readonly<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
}>) {
  if (!active || !payload?.length) return null;
  const { label, hours } = payload[0].payload;
  if (hours === 0) return null;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2 shadow-xl">
      <p className="text-xs text-[#7C8B85]">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold text-white">{hours.toFixed(1)}h</p>
    </div>
  );
}

export function SleepChart({
  data,
  target,
}: Readonly<{ data: DailySleep[]; target: number }>) {
  const loggedNights = data.filter((d) => d.hours > 0);
  const avg =
    loggedNights.length > 0
      ? loggedNights.reduce((sum, d) => sum + d.hours, 0) / loggedNights.length
      : 0;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">Sleep</p>
        <p className="text-sm text-white">
          avg <span className="font-mono font-semibold">{avg.toFixed(1)}</span> h
        </p>
      </div>

      {loggedNights.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-[#7C8B85]">
          No sleep data logged yet.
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
                  interval="preserveStartEnd"
                  dy={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  width={32}
                  tickFormatter={(v: number) => `${v}h`}
                />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<ChartTooltip />} />
                <ReferenceLine
                  y={target}
                  stroke="rgba(255,255,255,0.35)"
                  strokeDasharray="4 4"
                  ifOverflow="extendDomain"
                />
                <Bar dataKey="hours" maxBarSize={18} radius={[3, 3, 0, 0]}>
                  {data.map((d) => (
                    <Cell
                      key={d.date}
                      fill={
                        d.hours === 0
                          ? "rgba(255,255,255,0.06)"
                          : d.hours >= target
                            ? STATUS_COLOR.onTarget
                            : STATUS_COLOR.offTarget
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#7C8B85]">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR.onTarget }} />
              {target}h or more
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR.offTarget }} />
              Under {target}h
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full border-t-2 border-dashed border-white/35" />
              Recommended ({target}h)
            </div>
          </div>
        </>
      )}
    </div>
  );
}
