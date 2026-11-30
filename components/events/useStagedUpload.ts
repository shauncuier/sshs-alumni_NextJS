"use client";

import { useEffect, useState } from "react";
import { uploadInPieces, UploadRefused } from "@/lib/media/piece-upload";
import type { UploadKind } from "@/lib/media/staged-uploads";

export type StagedUpload =
  | { status: "idle" }
  | { status: "waiting" } // chosen; uploads once the phone or email is verified
  | { status: "preparing" }
  | { status: "uploading" | "reconnecting"; sent: number; total: number }
  | { status: "done"; id: string; total: number }
  | { status: "error"; message: string };

/**
 * Sends `file` ahead of the form, in pieces, as soon as it is chosen and an upload
 * pass is there (lib/media/staged-uploads.ts). Starts over when the file or the pass
 * changes; `retry` starts over after a refusal.
 */
export function useStagedUpload(
  file: File | null,
  kind: UploadKind,
  pass: string | null,
  prepare: (file: File) => Promise<File> = async (f) => f
): StagedUpload & { retry: () => void } {
  const [state, setState] = useState<StagedUpload>({ status: "idle" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!file) {
      setState({ status: "idle" }); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    if (!pass) {
      setState({ status: "waiting" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "preparing" });
    (async () => {
      try {
        const ready = await prepare(file);
        if (controller.signal.aborted) return;
        const id = await uploadInPieces(ready, {
          kind,
          pass,
          signal: controller.signal,
          onProgress: (p) => {
            if (!controller.signal.aborted) setState({ status: p.stage, sent: p.sent, total: p.total });
          },
        });
        if (!controller.signal.aborted) setState({ status: "done", id, total: ready.size });
      } catch (err) {
        if (controller.signal.aborted) return;
        const message = err instanceof UploadRefused || err instanceof Error ? err.message : "The file could not be uploaded.";
        setState({ status: "error", message });
      }
    })();
    return () => controller.abort();
    // `prepare` is a fixed function per kind; a new one each render must not restart the upload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, kind, pass, round]);

  return { ...state, retry: () => setRound((r) => r + 1) };
}

/** A short line for the member about where a file's upload stands, or null when there is nothing to say. */
export function uploadStatusText(u: StagedUpload): string | null {
  switch (u.status) {
    case "waiting":
      return "Uploads as soon as your phone number or email is verified.";
    case "preparing":
      return "Getting the file ready…";
    case "uploading":
      return `Uploading… ${percent(u.sent, u.total)}%`;
    case "reconnecting":
      return `Waiting for the internet… ${percent(u.sent, u.total)}% sent. It carries on by itself.`;
    case "done":
      return "✓ Uploaded";
    default:
      return null;
  }
}

export function percent(sent: number, total: number): number {
  return total > 0 ? Math.min(100, Math.floor((sent / total) * 100)) : 0;
}
