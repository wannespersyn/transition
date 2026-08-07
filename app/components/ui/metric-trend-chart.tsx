"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type TrendPoint = {
  date: string;
  label: string;
  value: number;
};

type TooltipPayloadItem = {
  payload: TrendPoint;
};

function ChartTooltip({
  active,
  payload,
  unit,
  decimals,
}: Readonly<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
  unit: string;
  decimals: number;
}>) {
  if (!active || !payload?.length) return null;
  const { label, value } = payload[0].payload;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2 shadow-xl">
      <p className="text-xs text-[#7C8B85]">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold text-white">
        {value.toFixed(decimals)}
        {unit}
      </p>
    </div>
  );
}

export function MetricTrendChart({
  title,
  data,
  unit,
  color,
  decimals = 1,
  emptyMessage,
}: Readonly<{
  title: string;
  data: TrendPoint[];
  unit: string;
  color: string;
  decimals?: number;
  emptyMessage: string;
}>) {
  const latest = data.at(-1);
  const previous = data.length > 1 ? data.at(-2) : undefined;
  const delta = latest && previous ? latest.value - previous.value : null;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">{title}</p>
        {latest ? (
          <p className="text-sm text-white">
            <span className="font-mono font-semibold">{latest.value.toFixed(decimals)}</span>
            {unit}
            {delta !== null && (
              <span className="ml-2 text-xs text-[#7C8B85]">
                ({delta >= 0 ? "+" : ""}
                {delta.toFixed(decimals)}
                {unit} since {previous!.label})
              </span>
            )}
          </p>
        ) : null}
      </div>

      {data.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-[#7C8B85]">{emptyMessage}</div>
      ) : (
        <div className="mt-5 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                width={36}
                domain={["dataMin - 1", "dataMax + 1"]}
                tickFormatter={(v: number) => v.toFixed(decimals)}
              />
              <Tooltip content={<ChartTooltip unit={unit} decimals={decimals} />} />
              <Line
                dataKey="value"
                type="monotone"
                stroke={color}
                strokeWidth={2}
                dot={{ r: 4, fill: color, strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
