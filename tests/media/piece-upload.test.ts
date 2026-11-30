import { afterAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs/promises";
import { issueUploadPass, PIECE_BYTES, readStagedUpload } from "@/lib/media/staged-uploads";
import { retryDelay, untilAnswered, uploadInPieces, UploadRefused } from "@/lib/media/piece-upload";
import { CONNECTION_LOST_MESSAGE } from "@/lib/media/shrink-image";
import { POST as startRoute } from "@/app/api/uploads/route";
import { GET as statusRoute, POST as pieceRoute } from "@/app/api/uploads/[id]/route";

const SUBJECT = "phone:01711000111";

/**
 * A fetch that hands requests to the real routes. `drop` decides per call whether the
 * connection breaks before the request arrives ("before") or after the server handled
 * it, losing only the answer ("after").
 */
function serverFetch(drop: (n: number, method: string) => "before" | "after" | null = () => null) {
  let n = 0;
  const calls: string[] = [];
  const fetcher = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const call = n++;
    calls.push(`${method} ${url}`);
    const how = drop(call, method);
    if (how === "before") throw new TypeError("Failed to fetch");
    const req = new Request(`http://localhost:3000${url}`, { ...init, signal: undefined });
    const id = url.match(/^\/api\/uploads\/([^/?]+)/)?.[1];
    const res = !id ? await startRoute(req) : id && method === "POST" ? await pieceRoute(req, { params: Promise.resolve({ id }) }) : await statusRoute(req, { params: Promise.resolve({ id }) });
    if (how === "after") throw new TypeError("Failed to fetch");
    return res;
  }) as unknown as typeof fetch;
  return { fetcher, calls };
}

beforeEach(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});
afterAll(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});

const fileOf = (size: number) => new Blob([new Uint8Array(size).map((_, i) => (i * 7) % 256)]);

describe("sending a file in pieces from the browser", () => {
  it("sends every piece and reports progress", async () => {
    const file = fileOf(PIECE_BYTES * 2 + 123);
    const { fetcher } = serverFetch();
    const seen: number[] = [];
    const id = await uploadInPieces(file, { kind: "proof", pass: issueUploadPass(SUBJECT).pass, fetcher, onProgress: (p) => seen.push(p.sent) });
    expect(seen.at(-1)).toBe(file.size);
    const saved = await readStagedUpload({ id, subject: SUBJECT, kind: "proof" });
    expect(Buffer.compare(saved, Buffer.from(await file.arrayBuffer()))).toBe(0);
  });

  it("goes on after drops, before and after the server got a piece, and the file arrives whole", async () => {
    const file = fileOf(PIECE_BYTES * 3);
    // Call 0 starts; 1 = first piece arrives but its answer is lost; 3 = a later piece never arrives.
    const { fetcher, calls } = serverFetch((n) => (n === 1 ? "after" : n === 3 ? "before" : null));
    const stages: string[] = [];
    const id = await uploadInPieces(file, { kind: "receipt", pass: issueUploadPass(SUBJECT).pass, fetcher, onProgress: (p) => stages.push(p.stage) });
    const saved = await readStagedUpload({ id, subject: SUBJECT, kind: "receipt" });
    expect(Buffer.compare(saved, Buffer.from(await file.arrayBuffer()))).toBe(0);
    expect(stages).toContain("reconnecting");
    // After the lost answer it asked where things stood instead of guessing.
    expect(calls.filter((c) => c.startsWith("GET")).length).toBeGreaterThanOrEqual(1);
  }, 30_000);

  it("stops with the server's message when it refuses the file", async () => {
    const { fetcher } = serverFetch();
    const big = fileOf(5 * 1024 * 1024 + 1);
    const err = await uploadInPieces(big, { kind: "photo", pass: issueUploadPass(SUBJECT).pass, fetcher }).catch((e) => e);
    expect(err).toBeInstanceOf(UploadRefused);
    expect(err.code).toBe("UPLOAD_TOO_LARGE");
    const expired = await uploadInPieces(fileOf(10), { kind: "photo", pass: "nonsense", fetcher }).catch((e) => e);
    expect(expired).toMatchObject({ code: "UPLOAD_PASS_INVALID" });
  });
});

describe("sending a request until the server answers", () => {
  it("tries again after a drop and after a proxy error page, then gives up with the connection message", async () => {
    let n = 0;
    const flaky = (async () => {
      n++;
      if (n === 1) throw new TypeError("Failed to fetch");
      if (n === 2) return new Response("<html>524 timeout</html>", { status: 524, headers: { "content-type": "text/html" } });
      return Response.json({ ok: true }, { status: 201 });
    }) as unknown as typeof fetch;
    const retries: number[] = [];
    expect(await untilAnswered("/x", { method: "POST" }, { fetcher: flaky, onRetry: (a) => retries.push(a) })).toEqual({ status: 201, body: { ok: true } });
    expect(retries).toEqual([1, 2]);

    const down = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    await expect(untilAnswered("/x", {}, { fetcher: down, maxAttempts: 2 })).rejects.toThrow(CONNECTION_LOST_MESSAGE);
  }, 20_000);

  it("waits longer each time, up to 15 seconds", () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelay)).toEqual([1000, 2000, 4000, 8000, 15000, 15000]);
  });
});
