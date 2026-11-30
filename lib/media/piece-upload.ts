/**
 * Browser side of files sent ahead in pieces (server: lib/media/staged-uploads.ts) and
 * of sending a form so a dropped connection never loses it (lib/submit-once.ts).
 *
 * A drop, a proxy error page or a busy server is waited out and tried again, longer
 * each time, without the member doing anything; after a drop the upload goes on from
 * what the server already has. Only a real refusal (a file too large, an expired
 * session) stops it, with the server's message.
 */
import { CONNECTION_LOST_MESSAGE, isNetworkError } from "./shrink-image";
import type { UploadKind } from "./staged-uploads";

export type UploadStage = "uploading" | "reconnecting";
export type UploadProgress = { stage: UploadStage; sent: number; total: number };

/** A refusal from our own server: trying again would not help. */
export class UploadRefused extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    readonly status: number
  ) {
    super(message);
    this.name = "UploadRefused";
  }
}

/** Waits between tries: 1, 2, 4, 8 s, then 15 s each. */
export function retryDelay(attempt: number): number {
  return Math.min(15_000, 1000 * 2 ** Math.max(0, attempt));
}

type Answer = { status: number; body: Record<string, unknown> };
type Fetcher = typeof fetch;

function abortError(): Error {
  return new DOMException("The upload was stopped.", "AbortError");
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
      if (typeof window !== "undefined") window.removeEventListener("online", done);
      resolve();
    };
    const stop = () => {
      clearTimeout(timer);
      if (typeof window !== "undefined") window.removeEventListener("online", done);
      reject(abortError());
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", stop, { once: true });
    // Back online: go on at once instead of waiting out the delay.
    if (typeof window !== "undefined" && typeof navigator !== "undefined" && navigator.onLine === false) {
      window.addEventListener("online", done, { once: true });
    }
  });
}

/**
 * One request. Resolves with our server's JSON answer; throws "retry" for a drop,
 * a proxy page (not JSON), a 5xx or a 429; throws UploadRefused for our own refusal.
 */
async function once(fetcher: Fetcher, url: string, init: RequestInit, retryBusy = true): Promise<Answer> {
  let res: Response;
  try {
    res = await fetcher(url, init);
  } catch (err) {
    if (init.signal?.aborted) throw abortError();
    if (isNetworkError(err)) throw RETRY;
    throw err;
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  // Cloudflare's and Hostinger's error pages are HTML: not an answer from the app.
  if (!body || typeof body !== "object") throw RETRY;
  if (res.status >= 500 || res.status === 408 || (retryBusy && res.status === 429)) throw RETRY;
  return { status: res.status, body };
}
const RETRY = Symbol("retry");

/**
 * Sends a request until our server answers it. `isRetryAnswer` marks answers that also
 * mean "try again shortly" (e.g. 409 SUBMISSION_IN_PROGRESS). Gives up after
 * `maxAttempts` (unlimited by default) with CONNECTION_LOST_MESSAGE.
 */
export async function untilAnswered(
  url: string,
  init: RequestInit,
  {
    fetcher = fetch,
    signal,
    maxAttempts = Infinity,
    onRetry,
    isRetryAnswer,
    retryBusy = true,
  }: {
    fetcher?: Fetcher;
    signal?: AbortSignal;
    maxAttempts?: number;
    onRetry?: (attempt: number) => void;
    isRetryAnswer?: (a: Answer) => boolean;
    /** Wait out a 429 (true) or show the server's "too many attempts" message (false). */
    retryBusy?: boolean;
  } = {}
): Promise<Answer> {
  for (let attempt = 0; ; attempt++) {
    try {
      const answer = await once(fetcher, url, { ...init, signal }, retryBusy);
      if (!isRetryAnswer?.(answer)) return answer;
    } catch (err) {
      if (err !== RETRY) throw err;
    }
    if (attempt + 1 >= maxAttempts) throw new Error(CONNECTION_LOST_MESSAGE);
    onRetry?.(attempt + 1);
    await wait(retryDelay(attempt), signal);
  }
}

function refused(answer: Answer): UploadRefused {
  const message = typeof answer.body.error === "string" ? answer.body.error : "The file could not be uploaded. Please choose it again.";
  return new UploadRefused(message, typeof answer.body.code === "string" ? answer.body.code : null, answer.status);
}

/**
 * Sends `file` in pieces under `pass` and returns its upload id. Never gives up on a
 * bad connection (stop it with `signal`); reports progress and when it is reconnecting.
 */
export async function uploadInPieces(
  file: Blob,
  {
    kind,
    pass,
    signal,
    onProgress,
    fetcher = fetch,
  }: { kind: UploadKind; pass: string; signal?: AbortSignal; onProgress?: (p: UploadProgress) => void; fetcher?: Fetcher }
): Promise<string> {
  const total = file.size;
  const headers = { "X-Upload-Pass": pass };
  let reconnecting = false;
  const report = (sent: number) => onProgress?.({ stage: reconnecting ? "reconnecting" : "uploading", sent, total });
  const onRetry = () => {
    reconnecting = true;
    report(sent);
  };
  let sent = 0;
  report(0);

  const started = await untilAnswered(
    "/api/uploads",
    { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ kind, size: total }) },
    { fetcher, signal, onRetry }
  );
  if (started.status !== 201 || typeof started.body.id !== "string") throw refused(started);
  const id = started.body.id;
  const pieceBytes = typeof started.body.pieceBytes === "number" && started.body.pieceBytes > 0 ? started.body.pieceBytes : 256 * 1024;

  // Where the server is: asked after a drop, since the lost piece may have arrived.
  const resync = async () => {
    const status = await untilAnswered(`/api/uploads/${id}`, { method: "GET", headers, cache: "no-store" }, { fetcher, signal, onRetry });
    if (status.status !== 200 || typeof status.body.received !== "number") throw refused(status);
    sent = status.body.received;
  };

  let drops = 0;
  while (sent < total) {
    const piece = file.slice(sent, Math.min(total, sent + pieceBytes));
    let answer: Answer;
    try {
      answer = await once(fetcher, `/api/uploads/${id}?offset=${sent}`, { method: "POST", headers: { ...headers, "Content-Type": "application/octet-stream" }, body: piece, signal });
    } catch (err) {
      if (err !== RETRY) throw err;
      onRetry();
      await wait(retryDelay(drops++), signal);
      await resync();
      report(sent);
      continue;
    }
    if (answer.status === 409 && answer.body.code === "UPLOAD_OFFSET") {
      await resync();
    } else if (answer.status !== 200 || typeof answer.body.received !== "number") {
      throw refused(answer);
    } else {
      sent = answer.body.received;
    }
    drops = 0;
    reconnecting = false;
    report(sent);
  }
  return id;
}
