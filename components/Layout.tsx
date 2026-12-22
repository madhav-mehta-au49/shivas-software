"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { seedDataIfEmpty } from "@/lib/store";
import NotificationBell from "@/components/NotificationBell";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/clients", label: "Customers" },
  { href: "/treatments", label: "Treatments" },
  { href: "/services", label: "Services" },
  { href: "/stock", label: "Stock" },
  { href: "/expenses", label: "Expenses" },
  { href: "/reports", label: "Reports" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    seedDataIfEmpty();
  }, []);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.webp" alt="Shiva's Saloon" className="brand-logo" />
          <div className="brand-text">
            <div className="brand-name">Shiva&apos;s Saloon</div>
            <div className="brand-sub">Management</div>
          </div>
        </div>
        <nav>
          {NAV.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${active ? "active" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">Saved on this device</div>
      </aside>
      <main className="main">
        <div className="topbar">
          <NotificationBell />
        </div>
        {children}
      </main>
    </div>
  );
}