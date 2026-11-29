"use client";

import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { CONNECTION_LOST_MESSAGE, isNetworkError, shrinkImage } from "@/lib/media/shrink-image";

/**
 * "Change photo" for admins (event attendees list, Admin → Members): uploads a new
 * profile photo for a member, e.g. a clearer one for the souvenir book. Saved by
 * POST /api/admin/users/[id]/photo, which checks it like a member's own upload and logs it.
 */
export default function ChangeMemberPhoto({ userId, name, onChanged }: { userId: string; name: string; onChanged: (avatarUrl: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) {
      setMessage({ ok: false, text: "HEIC photos cannot be read. Take a screenshot of it and upload that." });
      return;
    }
    setBusy(true);
    try {
      const photo = await shrinkImage(file, { minSide: 600 });
      if (photo.size > 5 * 1024 * 1024) throw new Error("The photo must be 5 MB or smaller.");
      const form = new FormData();
      form.append("photo", photo);
      let res: Response;
      try {
        res = await fetch(`/api/admin/users/${userId}/photo`, { method: "POST", body: form });
      } catch (err) {
        throw isNetworkError(err) ? new Error(CONNECTION_LOST_MESSAGE) : err;
      }
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.avatarUrl) throw new Error(body?.error || "Could not save the photo.");
      onChanged(body.avatarUrl);
      setMessage({ ok: true, text: "Photo changed." });
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <span className="inline-flex flex-col">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label={`New photo for ${name}`}
        onChange={(e) => void upload(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="inline-flex items-center gap-1 text-emerald-700 font-bold underline disabled:opacity-60 cursor-pointer"
      >
        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
        {busy ? "Saving photo…" : "Change photo"}
      </button>
      {message && (
        <span role={message.ok ? "status" : "alert"} className={`text-[11px] font-bold ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>
          {message.text}
        </span>
      )}
    </span>
  );
}
