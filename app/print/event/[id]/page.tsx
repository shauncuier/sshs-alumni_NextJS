import type { Metadata } from "next";
import Link from "next/link";
import { forbidden, notFound, unauthorized } from "next/navigation";
import EventTokenTile from "@/components/events/EventTokenTile";
import PaymentSlip from "@/components/events/PaymentSlip";
import FilledRegistrationForm, { FILLED_FORM_CSS } from "@/components/events/FilledRegistrationForm";
import { registrationFormsForEvent, type FilledRegistrationForm as FilledForm } from "@/lib/events/registration-forms";
import PrintButton from "@/components/print/PrintButton";
import { logActivity } from "@/lib/activity-log";
import { slipsForEvent } from "@/lib/events/slips";
import { LIST_SORTS, LIST_STATUSES, readListOptions, registrationListForPrint, type RegistrationListRow } from "@/lib/events/registration-list";
import { formatTaka } from "@/lib/events/pricing";
import { MAX_TOKENS_PER_PRINT, MEAL_ROWS_PER_SHEET, tokenSheetLayout, tokensForPrint, type PrintableToken } from "@/lib/events/tokens";
import { can } from "@/lib/permissions";
import prisma from "@/lib/prisma";
import { getSessionUser } from "@/lib/session-user";
import { OFFLINE_SOURCE, PAYMENT_METHODS } from "@/lib/events/types";

export const metadata: Metadata = { title: "Print slips and tokens", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * A4 sheet of 3 × 7 tokens of 63.5 × 38.1 mm with a 2.5 mm gap between them, room for the
 * scissors (committee request, 2026-11-30): 195.5 × 281.7 mm inside 7 mm page margins.
 */
const TOKEN_GAP = "2.5mm";
const TOKEN_SHEET = { width: "195.5mm", display: "grid", gridTemplateColumns: "repeat(3, 63.5mm)", gridAutoRows: "38.1mm", gap: TOKEN_GAP } as const;

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/**
 * Admin printing for one event, outside the admin shell so the printout is only the
 * sheets: ?what=slips (payment slips, 2 per A4) or ?what=tokens (food and kit tokens,
 * 21 per A4), for every confirmed registration, one batch (&batch=) or one (&reg=).
 * &source=offline limits any of these to the paper forms the committee typed in.
 * ?what=list prints the register: one row per confirmed registration with its totals,
 * sorted (&sort=) and filtered by payment type (&pay=), door status (&status=) or a search (&q=).
 * ?what=forms prints every registration (pending too, not cancelled) as the filled-in
 * paper registration form, one Legal page each; save it as PDF to download.
 */
export default async function EventPrintPage({ params, searchParams }: Props) {
  const user = await getSessionUser();
  if (!user) unauthorized();
  if (!can(user.role, "events")) forbidden();

  const { id } = await params;
  const sp = await searchParams;
  const whatParam = first(sp.what);
  const what = whatParam === "tokens" ? "tokens" : whatParam === "list" ? "list" : whatParam === "forms" ? "forms" : "slips";
  const registrationId = first(sp.reg) || null;
  const batch = Number(first(sp.batch)) || null;
  const offline = first(sp.source) === "offline";
  const source = offline ? OFFLINE_SOURCE : null;
  const listOpts = readListOptions((k) => first(sp[k]));
  const listFiltered = Boolean(listOpts.paymentMethod || listOpts.status || listOpts.q);

  const event = await prisma.event.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!event) notFound();

  const confirmed = await prisma.eventRegistration.findMany({
    // Forms cover pending registrations too, so their batch buttons do as well.
    where: { eventId: id, status: what === "forms" ? { not: "CANCELLED" } : { in: ["CONFIRMED", "CHECKED_IN"] }, ...(source ? { source } : {}) },
    select: { user: { select: { profile: { select: { sscBatch: true } } } } },
  });
  const batches = [...new Set(confirmed.map((r) => r.user.profile?.sscBatch).filter((b): b is number => typeof b === "number"))].sort((a, b) => a - b);

  let tokens: PrintableToken[] = [];
  let error: string | null = null;
  const slips = what === "slips" ? await slipsForEvent(id, { registrationId, batch, source }) : [];
  if (what === "tokens") {
    try {
      tokens = await tokensForPrint(id, { registrationId, batch, source });
    } catch (err) {
      if ((err as { code?: string }).code !== "TOO_MANY") throw err;
      error = (err as Error).message;
    }
  }
  const list: RegistrationListRow[] = what === "list" ? await registrationListForPrint(id, { batch, source, ...listOpts }) : [];
  const forms: FilledForm[] = what === "forms" ? await registrationFormsForEvent(id, { registrationId, batch, source, paperSource: OFFLINE_SOURCE }) : [];
  const tokenLayout = tokenSheetLayout(tokens);
  const count = what === "slips" ? slips.length : what === "list" ? list.length : what === "forms" ? forms.length : tokens.length;
  const noun = { slips: "payment slip", tokens: "food/kit token", list: "registration list row", forms: "registration form" }[what];
  if (count > 0) {
    // Each printed token or slip stands for money or food: keep a record of who printed which.
    await logActivity({
      category: "EVENT",
      action: `${what}.printed`,
      summary: `Opened ${count} ${noun}${count === 1 ? "" : "s"} for printing: ${event.title}${offline ? ", paper forms" : ""}${batch ? `, batch ${batch}` : ""}${what === "list" && listFiltered ? ", filtered" : ""}`,
      actor: user,
      targetType: "Event",
      targetId: event.id,
      metadata: { what, batch, registrationId, source, count, ...(what === "list" ? listOpts : {}) },
    });
  }

  const link = (params: Record<string, string | number | null>) => {
    const q = new URLSearchParams({ what });
    if (offline) q.set("source", "offline");
    // The list keeps its order and filters when another batch is picked.
    if (what === "list") {
      if (listOpts.sort && listOpts.sort !== "entry") q.set("sort", listOpts.sort);
      if (listOpts.paymentMethod) q.set("pay", listOpts.paymentMethod);
      if (listOpts.status) q.set("status", listOpts.status);
      if (listOpts.q) q.set("q", listOpts.q);
    }
    for (const [k, v] of Object.entries(params)) if (v !== null && v !== "") q.set(k, String(v));
    return `/print/event/${id}?${q}`;
  };

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <style>{`
        @page { size: ${what === "forms" ? "legal portrait" : `A4 ${what === "list" ? "landscape" : "portrait"}`}; margin: ${what === "tokens" ? "7mm" : what === "forms" ? "9mm 11mm" : "8mm 10mm"}; }
        ${what === "forms" ? FILLED_FORM_CSS : ""}
        .reg-list thead { display: table-header-group; }
        .reg-list tr { break-inside: avoid; }
        @media print { .no-print { display: none !important; } .sheet { box-shadow: none !important; margin: 0 !important; } }
        .sheet { break-after: page; }
        .sheet:last-child { break-after: auto; }
      `}</style>

      <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-3 justify-between">
          <div className="min-w-0">
            <Link href={`/admin/events/${id}?tab=attendees`} className="text-xs font-semibold text-emerald-800 hover:underline">
              ← Back to {event.title}
            </Link>
            <p className="text-sm font-bold text-slate-900">
              {what === "slips" ? `${count} payment slip${count === 1 ? "" : "s"}` : what === "list" ? `${count} registration${count === 1 ? "" : "s"} in the list` : what === "forms" ? `${count} registration form${count === 1 ? "" : "s"}` : `${count} food / kit token${count === 1 ? "" : "s"}`}
              {offline ? " · paper forms" : ""}
              {batch ? ` · batch ${batch}` : registrationId ? " · one registration" : offline ? "" : what === "forms" ? " · all registrations" : " · all confirmed"}
              {count > 0 && what !== "list" && what !== "forms" && <span className="font-normal text-slate-500"> · {Math.ceil(count / (what === "slips" ? 2 : 21))} A4 page(s)</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link href={`/print/event/${id}?what=slips${batch ? `&batch=${batch}` : ""}${offline ? "&source=offline" : ""}`} className={`px-3 py-2 rounded-xl border font-bold ${what === "slips" ? "bg-emerald-800 text-white border-emerald-800" : "border-slate-300"}`}>
              Payment slips
            </Link>
            <Link href={`/print/event/${id}?what=tokens${batch ? `&batch=${batch}` : ""}${offline ? "&source=offline" : ""}`} className={`px-3 py-2 rounded-xl border font-bold ${what === "tokens" ? "bg-emerald-800 text-white border-emerald-800" : "border-slate-300"}`}>
              Food tokens
            </Link>
            <Link href={`/print/event/${id}?what=list${batch ? `&batch=${batch}` : ""}${offline ? "&source=offline" : ""}`} className={`px-3 py-2 rounded-xl border font-bold ${what === "list" ? "bg-emerald-800 text-white border-emerald-800" : "border-slate-300"}`}>
              Entries list
            </Link>
            <Link href={`/print/event/${id}?what=forms${batch ? `&batch=${batch}` : ""}${offline ? "&source=offline" : ""}`} className={`px-3 py-2 rounded-xl border font-bold ${what === "forms" ? "bg-emerald-800 text-white border-emerald-800" : "border-slate-300"}`}>
              Registration forms
            </Link>
            {!registrationId && (
              <Link
                href={`/print/event/${id}?what=${what}${batch ? `&batch=${batch}` : ""}${offline ? "" : "&source=offline"}`}
                aria-pressed={offline}
                className={`px-3 py-2 rounded-xl border font-bold ${offline ? "bg-amber-600 text-white border-amber-600" : "border-amber-300 text-amber-900"}`}
              >
                {offline ? "✓ Paper forms only" : "Paper forms only"}
              </Link>
            )}
            {!registrationId && (
              <span className="flex items-center gap-1 flex-wrap">
                <Link href={link({})} className={`px-2 py-1 rounded-lg border ${!batch ? "bg-slate-800 text-white border-slate-800" : "border-slate-300"}`}>All</Link>
                {batches.map((b) => (
                  <Link key={b} href={link({ batch: b })} className={`px-2 py-1 rounded-lg border ${batch === b ? "bg-slate-800 text-white border-slate-800" : "border-slate-300"}`}>
                    {b}
                  </Link>
                ))}
              </span>
            )}
            {count > 0 && <PrintButton />}
          </div>
        </div>
        {what === "list" && (
          <form method="get" className="max-w-5xl mx-auto mt-2 flex flex-wrap items-end gap-2 text-xs">
            <input type="hidden" name="what" value="list" />
            {offline && <input type="hidden" name="source" value="offline" />}
            {batch && <input type="hidden" name="batch" value={batch} />}
            <label className="flex flex-col gap-0.5 font-semibold text-slate-700">
              Sort by
              <select name="sort" defaultValue={listOpts.sort ?? "entry"} className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-normal">
                {Object.entries(LIST_SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 font-semibold text-slate-700">
              Paid by
              <select name="pay" defaultValue={listOpts.paymentMethod ?? ""} className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-normal">
                <option value="">All payment types</option>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 font-semibold text-slate-700">
              Door
              <select name="status" defaultValue={listOpts.status ?? ""} className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-normal">
                <option value="">Everyone</option>
                {Object.entries(LIST_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-0.5 font-semibold text-slate-700 grow sm:grow-0">
              Search
              <input type="search" name="q" defaultValue={listOpts.q ?? ""} placeholder="Name, mobile, slip, form no., TrxID" className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-normal sm:w-56" />
            </label>
            <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-800 text-white font-bold cursor-pointer">Apply</button>
            {(listFiltered || (listOpts.sort && listOpts.sort !== "entry")) && (
              <Link href={`/print/event/${id}?what=list${batch ? `&batch=${batch}` : ""}${offline ? "&source=offline" : ""}`} className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold">
                Reset
              </Link>
            )}
          </form>
        )}
        <p className="max-w-5xl mx-auto mt-1 text-[11px] text-slate-500">
          Print on A4 at 100% (actual size) with background graphics on.{" "}
          {what === "forms" ? "Legal paper (8.5 × 14 in), one form per page, laid out like the paper registration form. To download, choose “Save as PDF” as the printer." : what === "list" ? "A4 landscape; the column headings repeat on every page. Tick and sign each row when you check it." : what === "tokens" ? `One row per person: breakfast, lunch and dinner side by side, so cut each row as a strip and hand it to that person. Kit tokens follow on their own sheets. Each token works once at its counter. Up to ${MAX_TOKENS_PER_PRINT} tokens per print: pick a batch for big events.` : "Two slips per page; cut along the middle."}
        </p>
      </div>

      {error && <p className="no-print max-w-5xl mx-auto mt-6 px-4 text-sm font-bold text-rose-700">{error}</p>}
      {!error && count === 0 && <p className="no-print max-w-5xl mx-auto mt-6 px-4 text-sm text-slate-500">{what === "list" && listFiltered ? "No registrations match these filters." : what === "forms" ? (offline ? "No paper-form registrations to print." : "No registrations to print.") : offline ? "No confirmed paper-form registrations to print." : "No confirmed registrations to print."}</p>}

      <div className="py-6 print:py-0 flex flex-col items-center gap-6 print:gap-0 overflow-x-auto">
        {what === "slips" &&
          chunk(slips, 2).map((pair, i) => (
            <div key={i} className="sheet bg-white shadow-md flex flex-col items-center" style={{ width: "190mm", gap: "9mm", padding: "0" }}>
              {pair.map((s) => (
                <PaymentSlip key={s.registrationId} slip={s} />
              ))}
            </div>
          ))}
        {what === "forms" && forms.map((f) => <FilledRegistrationForm key={f.registrationId} form={f} />)}
        {what === "list" && count > 0 && (
          <RegistrationList
            rows={list}
            title={event.title}
            offline={offline}
            batch={batch}
            note={[
              listOpts.paymentMethod ? `paid by ${listOpts.paymentMethod}` : null,
              listOpts.status ? LIST_STATUSES[listOpts.status].toLowerCase() : null,
              listOpts.q ? `search “${listOpts.q}”` : null,
              listOpts.sort && listOpts.sort !== "entry" ? `sorted by ${LIST_SORTS[listOpts.sort].charAt(0).toLowerCase()}${LIST_SORTS[listOpts.sort].slice(1)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        )}
        {/* One row per person (breakfast, lunch, dinner: cut the strip and hand it over),
            then the kit tokens on their own sheets (lib/events/tokens.ts tokenSheetLayout). */}
        {what === "tokens" &&
          chunk(tokenLayout.mealRows, MEAL_ROWS_PER_SHEET).map((rows, i) => (
            <div key={`meals-${i}`} className="sheet bg-white shadow-md" style={TOKEN_SHEET}>
              {rows.flatMap((row, r) =>
                row.map((t, c) => (t ? <EventTokenTile key={t.id} token={t} /> : <div key={`empty-${i}-${r}-${c}`} aria-hidden="true" />))
              )}
            </div>
          ))}
        {what === "tokens" &&
          chunk(tokenLayout.kits, 21).map((page, i) => (
            <div key={`kits-${i}`} className="sheet bg-white shadow-md" style={TOKEN_SHEET}>
              {page.map((t) => (
                <EventTokenTile key={t.id} token={t} />
              ))}
            </div>
          ))}
      </div>
    </div>
  );
}

const dhaka = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });

/** Money in the list: 0 is "৳0" here, not "Free". */
const taka = (n: number) => (n === 0 ? "৳0" : formatTaka(n));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The committee's register of entries: one row per registration, totals at the end. */
function RegistrationList({ rows, title, offline, batch, note }: { rows: RegistrationListRow[]; title: string; offline: boolean; batch: number | null; note?: string }) {
  const people = rows.reduce((n, r) => n + r.headCount, 0);
  const fees = rows.reduce((n, r) => n + r.totalFee + r.donation, 0);
  const cash = rows.filter((r) => r.paymentMethod === "Cash").reduce((n, r) => n + r.totalFee + r.donation, 0);
  const th = "border border-slate-400 px-1.5 py-1 text-left font-bold bg-slate-100";
  const td = "border border-slate-300 px-1.5 py-1 align-top";
  return (
    <div className="sheet bg-white shadow-md p-6 print:p-0" style={{ width: "277mm" }}>
      <div className="flex items-end justify-between border-b-2 border-emerald-900 pb-2 mb-3">
        <div>
          <p className="text-base font-black text-emerald-900">
            {offline ? "Paper form entries" : "Registration list"}
            {batch ? ` · SSC ${batch}` : ""}
          </p>
          <p className="text-[11px] text-slate-600">{title} · প্রাক্তন সবুজিয়ান পরিষদ</p>
          {note && <p className="text-[11px] font-semibold text-slate-700">{note.charAt(0).toUpperCase() + note.slice(1)}</p>}
        </div>
        <p className="text-[10px] text-slate-500 text-right">
          Printed {dhaka(new Date().toISOString())}
          <br />
          {plural(rows.length, "registration")} · {plural(people, "person").replace("persons", "people")} · {taka(fees)}
        </p>
      </div>
      <table className="reg-list w-full border-collapse text-[9.5px] leading-tight">
        <thead>
          <tr>
            <th className={th}>#</th>
            {offline && <th className={th}>Form no.</th>}
            {offline && <th className={th}>Receipt</th>}
            <th className={th}>Slip</th>
            <th className={th} style={{ width: "15mm" }}>Photo</th>
            <th className={th}>Name</th>
            <th className={th}>Batch</th>
            <th className={th}>Mobile</th>
            <th className={`${th} text-right`}>People</th>
            <th className={`${th} text-right`}>Amount</th>
            <th className={th}>Paid by</th>
            <th className={th}>{offline ? "Entered by" : "Confirmed by"}</th>
            <th className={th}>Date</th>
            <th className={th} style={{ width: "18mm" }}>Checked</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.registrationId}>
              <td className={td}>{i + 1}</td>
              {offline && <td className={td}>{r.formNo ?? "—"}</td>}
              {offline && <td className={td}>{r.receiptNo ?? "—"}</td>}
              <td className={`${td} font-mono`}>{r.slipNo}</td>
              <td className={`${td} p-0.5`}>
                {/* Passport-size, so whoever checks the door can compare the face. Eager: the
                    printer only gets images that have loaded. */}
                {r.photoUrl ? (
                  <img src={r.photoUrl} alt={`Photo of ${r.name}`} loading="eager" decoding="sync" className="block object-cover border border-slate-300" style={{ width: "13mm", height: "16mm" }} />
                ) : (
                  <span className="flex items-center justify-center text-center text-[7px] text-slate-400 border border-dashed border-slate-300" style={{ width: "13mm", height: "16mm" }}>
                    No photo
                  </span>
                )}
              </td>
              <td className={td}>
                <span className="font-bold">{r.name}</span>
                {r.email && <span className="block text-slate-500">{r.email}</span>}
              </td>
              <td className={td}>{r.batch ?? "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{r.phone || "—"}</td>
              <td className={`${td} text-right`}>{r.headCount}</td>
              <td className={`${td} text-right whitespace-nowrap`}>{taka(r.totalFee + r.donation)}</td>
              <td className={td}>
                {r.paymentMethod ?? "—"}
                {r.transactionId && <span className="block font-mono text-slate-500">{r.transactionId}</span>}
              </td>
              <td className={`${td} break-all`}>{r.enteredBy ?? "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{dhaka(r.createdAt)}</td>
              <td className={td} />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold bg-amber-50">
            <td className={td} colSpan={offline ? 8 : 6}>
              Total: {plural(rows.length, "registration")}
            </td>
            <td className={`${td} text-right`}>{people}</td>
            <td className={`${td} text-right whitespace-nowrap`}>{taka(fees)}</td>
            <td className={td} colSpan={4}>
              Cash {taka(cash)} · Bangla QR / other {taka(fees - cash)}
            </td>
          </tr>
        </tfoot>
      </table>
      <div className="grid grid-cols-2 gap-16 mt-10 text-[10px] text-slate-600">
        <div className="border-t border-slate-500 pt-1">Checked by (name and signature)</div>
        <div className="border-t border-slate-500 pt-1">Treasurer (signature and date)</div>
      </div>
    </div>
  );
}
