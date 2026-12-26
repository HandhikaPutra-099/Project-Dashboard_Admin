"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ActionSheet } from "./action-sheet";

const destinations = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/inventory", label: "Inventaris" },
  { href: "/admin/requests", label: "Pengajuan" },
  { href: "/admin/loans", label: "Peminjaman" },
];

const adminDestinations = [...destinations, { href: "/admin/audit", label: "Audit" }];

export function AdminSidebarNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi Admin" className="admin-nav">
      {adminDestinations.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileAdminNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <nav className="mobile-admin-nav" aria-label="Navigasi Admin">
      {destinations.map(({ href, label }) => (
        <Link
          key={href}
          className="mobile-nav-link"
          href={href}
          aria-current={pathname === href ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
      <ActionSheet
        trigger="Lainnya"
        title="Menu lainnya"
        className="mobile-nav-link mobile-more-trigger"
        triggerAriaCurrent={pathname === "/admin/audit" ? "page" : undefined}
      >
        <div className="mobile-more-links">
          <Link className="button button-secondary" href="/admin/audit">Audit</Link>
          {children}
        </div>
      </ActionSheet>
    </nav>
  );
}
