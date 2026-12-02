import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import prisma from "@/lib/prisma";
import { makeEvent, makeMember, resetDatabase } from "../helpers/db";
import { makeImage } from "../helpers/images";

const sms = vi.hoisted(() => ({ sent: [] as { numbers: string[]; message: string }[] }));
vi.mock("@/lib/bulksmsbd", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/bulksmsbd")>();
  return {
    ...actual,
    sendBulkSms: async (args: { numbers: string[]; message: string }) => {
      sms.sent.push(args);
      return { success: true, isSimulated: false, responseCode: 202, totalNumbers: 1, validNumbers: args.numbers, invalidNumbers: [] };
    },
  };
});
const mail = vi.hoisted(() => ({ sent: [] as { to: string }[] }));
vi.mock("@/lib/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email")>();
  return {
    ...actual,
    sendEmail: async (payload: { to: string }) => {
      // Mirrors the real guard: placeholder addresses are never mailed.
      if (payload.to.endsWith(".invalid")) return { success: false, error: "No real email address" };
      mail.sent.push(payload);
      return { success: true, messageId: "m1" };
    },
  };
});

const session = vi.hoisted(() => ({ user: null as { id: string; email: string; role: string } | null }));
vi.mock("@/lib/session-user", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session-user")>();
  return { ...actual, getSessionUser: async () => session.user };
});

import { enterOfflineRegistration, NO_EMAIL_DOMAIN } from "@/lib/events/offline-entry";
import { POST } from "@/app/api/admin/events/[id]/offline-entry/route";
import OfflineEntryPage from "@/app/admin/events/[id]/offline/page";
import { renderToStaticMarkup } from "react-dom/server";
import { sendEmail } from "@/lib/email";
import { slipsForEvent } from "@/lib/events/slips";
import { slipNumber, tokensForPrint } from "@/lib/events/tokens";
import { OFFLINE_SOURCE } from "@/lib/events/types";
import { readListOptions, readOfflineNote, registrationListForPrint } from "@/lib/events/registration-list";

beforeEach(async () => {
  sms.sent = [];
  mail.sent = [];
  session.user = null;
  await resetDatabase();
});
afterAll(async () => {
  await fs.rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
});

const jubilee = () =>
  makeEvent({
    slug: "jubilee",
    isMembershipEvent: true,
    registrationFee: 1500,
    // Closed online and past its deadline: a paper form filled in earlier still counts.
    isRegistrationOpen: false,
    registrationDeadline: new Date("2020-01-01"),
    maxAttendees: 10,
  });
const member = { fullName: "Paper Member", phone: "01711000222", sscBatch: 1995, gender: "MALE", profession: "Teacher", address: "Sitakunda" };
const staff = { email: "committee@example.test" };

describe("paper forms entered by the committee", () => {
  it("approves the member and confirms the registration at once, without proof upload, photo, email or SMS code", async () => {
    const event = await jubilee();
    const result = await enterOfflineRegistration({ eventId: event.id, staff, member: { ...member, gender: "FEMALE", fullNameBn: "কাগজের সদস্য" }, proofType: "SCHOOL_TESTIMONIAL", paymentMethod: "Cash", formNo: "17", receiptNo: "R-9" });
    expect(result.email).toBe(`01711000222@${NO_EMAIL_DOMAIN}`);
    expect(result.totalFee).toBe(1500);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: result.userId }, include: { profile: true, verificationRequests: true } });
    expect(user.status).toBe("VERIFIED");
    expect(user.profile).toMatchObject({ verificationStatus: "VERIFIED", phone: "01711000222", profession: "Teacher", address: "Sitakunda", avatarUrl: "/logo.png", gender: "FEMALE", fullNameBn: "কাগজের সদস্য" });
    expect(user.verificationRequests[0]).toMatchObject({ status: "VERIFIED", reviewedBy: staff.email, proofType: "SCHOOL_TESTIMONIAL", proofFileUrl: null });
    expect(user.verificationRequests[0].proofNote).toContain("checked by committee@example.test");

    const reg = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: result.registrationId } });
    expect(reg).toMatchObject({ status: "CONFIRMED", confirmedBy: staff.email, paymentMethod: "Cash", transactionId: null, source: "offline-form" });
    expect(reg.notes).toContain("form no. 17, receipt no. R-9");

    // Told by SMS; no mail to the placeholder address.
    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0].numbers[0]).toContain("1711000222");
    expect(mail.sent).toHaveLength(0);
  });

  it("emails a member who wrote an email, and saves an optional photo", async () => {
    const event = await jubilee();
    const photo = await makeImage(800, 800);
    const result = await enterOfflineRegistration({
      eventId: event.id,
      staff,
      member: { ...member, email: " Paper@Example.test " },
      proofType: "SSC_CERTIFICATE",
      photo,
      paymentMethod: "Bangla QR",
      transactionId: " abc12345 ",
    });
    expect(result.email).toBe("paper@example.test");
    const profile = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: result.userId } });
    expect(profile.avatarUrl).toMatch(/^\/api\/media\/avatars\//);
    const reg = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: result.registrationId } });
    expect(reg.transactionId).toBe("ABC12345");
    // Staff copy the TrxID from our OK Wallet SMS: it is recorded as the SMS TrxID too.
    expect(reg.merchantTrxId).toBe("ABC12345");
    expect(mail.sent.map((m) => m.to)).toEqual(["paper@example.test", "paper@example.test"]);
  });

  it("refuses a missing proof tick, a QR payment without TrxID, a taken number and other events", async () => {
    const event = await jubilee();
    const base = { eventId: event.id, staff, member, proofType: "SSC_MARKSHEET", paymentMethod: "Cash" };
    await expect(enterOfflineRegistration({ ...base, proofType: "" })).rejects.toMatchObject({ code: "INVALID_PROOF" });
    // Gender is required: a woman's photo is hidden by default only when it is known.
    await expect(enterOfflineRegistration({ ...base, member: { ...member, gender: "" } })).rejects.toMatchObject({ code: "INVALID_GENDER" });
    await expect(enterOfflineRegistration({ ...base, proofType: "OTHER" })).rejects.toMatchObject({ code: "INVALID_PROOF" });
    await expect(enterOfflineRegistration({ ...base, paymentMethod: "bKash" })).rejects.toMatchObject({ code: "PAYMENT_REQUIRED" });
    await expect(enterOfflineRegistration({ ...base, paymentMethod: "Bangla QR" })).rejects.toMatchObject({ code: "PAYMENT_REQUIRED" });
    await enterOfflineRegistration(base);
    await expect(enterOfflineRegistration({ ...base, member: { ...member, fullName: "Someone Else" } })).rejects.toMatchObject({ code: "PHONE_TAKEN" });
    const other = await makeEvent({ slug: "picnic" });
    await expect(enterOfflineRegistration({ ...base, eventId: other.id, member: { ...member, phone: "01711000333" } })).rejects.toMatchObject({ code: "NOT_MEMBERSHIP_EVENT" });
    expect(await prisma.user.count()).toBe(1);
  });

  it("never sends mail to a placeholder address", async () => {
    // The real sendEmail, not the mock above.
    const real = await vi.importActual<typeof import("@/lib/email")>("@/lib/email");
    expect(await real.sendEmail({ to: `01711000222@${NO_EMAIL_DOMAIN}`, subject: "x", html: "x" })).toMatchObject({ success: false });
    expect(sendEmail).toBeDefined();
  });

  it("only admins and moderators may use the route; members, the treasurer and gate volunteers may not", async () => {
    const event = await jubilee();
    const post = (m: typeof member) => {
      const fd = new FormData();
      fd.append("payload", JSON.stringify({ member: m, proofType: "SSC_CERTIFICATE", paymentMethod: "Cash", formNo: "41", receiptNo: "R-41" }));
      return POST(new Request(`http://localhost:3000/api/admin/events/${event.id}/offline-entry`, { method: "POST", body: fd, headers: { origin: "http://localhost:3000" } }), {
        params: Promise.resolve({ id: event.id }),
      });
    };
    for (const role of ["ALUMNI", "TREASURER", "GATE"] as const) {
      const u = await makeMember({ role });
      session.user = { id: u.id, email: u.email, role };
      const res = await post(member);
      expect(res.status, role).toBe(403);
      expect((await res.json()).error).toBe("Only the committee can enter paper forms.");
    }
    // Refused attempts leave nothing behind: no member, no registration, no SMS.
    expect(await prisma.eventRegistration.count()).toBe(0);
    expect(await prisma.alumniProfile.count({ where: { phone: member.phone } })).toBe(0);
    expect(sms.sent).toHaveLength(0);

    // A moderator types in a whole form: the member is approved, the registration confirmed and the SMS sent.
    const mod = await makeMember({ role: "MODERATOR" });
    session.user = { id: mod.id, email: mod.email, role: "MODERATOR" };
    const res = await post(member);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.totalFee).toBe(1500);
    const reg = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: body.registrationId }, include: { user: { include: { profile: true } } } });
    expect(reg).toMatchObject({ status: "CONFIRMED", confirmedBy: mod.email, paymentMethod: "Cash", source: "offline-form" });
    expect(reg.notes).toContain("form no. 41, receipt no. R-41");
    expect(reg.user.status).toBe("VERIFIED");
    expect(reg.user.role).toBe("ALUMNI");
    expect(reg.user.profile).toMatchObject({ verificationStatus: "VERIFIED", phone: member.phone });
    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0].numbers[0]).toContain("1711000222");
    const log = await prisma.activityLog.findFirst({ where: { action: "registration.offline_entered" } });
    expect(log?.actorEmail).toBe(mod.email);
    expect(log?.summary).toContain("Paper Member");

    // Admins still can.
    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };
    expect((await post({ ...member, fullName: "Second Paper", phone: "01711000444" })).status).toBe(201);
    expect(await prisma.eventRegistration.count()).toBe(2);
  });
  it("the paper-form page shows moderators the form without print links or the attendee list", async () => {
    const event = await jubilee();
    const render = async () =>
      renderToStaticMarkup(await OfflineEntryPage({ params: Promise.resolve({ id: event.id }) }));

    const mod = await makeMember({ role: "MODERATOR" });
    session.user = { id: mod.id, email: mod.email, role: "MODERATOR" };
    const forMod = await render();
    expect(forMod).toContain("Enter a paper form");
    expect(forMod).toContain("Register and approve");
    expect(forMod).not.toContain("/print/event/");
    expect(forMod).not.toContain("Back to attendees");
    expect(forMod).not.toContain("tab=attendees");

    const admin = await makeMember({ role: "ADMIN" });
    session.user = { id: admin.id, email: admin.email, role: "ADMIN" };
    const forAdmin = await render();
    expect(forAdmin).toContain(`/print/event/${event.id}?what=list&amp;source=offline`);
    expect(forAdmin).toContain("Back to attendees");

    // The treasurer and gate volunteers cannot open it at all.
    for (const role of ["TREASURER", "GATE"] as const) {
      const u = await makeMember({ role });
      session.user = { id: u.id, email: u.email, role };
      await expect(render()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("bulk printing can take only the paper forms", async () => {
    const event = await jubilee();
    const paper = await enterOfflineRegistration({ eventId: event.id, staff, member, proofType: "SSC_CERTIFICATE", paymentMethod: "Cash", guests: {} });
    const online = await makeMember();
    await prisma.eventRegistration.create({ data: { eventId: event.id, userId: online.id, status: "CONFIRMED", headCount: 1, guestCount: 1, totalFee: 1500, paymentMethod: "bKash", transactionId: "ONLINE123" } });

    expect((await slipsForEvent(event.id)).length).toBe(2);
    const slips = await slipsForEvent(event.id, { source: OFFLINE_SOURCE });
    expect(slips.map((s) => s.registrationId)).toEqual([paper.registrationId]);
    const tokens = await tokensForPrint(event.id, { source: OFFLINE_SOURCE });
    expect(new Set(tokens.map((t) => t.slipNo))).toEqual(new Set([slipNumber(paper.registrationId)]));
    expect(tokens).toHaveLength(4); // breakfast, lunch, dinner for one person + the kit
  });
  it("the printed entries list shows form and receipt numbers, who entered it and the totals' parts", async () => {
    const event = await jubilee();
    const paper = await enterOfflineRegistration({ eventId: event.id, staff, member, proofType: "SSC_CERTIFICATE", paymentMethod: "Cash", formNo: "17", receiptNo: "R-9" });
    const rows = await registrationListForPrint(event.id, { source: OFFLINE_SOURCE });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      registrationId: paper.registrationId,
      name: "Paper Member",
      batch: 1995,
      phone: "01711000222",
      email: null,
      photoUrl: null, // no photo saved with this paper form
      formNo: "17",
      receiptNo: "R-9",
      enteredBy: staff.email,
      totalFee: 1500,
      paymentMethod: "Cash",
    });
    expect(readOfflineNote("[Offline form, entered by a@b.test]")).toEqual({ formNo: null, receiptNo: null, enteredBy: "a@b.test" });

    // The member's photo goes on the list for the door; the site logo stand-in does not.
    const withPhoto = await makeMember();
    await prisma.alumniProfile.update({ where: { userId: withPhoto.id }, data: { avatarUrl: "/api/media/avatars/abc/avatar.webp" } });
    const withLogo = await makeMember();
    await prisma.alumniProfile.update({ where: { userId: withLogo.id }, data: { avatarUrl: "/logo.png" } });
    for (const m of [withPhoto, withLogo]) {
      await prisma.eventRegistration.create({ data: { eventId: event.id, userId: m.id, status: "CONFIRMED", headCount: 1, totalFee: 1500 } });
    }
    const all = await registrationListForPrint(event.id); // in the order entered
    expect(all.map((r) => r.photoUrl)).toEqual([null, "/api/media/avatars/abc/avatar.webp", null]);
    expect(readOfflineNote("paid online")).toEqual({ formNo: null, receiptNo: null, enteredBy: null });
  });

  it("the entries list sorts and filters by payment type, door status and a search", async () => {
    const event = await jubilee();
    const mk = async (name: string, batch: number, data: { paymentMethod: string; totalFee: number; status: "CONFIRMED" | "CHECKED_IN"; transactionId?: string }) => {
      const m = await makeMember();
      await prisma.alumniProfile.update({ where: { userId: m.id }, data: { fullName: name, sscBatch: batch, phone: `0171${String(batch).padStart(7, "0")}` } });
      await prisma.eventRegistration.create({ data: { eventId: event.id, userId: m.id, headCount: 1, ...data } });
    };
    await mk("Rahim", 2005, { paymentMethod: "Cash", totalFee: 1500, status: "CONFIRMED" });
    await mk("Akbar", 1999, { paymentMethod: "bKash", totalFee: 3000, status: "CHECKED_IN", transactionId: "BK123XYZ" });
    await mk("karim", 2010, { paymentMethod: "Cash", totalFee: 2100, status: "CHECKED_IN" });
    const names = async (opts: Parameters<typeof registrationListForPrint>[1]) => (await registrationListForPrint(event.id, opts)).map((r) => r.name);

    expect(await names({})).toEqual(["Rahim", "Akbar", "karim"]);
    expect(await names({ sort: "newest" })).toEqual(["karim", "Akbar", "Rahim"]);
    expect(await names({ sort: "name" })).toEqual(["Akbar", "karim", "Rahim"]);
    expect(await names({ sort: "batch" })).toEqual(["Akbar", "Rahim", "karim"]);
    expect(await names({ sort: "amount" })).toEqual(["Akbar", "karim", "Rahim"]);
    expect(await names({ paymentMethod: "Cash" })).toEqual(["Rahim", "karim"]);
    expect(await names({ status: "CHECKED_IN", sort: "name" })).toEqual(["Akbar", "karim"]);
    expect(await names({ q: "bk123" })).toEqual(["Akbar"]);
    expect(await names({ q: "0002010" })).toEqual(["karim"]);

    const read = (q: Record<string, string>) => readListOptions((k) => q[k] ?? "");
    expect(read({ sort: "name", pay: "Nagad", status: "CHECKED_IN", q: "  rahim " })).toEqual({ sort: "name", paymentMethod: "Nagad", status: "CHECKED_IN", q: "rahim" });
    expect(read({ sort: "constructor", pay: "Gold", status: "toString" })).toEqual({ sort: "entry", paymentMethod: null, status: null, q: null });
  });
});
