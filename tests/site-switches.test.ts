import { beforeEach, describe, expect, it, vi } from "vitest";
import prisma from "@/lib/prisma";
import { makeMember, resetDatabase } from "./helpers/db";

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user };
});
const ocr = vi.hoisted(() => ({ calls: 0 }));
vi.mock("@/lib/media/ocr", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/media/ocr")>();
  return {
    ...actual,
    validateOcrImage: async () => {},
    performOcr: async () => {
      ocr.calls += 1;
      return { detectedTrxId: "ABC123XYZ" };
    },
  };
});

import { GET, PUT } from "@/app/api/admin/settings/site-switches/route";
import { GET as ocrStatus, POST as ocrScan } from "@/app/api/media/ocr/route";
import { getSiteSwitch, siteSwitchOn } from "@/lib/site-switches";

const ORIGIN = "http://localhost:3000";
const put = (body: unknown) =>
  PUT(new Request(`${ORIGIN}/api/admin/settings/site-switches`, { method: "PUT", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify(body) }));
const scan = () => {
  const fd = new FormData();
  fd.append("file", new File([new Uint8Array([1, 2, 3])], "receipt.jpg", { type: "image/jpeg" }));
  return ocrScan(new Request(`${ORIGIN}/api/media/ocr`, { method: "POST", body: fd, headers: { origin: ORIGIN } }));
};

beforeEach(async () => {
  session.user = null;
  ocr.calls = 0;
  await resetDatabase();
});

describe("Admin → Settings → Security switches", () => {
  it("are off until an admin switches them on", async () => {
    expect(await siteSwitchOn("turnstile")).toBe(false);
    expect(await siteSwitchOn("receipt-ocr")).toBe(false);
    expect(await (await ocrStatus()).json()).toEqual({ enabled: false });
  });

  it("only admins may read or change them, and every change is logged", async () => {
    for (const role of ["ALUMNI", "MODERATOR", "TREASURER", "GATE"] as const) {
      const u = await makeMember({ role });
      session.user = { id: u.id, email: u.email, role };
      expect((await GET()).status, role).toBe(403);
      expect((await put({ key: "turnstile", on: true })).status, role).toBe(403);
    }
    expect(await siteSwitchOn("turnstile")).toBe(false);

    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };
    const res = await put({ key: "turnstile", on: false });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ key: "turnstile", on: false, updatedBy: admin.email });
    expect((await put({ key: "receipt-ocr", on: false })).status).toBe(200);
    const listed = await (await GET()).json();
    expect(listed.switches.map((s: { key: string; on: boolean }) => [s.key, s.on])).toEqual([
      ["turnstile", false],
      ["receipt-ocr", false],
    ]);
    const logs = await prisma.activityLog.findMany({ where: { category: "SECURITY" }, orderBy: { createdAt: "asc" } });
    expect(logs.map((l) => l.action)).toEqual(["turnstile.off", "receipt-ocr.off"]);
    expect(logs[0].actorEmail).toBe(admin.email);

    expect((await put({ key: "turnstile", on: true })).status).toBe(200);
    expect((await getSiteSwitch("turnstile")).on).toBe(true);
  });

  it("refuses unknown settings and non-boolean values", async () => {
    const admin = await makeMember({ role: "SUPER_ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "SUPER_ADMIN" };
    expect((await put({ key: "otp-required", on: false })).status).toBe(400);
    expect((await put({ key: "turnstile", on: "on" })).status).toBe(400);
    expect(await siteSwitchOn("turnstile")).toBe(false);
  });

  it("the receipt reader scans while on, and reads nothing once switched off", async () => {
    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };
    await put({ key: "receipt-ocr", on: true });
    expect(await (await ocrStatus()).json()).toEqual({ enabled: true });
    const on = await (await scan()).json();
    expect(on.detectedTrxId).toBe("ABC123XYZ");
    expect(ocr.calls).toBe(1);

    await put({ key: "receipt-ocr", on: false });
    expect(await (await ocrStatus()).json()).toEqual({ enabled: false });
    const off = await scan();
    expect(off.status).toBe(200);
    expect(await off.json()).toEqual({ success: false, disabled: true, detectedTrxId: null });
    expect(ocr.calls).toBe(1);
  });
});
