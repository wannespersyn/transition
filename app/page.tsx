import { getDashboardSnapshot } from "@/lib/dashboard-data";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

function formatMetricValue(value: number, unit: string | null) {
  const formatted = new Intl.NumberFormat("en-GB", {
    maximumFractionDigits: 2,
  }).format(value);
  return unit ? `${formatted} ${unit}` : formatted;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function Home() {
  const snapshot = await getDashboardSnapshot(30);
  const metricCount = snapshot.dailyMetrics.length;
  const workoutCount = snapshot.workouts.length;
  const latestImport = snapshot.latestImport;

  return (
    <main className="flex-1 bg-background text-foreground">
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-8 px-6 py-10 md:px-10">
        <section className="rounded-3xl border border-white/10 bg-[#121816] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.03)]">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
                Transition data snapshot
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
                Apple Health export data is flowing into Supabase.
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[#7C8B85] md:text-base">
                This is a minimal server-side snapshot of the latest import, built
                to confirm the parser and persistence path before the UI takes
                shape.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 font-mono text-sm text-[#C8F169]">
              <div>
                {snapshot.fromDate} to {snapshot.toDate}
              </div>
              <div className="mt-1 text-[#7C8B85]">Recent window: 30 days</div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <StatCard
            label="Daily metric rows"
            value={String(metricCount)}
            detail="Loaded from daily_metrics"
          />
          <StatCard
            label="Workout rows"
            value={String(workoutCount)}
            detail="Loaded from workouts"
          />
          <StatCard
            label="Latest import"
            value={latestImport ? formatDate(latestImport.imported_at) : "None yet"}
            detail={
              latestImport
                ? `${latestImport.metric_rows ?? 0} metric rows, ${latestImport.workout_rows ?? 0} workout rows`
                : "No imports recorded"
            }
          />
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <Panel title="Recent workouts">
            <div className="overflow-hidden rounded-2xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-[#7C8B85]">
                  <tr>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Start
                    </th>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Activity
                    </th>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Duration
                    </th>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Distance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.workouts.length === 0 ? (
                    <EmptyRow
                      colSpan={4}
                      message="No workouts found in the current window."
                    />
                  ) : (
                    snapshot.workouts.map((workout) => (
                      <tr
                        key={`${workout.start_date}-${workout.activity_type}`}
                        className="border-t border-white/10"
                      >
                        <td className="px-4 py-3 text-[#EAF2EE]">
                          {formatDate(workout.start_date)}
                        </td>
                        <td className="px-4 py-3 text-[#EAF2EE]">
                          {workout.activity_type}
                        </td>
                        <td className="px-4 py-3 text-[#EAF2EE]">
                          {workout.duration_min !== null
                            ? `${workout.duration_min.toFixed(1)} min`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-[#EAF2EE]">
                          {workout.distance_km !== null
                            ? `${workout.distance_km.toFixed(2)} km`
                            : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Recent daily metrics">
            <div className="overflow-hidden rounded-2xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-[#7C8B85]">
                  <tr>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Date
                    </th>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Metric
                    </th>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Value
                    </th>
                    <th className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em]">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.dailyMetrics.length === 0 ? (
                    <EmptyRow
                      colSpan={4}
                      message="No daily metrics found in the current window."
                    />
                  ) : (
                    snapshot.dailyMetrics.slice(0, 12).map((metric) => (
                      <tr
                        key={`${metric.date}-${metric.metric}`}
                        className="border-t border-white/10"
                      >
                        <td className="px-4 py-3 text-[#EAF2EE]">{metric.date}</td>
                        <td className="px-4 py-3 text-[#EAF2EE]">{metric.metric}</td>
                        <td className="px-4 py-3 text-[#EAF2EE]">
                          {formatMetricValue(metric.value, metric.unit ?? null)}
                        </td>
                        <td className="px-4 py-3 text-[#EAF2EE]">
                          {metric.source ?? "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </section>
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-[#121816] p-5">
      <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
        {label}
      </p>
      <p className="mt-4 font-mono text-3xl text-[#C8F169]">{value}</p>
      <p className="mt-2 text-sm text-[#7C8B85]">{detail}</p>
    </div>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-white/10 bg-[#121816] p-5">
      <h2 className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function EmptyRow({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr className="border-t border-white/10">
      <td className="px-4 py-8 text-center text-sm text-[#7C8B85]" colSpan={colSpan}>
        {message}
      </td>
    </tr>
  );
}
