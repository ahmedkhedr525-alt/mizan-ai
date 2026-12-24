"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Languages, Lock, Mail, Phone, Sparkles, User } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function SignupPage() {
  const router = useRouter();
  const { locale, setLocale, refreshWorkspaces } = useWorkspace();
  const isAr = locale === "ar";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+20");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.push("/app/onboarding");
      return;
    }

    setLoading(true);
    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/app/onboarding`,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim().length > 5 ? phone.trim() : undefined,
            preferred_lang: locale,
          },
        },
      });

      if (signUpErr) {
        setError(signUpErr.message);
        return;
      }

      if (data.session) {
        await refreshWorkspaces();
        router.push("/app/onboarding");
        router.refresh();
      } else {
        setConfirmationSent(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.push("/app/onboarding");
      return;
    }

    setLoading(true);
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/app/onboarding`,
      },
    });
    if (oauthErr) {
      setError(oauthErr.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1f33] via-[#0f2942] to-[#0b1f33] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 space-y-5">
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

        {confirmationSent ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h1 className="text-xl font-extrabold text-[#0b1f33]">
              {isAr ? "تم إنشاء حسابك! افحص بريدك الإلكتروني" : "Check your email to confirm"}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isAr
                ? `أرسلنا رابط التفعيل إلى ${email}. بمجرد الضغط عليه ستنتقل مباشرة لإعداد مساحة عملك الأولى.`
                : `We sent a confirmation link to ${email}. Click it to launch your onboarding wizard.`}
            </p>
            <Link
              href="/login"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#0b1f33] text-white text-xs font-bold"
            >
              {isAr ? "العودة لتسجيل الدخول" : "Back to Sign In"}
            </Link>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl font-extrabold text-[#0b1f33]">
                {isAr ? "إنشاء حساب مجاني جديد" : "Create your free Mizan AI account"}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {isAr
                  ? "ابدأ بمساحة عمل خاصة لبيزنسك أو شركتك الناشئة أو مشروع الكابستون."
                  : "Start with an isolated private workspace for your SME, Startup, or Capstone."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-sm font-bold text-slate-800 transition"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? "التسجيل السريع بحساب جوجل" : "Sign up with Google"}</span>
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

            <form onSubmit={handleSignup} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isAr ? "الاسم الكامل" : "Full Name"}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isAr ? "مثال: أحمد خضر" : "e.g. Ahmed Khedr"}
                    className="w-full rounded-xl border border-slate-300 ps-10 pe-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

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
                  {isAr ? "رقم الواتساب (اختياري لربط الفواتير)" : "WhatsApp Number (Optional)"}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+201001234567"
                    className="w-full rounded-xl border border-slate-300 ps-10 pe-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isAr ? "كلمة المرور (6 أحرف على الأقل)" : "Password (min 6 characters)"}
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
                <span>
                  {loading
                    ? isAr
                      ? "جاري إنشاء الحساب..."
                      : "Creating account..."
                    : isAr
                      ? "إنشاء حساب والبدء الآن"
                      : "Create Free Account"}
                </span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </form>

            <div className="text-center text-xs text-slate-600 pt-1">
              {isAr ? "لديك حساب بالفعل؟ " : "Already have an account? "}
              <Link href="/login" className="font-bold text-emerald-700 hover:underline">
                {isAr ? "تسجيل الدخول" : "Sign In"}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
