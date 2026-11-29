"use client";

import { useState } from "react";
import { Loader2, Shirt } from "lucide-react";
import { CONNECTION_LOST_MESSAGE, isNetworkError } from "@/lib/media/shrink-image";
import { TSHIRT_SIZES } from "@/lib/events/tshirt-sizes";

/**
 * A T-shirt size dropdown that saves as soon as it changes. Used in the event attendees list
 * (admins: PUT /api/admin/events/[id]/registrations/[regId]/tshirt) and in My Events (the member
 * themself: PUT /api/me/registrations/[id]/tshirt). Both routes check and log the change.
 */
export default function ChangeTshirtSize({
  saveUrl,
  name,
  size,
  onChanged,
}: {
  /** The PUT route that saves { size }. */
  saveUrl: string;
  name: string;
  size: string | null;
  onChanged: (size: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async (next: string) => {
    if (!next || next === size) return;
    setBusy(true);
    setMessage(null);
    try {
      let res: Response;
      try {
        res = await fetch(saveUrl, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ size: next }),
        });
      } catch (err) {
        throw isNetworkError(err) ? new Error(CONNECTION_LOST_MESSAGE) : err;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.tshirtSize) throw new Error(body?.error || "Could not save the size.");
      onChanged(body.tshirtSize);
      setMessage({ ok: true, text: "Size saved." });
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  // An old registration may hold a size that is no longer offered; keep it visible.
  const options = size && !(TSHIRT_SIZES as readonly string[]).includes(size) ? [size, ...TSHIRT_SIZES] : [...TSHIRT_SIZES];

  return (
    <span className="mt-1 inline-flex flex-col">
      <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Shirt className="w-3 h-3" />}
        T-shirt
        <select
          aria-label={`T-shirt size for ${name}`}
          value={size ?? ""}
          disabled={busy}
          onChange={(e) => void save(e.target.value)}
          className="ml-1 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-bold text-slate-900 disabled:opacity-60 cursor-pointer"
        >
          {!size && <option value="">Not given</option>}
          {options.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>
      {message && (
        <span role={message.ok ? "status" : "alert"} className={`text-[11px] font-bold ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>
          {message.text}
        </span>
      )}
    </span>
  );
}
