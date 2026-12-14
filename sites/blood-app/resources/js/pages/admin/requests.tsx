import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { FilterTabs, SmallBtn, Table, act } from '@/components/admin';
import { GroupBadge } from '@/components/blood';
import { StatusPill } from '@/components/cards';
import { Pager } from '@/components/cards';
import { Input, PageHeader } from '@/components/ui';
import {
    COMPONENTS,
    REPORT_REASONS,
    URGENCIES,
    bnDigits,
    telHref,
} from '@/lib/blood';
import type { Paginated, RequestCard } from '@/types';

type Row = RequestCard & {
    contact_name: string;
    contact_phone: string;
    patient_name: string | null;
    relationship: string | null;
    alt_phone: string | null;
    reports: { reason: string; note: string | null; at: string }[];
    notified: number;
    texted: number;
    escalation_level: number;
    created_at: string;
};
type Props = {
    filters: { status: string; q: string };
    reportedCount: number;
    requests: Paginated<Row>;
};

const REASON = Object.fromEntries(REPORT_REASONS.map(([k, bn]) => [k, bn]));

export default function AdminRequests({
    filters,
    reportedCount,
    requests,
}: Props) {
    const [q, setQ] = useState(filters.q);
    const go = (next: Partial<Props['filters']>) =>
        router.get(
            '/admin/requests',
            { ...filters, q, ...next },
            { preserveState: true, preserveScroll: true, replace: true },
        );

    return (
        <>
            <Head title="অনুরোধ · অ্যাডমিন" />
            <PageHeader
                plain
                title="অনুরোধ"
                en={`Requests · ${requests.total}`}
            />
            <div className="mb-4 flex flex-wrap gap-2">
                <FilterTabs
                    value={filters.status}
                    onChange={(status) => go({ status })}
                    options={[
                        ['active', 'খোলা'],
                        [
                            'reported',
                            `রিপোর্ট${reportedCount ? ` (${bnDigits(reportedCount)})` : ''}`,
                        ],
                        ['fulfilled', 'পেয়েছেন'],
                        ['expired', 'মেয়াদ শেষ'],
                        ['closed', 'বন্ধ'],
                        ['cancelled', 'বাতিল'],
                        ['all', 'সব'],
                    ]}
                />
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        go({ q });
                    }}
                    className="min-w-48 flex-1"
                >
                    <Input
                        type="search"
                        className="h-11"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="EXB-কোড, হাসপাতাল, ফোন…"
                        aria-label="Search"
                    />
                </form>
            </div>
            <Table
                head={['গ্রুপ', 'হাসপাতাল', 'যোগাযোগ', 'তারিখ', 'জানানো', 'অবস্থা', '']}
            >
                {requests.data.map((r) => {
                    const active =
                        r.status === 'open' || r.status === 'matched';
                    return (
                        <tr key={r.code} className="align-top">
                            <td className="px-3 py-2.5">
                                <GroupBadge group={r.group} size="sm" />
                                <div className="text-xs font-normal text-muted">
                                    {bnDigits(r.units_received)}/
                                    {bnDigits(r.units)}
                                </div>
                            </td>
                            <td className="px-3 py-2.5">
                                <Link
                                    href={`/r/${r.code}`}
                                    className="font-semibold hover:underline"
                                >
                                    {r.hospital}
                                </Link>
                                <div className="text-xs text-muted">
                                    {r.district_name} · {r.ref}
                                    {r.targeted && ' · ১ জন'}
                                </div>
                                <div className="text-xs text-muted">
                                    {COMPONENTS[r.component][0]} ·{' '}
                                    {URGENCIES[r.urgency][0]}
                                    {r.patient_name &&
                                        ` · রোগী: ${r.patient_name}`}
                                </div>
                                {r.reports.length > 0 && (
                                    <div className="mt-1.5 rounded-control bg-blood-50 px-2 py-1.5 text-xs text-blood-700">
                                        <b>
                                            {bnDigits(r.reports.length)}টি
                                            রিপোর্ট
                                        </b>
                                        {r.reports.slice(0, 3).map((x, i) => (
                                            <div key={i}>
                                                {REASON[x.reason] ?? x.reason}
                                                {x.note && `: ${x.note}`} ·{' '}
                                                {x.at}
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            className="mt-1 font-semibold underline"
                                            onClick={() =>
                                                act(
                                                    `/admin/requests/${r.code}`,
                                                    {
                                                        action: 'resolve_reports',
                                                    },
                                                    'রিপোর্টগুলো দেখা হয়েছে বলে চিহ্নিত করবেন?',
                                                )
                                            }
                                        >
                                            দেখা হয়েছে
                                        </button>
                                    </div>
                                )}
                            </td>
                            <td className="px-3 py-2.5">
                                {r.contact_name}
                                <a
                                    href={telHref(r.contact_phone)}
                                    className="block text-xs text-forest-700 tabular-nums"
                                >
                                    {r.contact_phone}
                                </a>
                                {r.relationship && (
                                    <div className="text-xs text-muted">
                                        {r.relationship}
                                    </div>
                                )}
                                {r.alt_phone && (
                                    <a
                                        href={telHref(r.alt_phone)}
                                        className="block text-xs text-forest-700 tabular-nums"
                                    >
                                        {r.alt_phone}
                                    </a>
                                )}
                            </td>
                            <td className="px-3 py-2.5 text-xs">
                                {r.needed_by_label}
                                <div className="text-muted">{r.created_at}</div>
                            </td>
                            <td className="px-3 py-2.5 text-xs tabular-nums">
                                {r.notified} / {r.responders} হ্যাঁ
                                {r.escalation_level > 0 && (
                                    <div className="text-muted">
                                        ধাপ {r.escalation_level}
                                    </div>
                                )}
                            </td>
                            <td className="px-3 py-2.5">
                                <StatusPill status={r.status} />
                            </td>
                            <td className="px-3 py-2.5">
                                <div className="flex flex-wrap gap-1">
                                    {active ? (
                                        <>
                                            <SmallBtn
                                                onClick={() =>
                                                    act(
                                                        `/admin/requests/${r.code}`,
                                                        {
                                                            action: 'notify_more',
                                                        },
                                                        'আরও দাতাদের এসএমএস পাঠাবেন?',
                                                    )
                                                }
                                            >
                                                + দাতা
                                            </SmallBtn>
                                            <SmallBtn
                                                onClick={() =>
                                                    act(
                                                        `/admin/requests/${r.code}`,
                                                        { action: 'fulfilled' },
                                                    )
                                                }
                                            >
                                                পেয়েছেন
                                            </SmallBtn>
                                            <SmallBtn
                                                className="text-blood-600"
                                                onClick={() =>
                                                    act(
                                                        `/admin/requests/${r.code}`,
                                                        { action: 'closed' },
                                                        'বন্ধ করবেন?',
                                                    )
                                                }
                                            >
                                                বন্ধ
                                            </SmallBtn>
                                        </>
                                    ) : (
                                        <SmallBtn
                                            onClick={() =>
                                                act(
                                                    `/admin/requests/${r.code}`,
                                                    { action: 'reopen' },
                                                )
                                            }
                                        >
                                            আবার খুলুন
                                        </SmallBtn>
                                    )}
                                </div>
                            </td>
                        </tr>
                    );
                })}
            </Table>
            <Pager
                prev={requests.prev_page_url}
                next={requests.next_page_url}
                current={requests.current_page}
                last={requests.last_page}
            />
        </>
    );
}
