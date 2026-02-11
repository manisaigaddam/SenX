"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const links = [
  { href: "/", label: "Home" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/seller", label: "Sell" },
  { href: "/buyer", label: "Buy" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 bg-base-950/90 backdrop-blur-md border-b border-base-700/40">
      <div className="max-w-6xl mx-auto px-5">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="relative">
              <div className="w-7 h-7 rounded-md bg-neon-orange/90 flex items-center justify-center group-hover:bg-neon-orange transition-colors">
                <span className="text-white font-mono font-bold text-xs">SX</span>
              </div>
            </div>
            <span className="font-mono font-semibold text-white text-sm tracking-tight">
              senx<span className="text-neon-orange">.</span>xyz
            </span>
          </Link>

          {/* Desktop */}
          <div className="hidden md:flex items-center gap-0.5">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-1.5 rounded-md text-xs font-medium font-mono transition-colors ${
                  pathname === l.href
                    ? "text-neon-orange bg-neon-orange/8"
                    : "text-base-500 hover:text-white"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Status */}
          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <div className="w-1.5 h-1.5 rounded-full bg-neon-lime" />
                <div className="absolute inset-0 w-1.5 h-1.5 rounded-full bg-neon-lime ping-slow" />
              </div>
              <span className="text-[10px] font-mono text-base-500">monad testnet</span>
            </div>
          </div>

          {/* Mobile */}
          <button onClick={() => setOpen(!open)} className="md:hidden text-base-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {open
                ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden bg-base-900 border-t border-base-700/40 px-5 py-3 space-y-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`block px-3 py-2 rounded-md text-xs font-mono ${
                pathname === l.href ? "text-neon-orange" : "text-base-500"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
