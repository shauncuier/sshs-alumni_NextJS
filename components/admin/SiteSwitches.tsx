"use client";

import { useEffect, useState } from "react";
import { ScanText, ShieldCheck, ShieldOff } from "lucide-react";

type Key = "turnstile" | "receipt-ocr";
type Switch = { key: Key; on: boolean; updatedAt: string | null; updatedBy: string | null };

const TEXT: Record<Key, { label: string; on: string; off: string; confirmOff: string }> = {
  turnstile: {
    label: "Robot check on public forms (Cloudflare)",
    on: "Sign in, joining, SMS and email codes, password reset, contact and magazine forms check that a person, not a bot, is sending them.",
    off: "Off: the public forms are not checked for bots. Rate limits still apply.",
    confirmOff:
      "Switch off the robot check?\n\nSign in, joining, code requests, password reset, contact and magazine forms will no longer check for bots. Only the rate limits remain.",
  },
  "receipt-ocr": {
    label: "Receipt reader (transaction ID from the payment screenshot)",
    on: "When a member adds a payment screenshot, the site reads the transaction ID from it and fills it in. Admins can also read it on the verifications page.",
    off: "Off: payment screenshots are not read. Members type the transaction ID themselves.",
    confirmOff: "Switch off the receipt reader?\n\nMembers type the transaction ID themselves; the screenshot is still saved for the committee.",
  },
};

/** Admin → Settings → Security: the robot check and the receipt reader. See lib/site-switches.ts. */
export default function SiteSwitches() {
  const [switches, setSwitches] = useState<Switch[] | null>(null);
  const [busy, setBusy] = useState<Key | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings/site-switches", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Could not load the settings.");
        setSwitches(body.switches);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const change = async (key: Key, on: boolean) => {
    if (!on && !window.confirm(TEXT[key].confirmOff)) return;
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/admin/settings/site-switches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, on }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Could not change the setting.");
      setSwitches((list) => (list ?? []).map((s) => (s.key === key ? body : s)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      {(["turnstile", "receipt-ocr"] as const).map((key) => {
        const s = switches?.find((x) => x.key === key);
        const on = s?.on ?? false;
        const Icon = key === "receipt-ocr" ? ScanText : on ? ShieldCheck : ShieldOff;
        return (
          <div key={key} className={`p-4 rounded-2xl border flex items-start gap-3 ${on ? "bg-white border-slate-200" : "bg-amber-50 border-amber-300"}`}>
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${on ? "text-emerald-700" : "text-amber-700"}`} />
            <div className="text-xs flex-1">
              <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded text-emerald-700 cursor-pointer"
                  checked={on}
                  disabled={!s || busy !== null}
                  onChange={(e) => void change(key, e.target.checked)}
                />
                {TEXT[key].label}
              </label>
              <p className="text-slate-600 mt-1">
                {!s ? "…" : on ? TEXT[key].on : `${TEXT[key].off}${s.updatedBy ? ` (switched off by ${s.updatedBy})` : ""}`}
              </p>
            </div>
          </div>
        );
      })}
      {error && (
        <p role="alert" className="text-xs font-bold text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
