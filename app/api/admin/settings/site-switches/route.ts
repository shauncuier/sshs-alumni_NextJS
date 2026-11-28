import { NextResponse } from "next/server";
import { AppError } from "@/lib/app-error";
import { errorResponse } from "@/lib/api-response";
import { logActivity } from "@/lib/activity-log";
import { requireArea } from "@/lib/admin/require-admin";
import { readJsonBody, requireSameOrigin } from "@/lib/request-security";
import { getSiteSwitches, isSiteSwitchKey, setSiteSwitch, type SiteSwitchKey } from "@/lib/site-switches";

const requireAdmin = () => requireArea("settings", "Only administrators can change these settings.");

const LOG: Record<SiteSwitchKey, { on: string; off: string }> = {
  turnstile: {
    on: "Robot check (Cloudflare Turnstile) switched on for the public forms",
    off: "Robot check (Cloudflare Turnstile) switched off: public forms are not checked for bots",
  },
  "receipt-ocr": {
    on: "Receipt reader switched on: transaction IDs are read from payment screenshots",
    off: "Receipt reader switched off: payment screenshots are not read",
  },
};

// GET /api/admin/settings/site-switches — the robot check and receipt reader switches.
export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ switches: await getSiteSwitches() });
  } catch (err) {
    return errorResponse(err, "GET /api/admin/settings/site-switches");
  }
}

// PUT /api/admin/settings/site-switches { key, on } — switch one on or off.
export async function PUT(req: Request) {
  try {
    requireSameOrigin(req);
    const me = await requireAdmin();
    const body = (await readJsonBody(req)) as { key?: unknown; on?: unknown };
    if (!isSiteSwitchKey(body?.key) || typeof body?.on !== "boolean") throw new AppError("INVALID_INPUT", 400, "Say which setting and whether it is on or off.");
    const updated = await setSiteSwitch(body.key, body.on, me.email);
    await logActivity({
      category: "SECURITY",
      action: `${body.key}.${body.on ? "on" : "off"}`,
      summary: LOG[body.key][body.on ? "on" : "off"],
      actor: me,
      targetType: "Setting",
      targetId: `switch:${body.key}`,
      req,
    });
    return NextResponse.json(updated);
  } catch (err) {
    return errorResponse(err, "PUT /api/admin/settings/site-switches");
  }
}
