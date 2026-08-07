"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { MACRO_META, MACRO_ORDER, type MacroKey } from "./macro-meta";

type Slice = {
  key: MacroKey;
  label: string;
  color: string;
  grams: number;
};

function DonutTooltip({
  active,
  payload,
  totalGrams,
}: Readonly<{
  active?: boolean;
  payload?: { payload: Slice }[];
  totalGrams: number;
}>) {
  if (!active || !payload?.length) return null;
  const { label, color, grams } = payload[0].payload;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B0F0E]/95 px-3 py-2 shadow-xl">
      <div className="flex items-center gap-2 text-xs">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-[#C7D1CB]">{label}</span>
        <span className="ml-3 font-mono font-semibold text-white">{Math.round(grams)}g</span>
      </div>
      <p className="mt-0.5 text-[11px] text-[#7C8B85]">
        {Math.round((grams / totalGrams) * 100)}% of total
      </p>
    </div>
  );
}

export function MacroSplitChart({
  averages,
}: Readonly<{ averages: Record<MacroKey, number> }>) {
  const totalGrams = MACRO_ORDER.reduce((sum, key) => sum + averages[key], 0);

  const slices: Slice[] = MACRO_ORDER.filter((key) => averages[key] > 0).map((key) => ({
    key,
    label: MACRO_META[key].label,
    color: MACRO_META[key].color,
    grams: averages[key],
  }));

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
        Macro Split — Daily Average
      </p>

      {slices.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-[#7C8B85]">
          No macros logged yet.
        </div>
      ) : (
        <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
          <div className="relative h-40 w-40 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="grams"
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
                <Tooltip content={<DonutTooltip totalGrams={totalGrams} />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="font-mono text-2xl text-white">{Math.round(totalGrams)}g</p>
              <p className="text-[11px] text-[#7C8B85]">total</p>
            </div>
          </div>

          <div className="w-full flex-1 space-y-2.5">
            {slices.map((slice) => (
              <div key={slice.key} className="flex items-center gap-2.5 text-sm">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
                <span className="text-[#C7D1CB]">{slice.label}</span>
                <span className="ml-auto font-mono text-xs text-[#7C8B85]">
                  {Math.round(slice.grams)}g · {Math.round((slice.grams / totalGrams) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
