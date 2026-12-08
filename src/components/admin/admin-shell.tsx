"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Menu,
  type LucideIcon,
  Share2,
  Users,
  X,
} from "lucide-react";
import { signOutAction } from "@/app/actions";
import { hasAdminPermissions, type AdminPermission, type AdminRole } from "@/lib/admin/permissions";
import { ADMIN_WELCOME_STORAGE_KEY } from "@/lib/admin/welcome";
import type { ReactNode } from "react";
import { PendingSubmitButton } from "@/components/loading-feedback";

const navigation: Array<{
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  required: AdminPermission[];
}> = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true, required: ["users.read", "tracks.read", "progress.read", "shares.read", "audit.read"] },
  { href: "/admin/users", label: "Users", icon: Users, required: ["users.read", "tracks.read", "progress.read"] },
  { href: "/admin/tracks", label: "Learning tracks", icon: ChartNoAxesCombined, required: ["tracks.read", "progress.read", "shares.read"] },
  { href: "/admin/activity", label: "Activity", icon: Activity, required: ["progress.read"] },
  { href: "/admin/shares", label: "Share links", icon: Share2, required: ["shares.read"] },
  { href: "/admin/audit", label: "Audit history", icon: ClipboardList, required: ["audit.read"] },
];

function AdminLinkPendingIndicator() {
  const { pending } = useLinkStatus();
  return pending ? <span className="admin-navigation-progress" aria-hidden="true" /> : null;
}

export function AdminShell({
  children,
  displayName,
  username,
  userId,
  role,
  permissions,
}: {
  children: ReactNode;
  displayName: string;
  username: string;
  userId: string;
  role: AdminRole;
  permissions: string[];
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className="admin-app">
      {menuOpen && <button className="admin-scrim" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <aside className={`admin-sidebar${menuOpen ? " admin-sidebar-open" : ""}`}>
        <div className="admin-brand-row">
          <Link className="admin-brand" href="/admin" onClick={() => setMenuOpen(false)}>
            <span className="admin-brand-mark">LQ</span>
            <span>Learning Quest<small>ADMIN WORKSPACE</small></span>
          </Link>
          <button className="admin-mobile-close" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X /></button>
        </div>
        <p className="admin-nav-label">Workspace</p>
        <nav className="admin-nav" aria-label="Admin navigation">
          {navigation.filter(({ required }) => hasAdminPermissions(role, permissions, required)).map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`admin-nav-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
                {active && <ChevronRight className="admin-nav-chevron" aria-hidden="true" />}
                <AdminLinkPendingIndicator />
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar-foot">
          <Link href="/" className="admin-site-link">
            <span>Learning Quest</span><ArrowUpRight aria-hidden="true" />
          </Link>
          <div className="admin-account">
            <span className="admin-avatar" aria-hidden="true">{initials || "A"}</span>
            <span className="admin-account-copy">
              <strong>{displayName}</strong>
              <small>{username ? `@${username}` : "Workspace administrator"}</small>
            </span>
            <span className={`admin-role-pill ${role}`}>{role === "admin" ? "Admin" : "Tester"}</span>
          </div>
          <form
            action={signOutAction}
            onSubmit={() => window.sessionStorage.removeItem(`${ADMIN_WELCOME_STORAGE_KEY}:${userId}`)}
          >
            <PendingSubmitButton className="admin-signout" pendingLabel="Signing out…">Sign out</PendingSubmitButton>
          </form>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-toggle" type="button" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu aria-hidden="true" />
          </button>
          <form className="admin-global-search" action="/admin/users">
            <label className="sr-only" htmlFor="admin-global-search">Search users</label>
            <input id="admin-global-search" name="q" placeholder="Search users by name, username, or email" />
          </form>
          <span className="admin-secure-label"><span />Secure workspace</span>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
