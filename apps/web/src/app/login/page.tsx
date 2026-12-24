"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Languages, Lock, Mail, Sparkles } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function LoginPage() {
  const router = useRouter();
  const { locale, setLocale, refreshWorkspaces } = useWorkspace();
  const isAr = locale === "ar";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      // Demo preview mode without Supabase env vars
      router.push("/app");
      return;
    }

    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr) {
        setError(authErr.message);
        return;
      }
      await refreshWorkspaces();
      router.push("/app");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.push("/app");
      return;
    }

    setLoading(true);
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/app`,
      },
    });
    if (oauthErr) {
      setError(oauthErr.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1f33] via-[#0f2942] to-[#0b1f33] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0b1f33] text-emerald-400 flex items-center justify-center font-extrabold text-lg">
              M
            </div>
            <span className="font-extrabold text-lg text-[#0b1f33]">
              {isAr ? "ميزان AI" : "Mizan AI"}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setLocale(isAr ? "en" : "ar")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Languages className="w-3.5 h-3.5 text-emerald-600" />
            {isAr ? "EN" : "عربي"}
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1f33]">
            {isAr ? "تسجيل الدخول لحسابك" : "Sign in to Mizan AI"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAr
              ? "مساحات عملك وبياناتك المالية معزولة ومحمية بالكامل."
              : "Access your isolated workspaces, live financials, and AI CFO."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-sm font-bold text-slate-800 transition"
        >
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>{isAr ? "المتابعة باستخدام حساب جوجل" : "Continue with Google"}</span>
        </button>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase">
            {isAr ? "أو بالبريد الإلكتروني" : "or with email"}
          </span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isAr ? "البريد الإلكتروني" : "Email Address"}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full rounded-xl border border-slate-300 ps-10 pe-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {isAr ? "كلمة المرور" : "Password"}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 ps-10 pe-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm transition"
          >
            <span>{loading ? (isAr ? "جاري الدخول..." : "Signing in...") : (isAr ? "دخول" : "Sign In")}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </form>

        <div className="text-center text-xs text-slate-600 pt-2">
          {isAr ? "مستخدم جديد؟ " : "New to Mizan AI? "}
          <Link href="/signup" className="font-bold text-emerald-700 hover:underline">
            {isAr ? "أنشئ حساباً مجانياً الآن" : "Create a free account"}
          </Link>
        </div>
      </div>
    </div>
  );
}
