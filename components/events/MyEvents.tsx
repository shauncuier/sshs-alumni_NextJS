"use client";

import { eventDateShort } from "@/lib/events/date-label";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { MemberRegistration } from "@/lib/events/types";
import { formatTaka } from "@/lib/events/pricing";
import ChangeTshirtSize from "@/components/events/ChangeTshirtSize";

const STATUS_TEXT: Record<MemberRegistration["status"], string> = {
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  CANCELLED: "Cancelled",
  PENDING_PAYMENT: "", // Handled separately based on isMembershipEvent
};

function getStatusText(registration: MemberRegistration): string {
  if (registration.status === "PENDING_PAYMENT") {
    return registration.isMembershipEvent
      ? "Pending — payment and membership under review"
      : "Pending — payment under review";
  }
  return STATUS_TEXT[registration.status];
}

export default function MyEvents() {
  const [registrations, setRegistrations] = useState<MemberRegistration[] | null>(null);
  const [openTicket, setOpenTicket] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me/registrations", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { registrations: [] }))
      .then((body) => setRegistrations(body.registrations));
  }, []);

  if (!registrations || registrations.length === 0) return null;
  return (
    <section className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-3">
      <h3 className="font-bold text-sm text-slate-900">My Events</h3>
      <ul className="space-y-3">
        {registrations.map((r) => (
          <li key={r.id} className="text-xs border-t border-slate-100 pt-3 first:border-0 first:pt-0 space-y-1">
            <Link href={`/events/${r.eventSlug}`} className="font-bold text-slate-900 hover:underline">
              {r.eventTitle}
            </Link>
            <div className="text-slate-500">
              {eventDateShort(r.eventDate, r.eventDateTentative)} · {r.headCount} {r.headCount === 1 ? "person" : "people"} · {formatTaka(r.totalFee + r.donationAmount)}
            </div>
            <div
              className={
                r.status === "PENDING_PAYMENT"
                  ? "text-amber-700 font-semibold"
                  : r.status === "CANCELLED"
                    ? "text-rose-700 font-semibold"
                    : "text-emerald-700 font-semibold"
              }
            >
              {getStatusText(r)}
            </div>
            {r.status !== "CANCELLED" && (r.tshirtEditable ? (
              <div>
                <ChangeTshirtSize
                  saveUrl={`/api/me/registrations/${r.id}/tshirt`}
                  name="you"
                  size={r.tshirtSize}
                  onChanged={(tshirtSize) => setRegistrations((list) => list?.map((x) => (x.id === r.id ? { ...x, tshirtSize } : x)) ?? list)}
                />
              </div>
            ) : r.tshirtSize ? (
              <div className="text-slate-600">T-shirt size: <span className="font-bold text-slate-900">{r.tshirtSize}</span></div>
            ) : null)}
            {r.ticket && (
              <button
                type="button"
                onClick={() => setOpenTicket(openTicket === r.id ? null : r.id)}
                className="text-emerald-800 font-bold underline"
              >
                {openTicket === r.id ? "Hide ticket" : "Show ticket"}
              </button>
            )}
            {r.ticket && r.totalFee + r.donationAmount > 0 && (
              <a href={`/slip/${r.id}`} className="ml-3 text-emerald-800 font-bold underline">
                Payment slip
              </a>
            )}
            {r.ticket && openTicket === r.id && (
              <img loading="lazy" decoding="async" src={r.ticket.qrDataUrl} alt={`Ticket for ${r.eventTitle}`} className="w-44 h-44 bg-white border rounded-xl" />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
