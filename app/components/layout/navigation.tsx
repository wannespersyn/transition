"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import {
    ChevronIcon,
    OverviewIcon,
    SportIcon,
    BodyIcon,
    RecoveryIcon,
    FuelIcon,
    LinksIcon,
} from "../ui/icons";
import { ImportButton } from "../ui/import-button";

const navItems = [
  { href: "/", label: "Overview", icon: OverviewIcon },
  { href: "/sport", label: "Sport", icon: SportIcon },
  { href: "/body", label: "Body", icon: BodyIcon },
  { href: "/recovery", label: "Recovery", icon: RecoveryIcon },
  { href: "/fuel", label: "Fuel", icon: FuelIcon },
  { href: "/links", label: "Links", icon: LinksIcon },
] as const;

type NavigationProps = {
  mobileOpen: boolean;
  onClose: () => void;
};

export default function Navigation({
  mobileOpen,
  onClose,
}: Readonly<NavigationProps>) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={[
          "fixed inset-y-0 left-0 z-50 flex bg-[#12161a] text-[#c7d1cb] transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:border-r lg:border-white/10",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "w-20" : "w-[250px]",
        ].join(" ")}
      >
        <div className="flex w-full flex-col">
          <div className="flex items-center justify-between px-4 pt-5 pb-2 border-b border-white/10 mb-4">
            <Link href="/" className="flex min-w-0 items-center gap-3">
              <span className="h-7 w-1.5 rounded-full bg-[#ff7a1a]" />

              <span
                className={[
                  "truncate text-[1.35rem] font-semibold tracking-[-0.03em] text-white",
                  collapsed ? "hidden lg:block lg:w-0" : "",
                ].join(" ")}
              >
                Transition
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 lg:inline-flex"
              aria-label={
                collapsed ? "Expand navigation" : "Collapse navigation"
              }
            >
              <ChevronIcon className={collapsed ? "rotate-180" : ""} />
            </button>
          </div>

          <nav className="flex-1 px-3 pb-4">
            <ul className="space-y-1.5">
              {navItems.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                const Icon = item.icon;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "group flex items-center gap-3 rounded-2xl px-3 py-3 text-[0.95rem] font-semibold transition",
                        active
                          ? "bg-[#5a3325] text-[#ff8a3d]"
                          : "text-[#aeb7b2] hover:bg-white/5 hover:text-white",
                        collapsed ? "justify-center px-0" : "",
                      ].join(" ")}
                    >
                      <Icon />

                      {!collapsed && <span>{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="space-y-2 px-3 pb-4">
            <ImportButton collapsed={collapsed} />

            <button
              type="button"
              onClick={handleLogout}
              className={[
                "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-[0.95rem] font-semibold text-[#aeb7b2] transition hover:bg-white/5 hover:text-white",
                collapsed ? "justify-center px-0" : "",
              ].join(" ")}
            >
              {!collapsed && <span>Uitloggen</span>}
              {collapsed && <span aria-hidden>⏻</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
