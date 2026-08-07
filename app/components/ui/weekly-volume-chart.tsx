"use client";

import { useState } from "react";

export default function WeeklyVolumeChart({
  daysData,
  totalHours,
}: {
  daysData: { date: string; mins: number }[];
  totalHours: number;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const maxMins = Math.max(...daysData.map((d) => d.mins), 1);
  const maxBarPx = 80;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">Weekly Training Volume</p>
        <p className="text-sm text-[#7C8B85]">{totalHours.toFixed(1)}h</p>
      </div>

      <div className="mt-4 flex items-end gap-3 h-20 overflow-hidden">
        {daysData.map((d, i) => {
          const heightPx = Math.round((d.mins / maxMins) * maxBarPx);
          const active = i === daysData.length - 1;
          const hours = d.mins / 60;
          return (
            <div key={d.date} className="flex-1 flex flex-col items-center justify-end">
              <button
                onClick={() => setSelected(i === selected ? null : i)}
                className="relative w-full"
                aria-label={`Show hours for ${d.date}`}>
                {selected === i && (
                  <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 whitespace-nowrap rounded-md bg-black/80 px-2 py-1 text-xs">
                    {hours.toFixed(2)}h
                  </div>
                )}
                <div
                  className={`w-full rounded-sm ${active ? "bg-orange-500" : "bg-orange-600"}`}
                  style={{ height: `${Math.max(6, heightPx)}px`, maxHeight: `${maxBarPx}px` }}
                />
              </button>
            </div>
          );
        })}
      </div>

      {selected !== null && (
        <p className="mt-3 text-sm text-[#7C8B85]">{`Selected: ${(daysData[selected].mins / 60).toFixed(2)} hours (${daysData[selected].date})`}</p>
      )}
    </div>
  );
}
