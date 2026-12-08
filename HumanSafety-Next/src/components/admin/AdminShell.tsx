"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bell,
  Bot,
  Building2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Plug,
  ReceiptText,
  RotateCcw,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  TimerReset,
  TriangleAlert,
  UserCircle2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { permissionsFor } from "@/server/authorization/permissions";
import type { Permission } from "@/server/authorization/permissions";
import { AdminNotificationCenter } from "./AdminNotificationCenter";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
};

type NavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    items: [
      {
        href: "/admin",
        label: "Dashboard",
        icon: LayoutDashboard,
        permission: "dashboard.read",
      },
      {
        href: "/admin/users",
        label: "Users",
        icon: Users,
        permission: "users.read",
      },
    ],
  },
  {
    id: "organizations",
    label: "Organizations",
    icon: Building2,
    items: [
      {
        href: "/admin/organizations",
        label: "Applications",
        icon: Building2,
        permission: "organizations.read",
      },
      {
        href: "/admin/organization-requests",
        label: "Requests",
        icon: FileText,
        permission: "organization-requests.read",
      },
    ],
  },
  {
    id: "safety",
    label: "Safety",
    icon: ShieldCheck,
    items: [
      {
        href: "/admin/emergencies",
        label: "Emergencies",
        icon: ShieldCheck,
        permission: "emergencies.read",
      },
      {
        href: "/admin/check-ins",
        label: "Check-ins",
        icon: TimerReset,
        permission: "emergencies.read",
      },
      {
        href: "/admin/community-support",
        label: "Community support",
        icon: ShieldCheck,
        permission: "incidents.read",
      },
      {
        href: "/admin/families",
        label: "Family groups",
        icon: Users,
        permission: "families.read",
      },
      {
        href: "/admin/incidents",
        label: "Incidents",
        icon: TriangleAlert,
        permission: "incidents.read",
      },
    ],
  },
  {
    id: "communication",
    label: "Inbox & AI",
    icon: Bell,
    items: [
      {
        href: "/admin/notifications",
        label: "Notifications",
        icon: Bell,
        permission: "notifications.read",
      },
      {
        href: "/admin/support",
        label: "Support",
        icon: LifeBuoy,
        permission: "support.read",
      },
      {
        href: "/admin/ai-activity",
        label: "AI activity",
        icon: Bot,
        permission: "ai.metrics.read",
      },
    ],
  },
  {
    id: "billing",
    label: "Billing",
    icon: CreditCard,
    items: [
      {
        href: "/admin/plans",
        label: "VIP plans",
        icon: CreditCard,
        permission: "billing.read",
      },
      {
        href: "/admin/payments",
        label: "Payments",
        icon: ReceiptText,
        permission: "billing.read",
      },
      {
        href: "/admin/refunds",
        label: "Refunds",
        icon: RotateCcw,
        permission: "billing.read",
      },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: Settings,
    items: [
      {
        href: "/admin/staff",
        label: "Staff & roles",
        icon: UserCog,
        permission: "staff.read",
      },
      {
        href: "/admin/audit-logs",
        label: "Audit logs",
        icon: Activity,
        permission: "audit.read",
      },
      {
        href: "/admin/security",
        label: "Security",
        icon: Shield,
        permission: "security.read",
      },
      {
        href: "/admin/integrations",
        label: "Integrations",
        icon: Plug,
        permission: "settings.read",
      },
      {
        href: "/admin/settings",
        label: "Settings",
        icon: Settings,
        permission: "settings.read",
      },
    ],
  },
  {
    id: "account",
    label: "Account",
    icon: UserCircle2,
    items: [
      {
        href: "/admin/profile",
        label: "Profile & MFA",
        icon: UserCircle2,
      },
    ],
  },
];

function isActivePath(pathname: string, href: string) {
  return (
    pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`))
  );
}

export function AdminShell({
  children,
  role,
  permissions,
  initialTheme = "light",
}: {
  children: React.ReactNode;
  role: string;
  permissions: string[];
  initialTheme?: "light" | "dark";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(() => {
    const activeGroup = navGroups.find((group) =>
      group.items.some((item) => isActivePath(pathname, item.href))
    );
    return activeGroup?.id ?? "overview";
  });

  const granted = useMemo(
    () => permissionsFor(role, permissions),
    [role, permissions]
  );

  const visibleGroups = useMemo(
    () =>
      navGroups
        .map((group) => ({
          ...group,
          items: group.items.filter(
            (item) => !item.permission || granted.has(item.permission)
          ),
        }))
        .filter((group) => group.items.length > 0),
    [granted]
  );

  const menuOpen = menuPath === pathname;
  const setMenuOpen = (open: boolean) => setMenuPath(open ? pathname : null);

  const allItems = navGroups.flatMap((group) => group.items);
  const currentPage = [...allItems]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => isActivePath(pathname, item.href));
  const pageAllowed =
    !currentPage || !currentPage.permission || granted.has(currentPage.permission);
  const pageTitle = currentPage?.label ?? "Admin Console";

  useEffect(() => {
    const matchedGroup = visibleGroups.find((group) =>
      group.items.some((item) => isActivePath(pathname, item.href))
    );
    if (matchedGroup) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- keeps the sidebar group of the current page open after navigation
      setOpenGroupId(matchedGroup.id);
    }
  }, [pathname, visibleGroups]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  function toggleGroup(groupId: string) {
    setOpenGroupId((prev) => (prev === groupId ? null : groupId));
  }

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `hs-admin-theme=${nextTheme}; Path=/admin; Max-Age=31536000; SameSite=Lax${secure}`;
  }

  function requestLogout() {
    setLogoutError(null);
    setLogoutOpen(true);
  }

  async function logout() {
    if (logoutPending) return;
    setLogoutPending(true);
    setLogoutError(null);
    try {
      const response = await fetch("/api/v1/auth/admin/logout", {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error("Could not sign out. Please try again.");
      }
      setMenuOpen(false);
      setLogoutOpen(false);
      router.replace("/admin-login");
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Could not sign out. Please try again."
      );
    } finally {
      setLogoutPending(false);
    }
  }

  const sidebar = (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <Link
          href="/admin"
          className="flex items-center gap-2.5"
          aria-label="HumanSafety Admin home"
        >
          <Image
            src={theme === "dark" ? "/dark-logo.webp" : "/light-logo.webp"}
            alt=""
            width={40}
            height={40}
            sizes="40px"
            className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-slate-200/70 dark:ring-slate-700"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-950 dark:text-white">
              HumanSafety
            </span>
            <span className="block text-[10px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
              ADMIN CONSOLE
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <nav
        aria-label="Admin navigation"
        className="custom-scrollbar flex-1 overflow-y-auto px-2.5 py-3"
      >
        <div className="space-y-1">
          {visibleGroups.map((group) => {
            const GroupIcon = group.icon;
            const hasActiveChild = group.items.some((item) =>
              isActivePath(pathname, item.href)
            );
            const isExpanded = openGroupId === group.id;

            return (
              <div
                key={group.id}
                className="rounded-lg border border-transparent"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isExpanded}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    hasActiveChild
                      ? "bg-teal-50/80 text-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                      : "text-slate-700 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <GroupIcon
                      size={15}
                      strokeWidth={1.9}
                      className={
                        hasActiveChild
                          ? "text-teal-700 dark:text-teal-400"
                          : "text-slate-400 dark:text-slate-500"
                      }
                    />
                    <span className="truncate">{group.label}</span>
                  </span>
                  <ChevronDown
                    size={14}
                    className={`shrink-0 text-slate-400 transition-transform duration-150 dark:text-slate-500 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isExpanded && (
                  <div className="mt-1 space-y-0.5 pl-4 pr-1 pb-1">
                    {group.items.map(({ href, label, icon: Icon }) => {
                      const active = isActivePath(pathname, href);
                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setMenuOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`group flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
                            active
                              ? "bg-teal-700 text-white dark:bg-teal-600 dark:text-white"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
                          }`}
                        >
                          <Icon
                            size={15}
                            strokeWidth={1.85}
                            className={
                              active
                                ? "text-white"
                                : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"
                            }
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {label}
                          </span>
                          {active && (
                            <ChevronRight size={13} className="shrink-0" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      <div className="shrink-0 border-t border-slate-200 p-2.5 dark:border-slate-800">
        <div className="mb-1.5 flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-slate-900/80">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
            <Shield size={13} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
              {role}
            </span>
            <span className="block text-[10px] text-slate-500 dark:text-slate-400">
              Active session
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={requestLogout}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300"
        >
          <LogOut size={15} />
          <span>Sign out</span>
        </button>
      </div>
    </>
  );

  return (
    <div
      className={`min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:grid lg:grid-cols-[236px_minmax(0,1fr)] ${
        theme === "dark" ? "admin-theme-dark dark" : ""
      }`}
    >
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-hidden border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70 lg:flex">
        {sidebar}
      </aside>

      <div
        className={`fixed inset-0 z-50 lg:hidden ${
          menuOpen ? "visible" : "invisible pointer-events-none"
        }`}
      >
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
          className={`absolute inset-0 bg-slate-950/45 transition-opacity ${
            menuOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[264px] max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl transition-transform dark:border-slate-800 dark:bg-slate-900 ${
            menuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebar}
        </aside>
      </div>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={17} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-950 dark:text-white sm:text-[15px]">
                {pageTitle}
              </h1>
              <p className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:block">
                Operations &amp; administration
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <AdminNotificationCenter />
            <Link
              href="/admin/profile"
              title="My profile"
              aria-label="My profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 dark:border-slate-800 dark:text-slate-300 dark:hover:border-teal-800 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
            >
              <UserCircle2 size={17} />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              onClick={requestLogout}
              className="hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300 sm:inline-flex"
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          {pageAllowed ? (
            children
          ) : (
            <section className="mx-auto mt-10 max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900/70">
              <Shield className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400" />
              <h2 className="mt-3 text-base font-bold text-slate-950 dark:text-white">
                Access not assigned
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                Your {role} role does not have permission to open this section.
                Contact an Administrator if access is required.
              </p>
            </section>
          )}
        </main>
      </div>
      {logoutOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!logoutPending) setLogoutOpen(false);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-logout-title"
            aria-describedby="admin-logout-description"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                <LogOut size={18} />
              </span>
              <div>
                <h2
                  id="admin-logout-title"
                  className="text-sm font-bold text-slate-950 dark:text-white"
                >
                  Sign out of Admin Console?
                </h2>
                <p
                  id="admin-logout-description"
                  className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400"
                >
                  You will need to sign in again to continue.
                </p>
              </div>
            </div>
            {logoutError && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300"
              >
                {logoutError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutOpen(false)}
                disabled={logoutPending}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                disabled={logoutPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut size={14} />
                {logoutPending ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}