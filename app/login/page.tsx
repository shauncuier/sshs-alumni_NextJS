"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import Link from "next/link";
import NextImage from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn, signOut } from "next-auth/react";
import { canUseAdminPanel, homeForRole } from "@/lib/permissions";
import { MEMBERSHIP_REJECTED_MESSAGE, PENDING_BANNER_MESSAGE } from "@/lib/account-access";
import { ArrowRight, UserCheck, Lock, Mail, AlertCircle, Smartphone } from "lucide-react";
import PasswordInput from "@/components/shared/PasswordInput";
import { useTurnstile } from "@/components/shared/useTurnstile";
import { track } from "@/lib/track";
import { INVALID_LOGIN_MESSAGE } from "@/lib/login-messages";

/**
 * Two ways to sign in, mobile number first (most members joined with one). The server
 * accepts either in the same field; the tabs only pick the right keyboard and wording.
 */
type LoginBy = "phone" | "email";
const LOGIN_BY: { key: LoginBy; label: string; icon: typeof Mail }[] = [
  { key: "phone", label: "Mobile number", icon: Smartphone },
  { key: "email", label: "Email", icon: Mail },
];
// Per device only: opens on the tab this person used last time.
const LOGIN_BY_KEY = "login-by";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Only paths on this site: never redirect to another site after sign-in.
  const requested = searchParams.get("callbackUrl");
  const callbackUrl = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : null;

  const [loginBy, setLoginBy] = useState<LoginBy>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const idInput = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Record<LoginBy, HTMLButtonElement | null>>({ phone: null, email: null });

  // After hydration only: the server page always shows the mobile tab.
  useEffect(() => {
    try {
      if (localStorage.getItem(LOGIN_BY_KEY) === "email") setLoginBy("email"); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {
      // Storage blocked (private window): stay on the mobile tab.
    }
  }, []);

  const chooseLoginBy = (next: LoginBy, focusTab = false) => {
    setLoginBy(next);
    setErrorMessage((m) => (m === PENDING_BANNER_MESSAGE || m === MEMBERSHIP_REJECTED_MESSAGE ? m : ""));
    if (focusTab) tabRefs.current[next]?.focus();
    else requestAnimationFrame(() => idInput.current?.focus());
  };

  // Arrow keys move between the two tabs (WAI-ARIA tabs pattern).
  const onTabKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      chooseLoginBy(loginBy === "phone" ? "email" : "phone", true);
    }
  };
  const [loading, setLoading] = useState(false);
  const bot = useTurnstile("login");
  const blocked = searchParams.get("blocked");
  const [errorMessage, setErrorMessage] = useState(
    blocked === "pending" ? PENDING_BANNER_MESSAGE : blocked === "rejected" ? MEMBERSHIP_REJECTED_MESSAGE : ""
  );

  // Sent here by the proxy with a session that is no longer allowed: drop it.
  useEffect(() => {
    if (blocked) void signOut({ redirect: false });
  }, [blocked]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");

    try {
      const res = await signIn("credentials", {
        redirect: false,
        // One field on the server: it reads a mobile number or an email address.
        email: (loginBy === "phone" ? phone : email).trim(),
        password,
        turnstileToken: bot.token ?? "",
      });

      if (res?.error) {
        // authorize() throws user-facing messages (bad credentials, database down);
        // "CredentialsSignin" is NextAuth's generic code when there is no message. A wrong
        // number/email or password is reworded for the tab in use.
        setErrorMessage(
          res.error === "CredentialsSignin" || res.error === INVALID_LOGIN_MESSAGE
            ? loginBy === "phone"
              ? "Wrong mobile number or password. Check both and try again, or sign in with your email."
              : "Wrong email or password. Check both and try again, or sign in with your mobile number."
            : res.error
        );
        setLoading(false);
        bot.reset();
      } else {
        try {
          localStorage.setItem(LOGIN_BY_KEY, loginBy);
        } catch {
          // Not saved: the mobile tab opens next time.
        }
        // Back to the page that asked for sign-in; otherwise staff to their admin
        // section and members to their dashboard.
        track("login", { method: "password" });
        const role = (await getSession())?.user?.role;
        router.push(callbackUrl ?? (canUseAdminPanel(role) ? homeForRole(role) : "/dashboard"));
        router.refresh();
      }
    } catch {
      setErrorMessage("An unexpected authentication error occurred. Please try again.");
      setLoading(false);
      bot.reset();
    }
  };

  return (
    <div className="min-h-screen bg-[#041a13] flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:24px_24px]" />
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-emerald-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center px-4">
        {/* School Crest */}
        <Link href="/" className="inline-flex items-center justify-center group mb-4">
          <div className="w-16 h-16 rounded-full p-1 shadow-xl flex items-center justify-center ring-2 ring-amber-400/60 bg-white overflow-hidden group-hover:scale-105 transition-transform">
            <NextImage
              src="/logo.png"
              alt="প্রাক্তন সবুজিয়ান পরিষদ Official Crest"
              width={64}
              height={64}
              className="w-full h-full object-contain rounded-full"
              priority
            />
          </div>
        </Link>

        <h2 className="text-2xl sm:text-3xl font-black text-white">
          প্রাক্তন সবুজিয়ান পরিষদ
        </h2>
        <p className="text-xs text-emerald-300 mt-1">
          Sabuj Shikshayatan Govt. High School
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-3xl shadow-2xl border border-emerald-800/40">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start gap-2.5 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <p id="login-by-label" className="font-semibold text-slate-700 mb-1.5">
                Sign in with
              </p>
              <div
                role="tablist"
                aria-labelledby="login-by-label"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
              >
                {LOGIN_BY.map(({ key, label, icon: Icon }) => {
                  const active = loginBy === key;
                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        tabRefs.current[key] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`login-by-${key}`}
                      aria-selected={active}
                      aria-controls="login-id-panel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => chooseLoginBy(key)}
                      onKeyDown={onTabKey}
                      className={`flex items-center justify-center gap-1.5 min-h-11 py-2.5 rounded-lg font-bold text-sm sm:text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        active
                          ? "bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-200"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div id="login-id-panel" role="tabpanel" aria-labelledby={`login-by-${loginBy}`}>
              {loginBy === "phone" ? (
                <>
                  <label htmlFor="login-phone" className="block font-semibold text-slate-700 mb-1">
                    Mobile number
                  </label>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={idInput}
                      id="login-phone"
                      key="phone"
                      autoComplete="username"
                      type="tel"
                      inputMode="tel"
                      required
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      aria-describedby="login-phone-hint"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-800 text-base sm:text-xs tracking-wide"
                    />
                  </div>
                  <p id="login-phone-hint" className="mt-1 text-[11px] text-slate-500">
                    The number you joined with. 11 digits, starting with 01.
                  </p>
                </>
              ) : (
                <>
                  <label htmlFor="login-email" className="block font-semibold text-slate-700 mb-1">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={idInput}
                      id="login-email"
                      key="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      type="email"
                      inputMode="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      aria-describedby="login-email-hint"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-800 text-base sm:text-xs"
                    />
                  </div>
                  <p id="login-email-hint" className="mt-1 text-[11px] text-slate-500">
                    The email you joined with.
                  </p>
                </>
              )}
            </div>

            <div>
              <label htmlFor="login-password" className="block font-semibold text-slate-700 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                <PasswordInput
                  id="login-password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-800 text-base sm:text-xs"
                />
              </div>
            </div>

            <p className="text-xs text-slate-600 pt-1">
              Forgot your password?{" "}
              <Link href="/forgot-password" className="font-semibold text-emerald-700 hover:text-emerald-800 underline">
                Reset it with your mobile number
              </Link>
            </p>

            {bot.widget}

            <button
              type="submit"
              disabled={loading || !bot.ready}
              className="w-full py-3 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <span>{loading ? "Signing In..." : "Sign In to Portal"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 text-center text-xs text-slate-600 border-t border-slate-100">
            <p className="text-slate-500 mb-2">New graduate or haven&apos;t registered yet?</p>
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-xl bg-slate-50 hover:bg-emerald-50 text-emerald-800 hover:text-emerald-900 border border-slate-200 hover:border-emerald-300 font-bold text-xs transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Join প্রাক্তন সবুজিয়ান পরিষদ (Register)</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#041a13] flex items-center justify-center text-emerald-400 text-xs font-semibold">
          Loading authentication portal...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
