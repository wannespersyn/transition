"use client";

import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";

export type ScatterPoint = {
  x: number;
  y: number;
  label: string;
};

type TooltipPayloadItem = {
  payload: ScatterPoint;
};

function ChartTooltip({
  active,
  payload,
  xUnit,
  yUnit,
}: Readonly<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
  xUnit: string;
  yUnit: string;
}>) {
  if (!active || !payload?.length) return null;
  const { x, y, label } = payload[0].payload;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2 shadow-xl">
      <p className="text-xs text-[#7C8B85]">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold text-white">
        {x.toFixed(1)}
        {xUnit} → {y.toFixed(1)}
        {yUnit}
      </p>
    </div>
  );
}

export function ConnectionScatterChart({
  title,
  xLabel,
  yLabel,
  xUnit,
  yUnit,
  points,
  color,
  emptyMessage,
  minPoints = 2,
}: Readonly<{
  title: string;
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
  points: ScatterPoint[];
  color: string;
  emptyMessage: string;
  minPoints?: number;
}>) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">{title}</p>

      {points.length < minPoints ? (
        <div className="flex h-48 items-center justify-center px-4 text-center text-sm text-[#7C8B85]">
          {emptyMessage}
        </div>
      ) : (
        <>
          <div className="mt-5 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.07)" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name={xLabel}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  label={{ value: `${xLabel} (${xUnit.trim()})`, position: "insideBottom", offset: -12, fill: "#7C8B85", fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name={yLabel}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#7C8B85", fontSize: 11 }}
                  width={40}
                />
                <Tooltip
                  content={<ChartTooltip xUnit={xUnit} yUnit={yUnit} />}
                  cursor={{ strokeDasharray: "3 3", stroke: "rgba(255,255,255,0.2)" }}
                />
                <Scatter
                  data={points}
                  fill={color}
                  shape={(props: { cx?: number; cy?: number }) => (
                    <circle cx={props.cx} cy={props.cy} r={5} fill={color} />
                  )}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-xs text-[#7C8B85]">
            {points.length} data point{points.length === 1 ? "" : "s"} · {yLabel} vs {xLabel}
          </p>
        </>
      )}
    </div>
  );
}
