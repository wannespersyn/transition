export function StatCard({
  label,
  value,
  detail,
}: Readonly<{
  label: string;
  value: string;
  detail: string;
}>) {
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