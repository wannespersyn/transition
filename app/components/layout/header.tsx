"use client";

import { MenuIcon } from "../ui/icons/MenuIcon";

type HeaderProps = {
  onMenuClick: () => void;
};

export default function Header({ onMenuClick }: Readonly<HeaderProps>) {
  return (
    <header className="sticky top-0 z-50 flex h-16 items-center border-b border-white/10 bg-[#12161a] px-4 lg:hidden">
      <button
        type="button"
        onClick={onMenuClick}
        className="mr-4 flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/5"
      >
        <MenuIcon size={22} className="text-white" />
      </button>
    
      <div className="flex items-center gap-3">
        <span className="h-7 w-1.5 rounded-full bg-[#ff7a1a]" />
        <span className="text-2xl font-semibold text-white">
          Transition
        </span>
      </div>
    </header>
  );
}