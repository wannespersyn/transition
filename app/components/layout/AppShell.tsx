"use client";

import { useState } from "react";
import Header from "./header";
import Navigation from "./navigation";

export default function AppShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#12161a] lg:flex">
      <Header
        onMenuClick={() => setMobileOpen(true)}
      />

      <Navigation
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <main className="lg:min-w-0 lg:flex-1">
        {children}
      </main>
    </div>
  );
}