"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Compass,
  Download,
  GraduationCap,
  Inbox,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Plug,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { ProactiveWatchdogBanner } from "./ProactiveWatchdogBanner";
import { useWorkspace } from "./WorkspaceProvider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale, setLocale, t, currentUser, workspaces, activeWorkspace, setActiveWorkspaceId, signOut } =
    useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/app", label: t("nav.dashboard"), icon: LayoutDashboard },
    { href: "/app/inbox", label: t("nav.inbox"), icon: Inbox },
    { href: "/app/finance", label: t("nav.finance"), icon: BarChart3 },
    { href: "/app/scenarios", label: t("nav.scenarios"), icon: Sliders },
    { href: "/app/integrations", label: t("nav.integrations"), icon: Plug },
    { href: "/app/advisor", label: t("nav.advisor"), icon: Bot },
    { href: "/app/capstone", label: t("nav.capstone"), icon: GraduationCap },
    { href: "/app/onboarding", label: t("nav.onboarding"), icon: Compass },
  ];

  const modeBadgeColor =
    activeWorkspace?.mode === "CAPSTONE"
      ? "bg-amber-100 text-amber-900 border-amber-200"
      : activeWorkspace?.mode === "STARTUP"
        ? "bg-indigo-100 text-indigo-900 border-indigo-200"
        : "bg-emerald-100 text-emerald-900 border-emerald-200";

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside
        className={`fixed inset-y-0 z-40 w-72 bg-[#0b1f33] text-slate-100 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full lg:rtl:translate-x-0"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center font-bold text-slate-950 shadow-sm">
              M
            </div>
            <div>
              <div className="font-bold text-white leading-tight">{t("brand.name")}</div>
              <div className="text-[11px] text-emerald-400">
                {locale === "ar" ? "المساعد المالي والاستراتيجي" : "Financial & Strategy Co-pilot"}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-Workspace Switcher */}
        <div className="p-4 border-b border-slate-800/80">
          <label className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1.5">
            {locale === "ar" ? "مساحة العمل النشطة" : "Active Workspace"}
          </label>
          <select
            value={activeWorkspace?.id ?? ""}
            onChange={(e) => setActiveWorkspaceId(e.target.value)}
            className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name} ({ws.baseCurrency})
              </option>
            ))}
          </select>
          {activeWorkspace && (
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className={`px-2 py-0.5 rounded-full border font-medium ${modeBadgeColor}`}>
                {t(`modes.${activeWorkspace.mode}`)}
              </span>
              <span className="text-slate-400 font-mono">{activeWorkspace.plan}</span>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom User, Export & Language Bar */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          {currentUser && (
            <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900/80 text-xs">
              <div className="truncate">
                <div className="font-bold text-white truncate">{currentUser.fullName}</div>
                <div className="text-[10px] text-slate-400 truncate">{currentUser.email}</div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                title={locale === "ar" ? "تسجيل الخروج" : "Sign Out"}
                className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
          <Link
            href="/app/capstone"
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 py-2 px-3 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t("nav.exports")} (PDF / DOCX / CSV)</span>
          </Link>
          <button
            type="button"
            onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-700 hover:border-emerald-500 text-xs font-medium text-slate-300 py-2 px-3 transition"
          >
            <Languages className="w-3.5 h-3.5 text-emerald-400" />
            <span>{locale === "ar" ? "Switch to English (LTR)" : "التبديل إلى العربية (RTL)"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              {activeWorkspace?.mode === "OPERATING_SME" ? (
                <Building2 className="w-4 h-4 text-emerald-600" />
              ) : activeWorkspace?.mode === "STARTUP" ? (
                <Sparkles className="w-4 h-4 text-indigo-600" />
              ) : (
                <Briefcase className="w-4 h-4 text-amber-600" />
              )}
              <span className="font-semibold text-slate-900 truncate max-w-[220px] sm:max-w-md">
                {activeWorkspace?.name ?? "Mizan AI Workspace"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              {locale === "ar" ? "EN" : "عربي"}
            </button>
            <Link
              href="/app/inbox"
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
            >
              {locale === "ar" ? "+ تسجيل سريع" : "+ Quick Capture"}
            </Link>
          </div>
        </header>

        <ProactiveWatchdogBanner />

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
