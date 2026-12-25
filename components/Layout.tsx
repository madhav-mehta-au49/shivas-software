"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { seedDataIfEmpty } from "@/lib/store";
import NotificationBell from "@/components/NotificationBell";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/treatments/", label: "Checkout" },
  { href: "/clients/", label: "Customers" },
  { href: "/services/", label: "Services" },
  { href: "/stock/", label: "Stock & Purchases" },
  { href: "/expenses/", label: "Expenses" },
  { href: "/reports/", label: "Reports" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentPath = pathname.replace(/\/$/, "") || "/";
  const [storage, setStorage] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    try {
      seedDataIfEmpty();
      setStorage("ready");
    } catch {
      setStorage("error");
    }
  }, []);

  return (
    <div className="layout desk-shell">
      <a className="desk-skip" href="#desk-content">Skip to content</a>
      <aside className="sidebar">
        <Link href="/" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.webp" alt="" className="brand-logo" />
          <div>
            <div className="brand-name">Shiva’s Salon</div>
            <div className="brand-sub">Front desk</div>
          </div>
        </Link>
        <nav aria-label="Front desk">
          {NAV.map((item) => {
            const active = currentPath === (item.href.replace(/\/$/, "") || "/");
            return (
              <Link key={item.href} href={item.href}
                className={`nav-link ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">Demo data · saved in this browser</div>
      </aside>
      <main className="main" id="desk-content">
        <header className="desk-toolbar">
          <span className="desk-demo">Demo workspace</span>
          <div className="desk-toolbar-actions">
            {storage === "ready" && <NotificationBell />}
            <Link className="btn" href="/treatments/#new-checkout">+ New Checkout</Link>
          </div>
        </header>
        {storage === "loading" && <p role="status">Loading demo workspace…</p>}
        {storage === "error" && (
          <section className="desk-panel" role="alert">
            <h1>Demo storage unavailable</h1>
            <p>Allow browser storage or open the demo in a fresh browser profile.</p>
          </section>
        )}
        {storage === "ready" && children}
      </main>
    </div>
  );
}
