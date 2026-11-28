import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BACK_AFTER_PASSES, PROBE_EVERY_MS, currentMode, noteDbFailure, probePrimary, registerPrimaryCheck, resetDbMode, retryConnectFailure, setMode } from "@/lib/db-mode";

const modeFile = () => path.join(process.env.UPLOADS_DIR!, ".db-mode.json");

beforeEach(() => {
  resetDbMode();
  fs.rmSync(modeFile(), { force: true });
  process.env.STANDBY_DATABASE_URL = "mysql://u:p@standby.example:4000/sshs_standby";
});

afterEach(() => {
  resetDbMode();
  fs.rmSync(modeFile(), { force: true });
  process.env.STANDBY_DATABASE_URL = "";
  vi.restoreAllMocks();
});

describe("db mode", () => {
  it("never leaves the main database without a standby", () => {
    process.env.STANDBY_DATABASE_URL = "";
    const t = Date.now();
    expect(noteDbFailure(t)).toBe(false);
    expect(noteDbFailure(t + 1)).toBe(false);
    expect(currentMode(t + 2)).toBe("primary");
  });

  it("switches to the standby after two failures within a minute, not one", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const t = Date.now();
    expect(noteDbFailure(t)).toBe(false);
    expect(currentMode(t)).toBe("primary");
    expect(noteDbFailure(t + 1_000)).toBe(true);
    expect(currentMode(t + 1_000)).toBe("standby");
  });

  it("does not switch for two failures far apart", () => {
    const t = Date.now();
    noteDbFailure(t);
    expect(noteDbFailure(t + 61_000)).toBe(false);
    expect(currentMode(t + 61_000)).toBe("primary");
  });

  it("switches at once when the server refused us (hard outage)", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const t = Date.now();
    expect(noteDbFailure(t, true)).toBe(true);
    expect(currentMode(t)).toBe("standby");
  });

  it("goes back only after six good checks of the main database in a row", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    let up = false;
    registerPrimaryCheck(async () => {
      if (!up) throw new Error("connect ECONNREFUSED");
    });
    setMode("standby");
    expect(await probePrimary()).toBe("standby");
    up = true;
    for (let i = 0; i < 5; i++) expect(await probePrimary()).toBe("standby");
    up = false;
    expect(await probePrimary()).toBe("standby"); // a failure resets the count
    up = true;
    for (let i = 0; i < 5; i++) expect(await probePrimary()).toBe("standby");
    expect(await probePrimary()).toBe("primary");
  });

  it("shares the switch with other server processes through the mode file", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const t = Date.now();
    setMode("standby", new Date(t));
    expect(JSON.parse(fs.readFileSync(modeFile(), "utf8")).mode).toBe("standby");
    // Another process: fresh memory, same file.
    resetDbMode();
    expect(currentMode(t + 10_000)).toBe("standby");
  });

  it("goes back after about a minute of good checks, not three", () => {
    // 2026-11-28: five outages, each over by the first check 30 s later, each kept the
    // site read-only for exactly 3 minutes.
    expect(PROBE_EVERY_MS * BACK_AFTER_PASSES).toBe(60_000);
  });
});

describe("retrying a connection that could not be opened", () => {
  const refused = () => new Error("Connection timeout: failed to create socket after 5000ms (no: 45012)");

  it("tries once more after a short wait and never sees the blip when that works", async () => {
    let calls = 0;
    const waits: number[] = [];
    const result = await retryConnectFailure(
      async () => {
        calls += 1;
        if (calls === 1) throw refused();
        return "rows";
      },
      { wait: async (ms) => void waits.push(ms) },
    );
    expect(result).toBe("rows");
    expect(calls).toBe(2);
    expect(waits).toEqual([1000]);
  });

  it("gives up after one retry with the second error", async () => {
    let calls = 0;
    const err = await retryConnectFailure(
      async () => {
        calls += 1;
        throw new Error(`failed to create socket (try ${calls})`);
      },
      { wait: async () => {} },
    ).catch((e) => e);
    expect(calls).toBe(2);
    expect((err as Error).message).toContain("try 2");
  });

  it("does not retry other errors", async () => {
    for (const error of [new Error("SELECT command denied to user (1142)"), new Error("Unique constraint failed"), new Error("PROTOCOL_CONNECTION_LOST")]) {
      let calls = 0;
      await expect(
        retryConnectFailure(
          async () => {
            calls += 1;
            throw error;
          },
          { wait: async () => {} },
        ),
      ).rejects.toBe(error);
      expect(calls).toBe(1);
    }
  });
});
