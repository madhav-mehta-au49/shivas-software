"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Boxes, ChartNoAxesCombined, ChevronRight, ClipboardList, LayoutDashboard,
  PanelLeftClose, PanelLeftOpen, Plus, ReceiptText, Scissors, UsersRound,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { seedDataIfEmpty } from "@/lib/store";
import NotificationBell from "@/components/NotificationBell";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/treatments/", label: "Checkout", icon: ReceiptText },
  { href: "/clients/", label: "Customers", icon: UsersRound },
  { href: "/services/", label: "Services", icon: Scissors },
  { href: "/stock/", label: "Stock & Purchases", icon: Boxes },
  { href: "/expenses/", label: "Expenses", icon: ClipboardList },
  { href: "/reports/", label: "Reports", icon: ChartNoAxesCombined },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentPath = pathname.replace(/\/$/, "") || "/";
  const activeLabel = NAV.find(({href}) => (href.replace(/\/$/, "") || "/") === currentPath)?.label;
  const [collapsed, setCollapsed] = useState(false);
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
    <div className={`desk-shell${collapsed ? " desk-collapsed" : ""}`}>
      <a className="desk-skip" href="#desk-content">Skip to content</a>
      <aside className="desk-sidebar">
        <Link href="/" className="desk-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.webp" alt="" className="desk-brand-logo" />
          <div className="desk-brand-copy">
            <div className="desk-brand-name">Shiva’s Salon</div>
            <div className="desk-brand-sub">Front desk</div>
          </div>
        </Link>
        <nav aria-label="Front desk" className="desk-nav" id="desk-navigation">
          {NAV.map((item) => {
            const active = currentPath === (item.href.replace(/\/$/, "") || "/");
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}
                className="desk-nav-link" title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}>
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="desk-sidebar-foot"><span aria-hidden="true" /> Demo workspace</div>
      </aside>
      <main className="desk-main" id="desk-content">
        <header className="desk-toolbar">
          <div className="desk-breadcrumb">
            <button className="desk-icon-button desk-nav-toggle" type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-controls="desk-navigation" aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <span>Front desk</span><ChevronRight size={13} aria-hidden="true" /><strong>{activeLabel}</strong>
          </div>
          <div className="desk-toolbar-actions">
            {storage === "ready" && <NotificationBell />}
            <Link className="desk-primary" href="/treatments/#new-checkout"><Plus size={17} aria-hidden="true" />New Checkout</Link>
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
