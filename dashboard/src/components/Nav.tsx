"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/chat", label: "Chat" },
  { href: "/docs", label: "Knowledge Base" },
  { href: "/compare", label: "Compare" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      {LINKS.map(({ href, label }) => {
        const active =
          href === "/" ? pathname === "/" || pathname.startsWith("/runs") : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
              active
                ? "bg-[var(--accent-dim)] text-[var(--accent)]"
                : "text-[var(--muted)] hover:bg-[var(--panel-2)] hover:text-[var(--text)]"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
