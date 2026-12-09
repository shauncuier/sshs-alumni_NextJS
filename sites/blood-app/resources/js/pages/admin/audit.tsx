import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { FilterTabs, Table } from '@/components/admin';
import { Pager } from '@/components/cards';
import { Input, PageHeader, Pill } from '@/components/ui';
import type { Paginated } from '@/types';

type Entry = {
    id: number;
    who: string | null;
    phone: string | null;
    role: string | null;
    action: string;
    subject: string | null;
    details: Record<string, unknown> | null;
    result: string;
    device: string | null;
    ip: string | null;
    at: string;
};
type Filters = {
    kind: string | null;
    errors: boolean;
    q: string;
    day: string | null;
};

/** Plain words for each action key; unknown keys show as they are. */
const LABELS: Record<string, string> = {
    'login.code': 'সাইন ইন কোড চাওয়া · Asked for SMS code',
    'login.verify': 'কোড দিয়ে সাইন ইন · Signed in with code',
    'login.email': 'ইমেইল লিংক চাওয়া · Asked for email link',
    'login.link': 'ইমেইল লিংকে সাইন ইন · Signed in by email link',
    'legacy.manage': 'পুরনো লিংকে সাইন ইন · Signed in by old link',
    logout: 'সাইন আউট · Signed out',
    'join.store': 'রক্তদাতা হিসেবে যোগ · Joined as donor',
    'requests.store': 'অনুরোধ ফর্ম পাঠানো · Filled request form',
    'requests.confirm': 'অনুরোধ নিশ্চিত · Confirmed request',
    'requests.cancel-pending': 'অনুরোধ বাতিল (পাঠানোর আগে) · Dropped request draft',
    'requests.show': 'SMS/ইমেইল লিংক খোলা · Opened request link',
    'requests.respond': 'অনুরোধে সাড়া · Answered a request',
    'requests.received': 'ব্যাগ পাওয়া চিহ্নিত · Marked bags received',
    'requests.close': 'অনুরোধ বন্ধ · Closed request',
    'requests.confirm-donor': 'দাতার রক্তদান নিশ্চিত · Confirmed donor gave',
    'me.status': 'অবস্থা বদল · Changed availability',
    'me.profile': 'প্রোফাইল বদল · Edited profile',
    'me.donations.store': 'রক্তদান যোগ · Added donation',
    'me.donations.destroy': 'রক্তদান মুছে ফেলা · Removed donation',
    'camps.register': 'ক্যাম্পে নাম লেখানো · Registered for camp',
    'camps.cancel': 'ক্যাম্প বাতিল · Cancelled camp place',
};

function Details({ d }: { d: Record<string, unknown> | null }) {
    if (!d) return null;
    return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 text-xs">
            {Object.entries(d).map(([k, v]) => (
                <div key={k} className="contents">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-mono break-all">
                        {typeof v === 'string' ? v : JSON.stringify(v)}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export default function Audit({
    entries,
    filters,
}: {
    entries: Paginated<Entry>;
    filters: Filters;
}) {
    const [q, setQ] = useState(filters.q);
    const go = (next: Partial<Filters>) =>
        router.get('/admin/audit', { ...filters, q, ...next } as never, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    return (
        <>
            <Head title="লগ · অ্যাডমিন" />
            <PageHeader
                plain
                title="অডিট লগ"
                en={`Everything everyone did · ${entries.total}`}
            />
            <div className="mb-4 flex flex-wrap gap-2">
                <FilterTabs
                    value={filters.kind ?? 'all'}
                    onChange={(kind) =>
                        go({ kind: kind === 'all' ? null : kind })
                    }
                    options={[
                        ['all', 'সব'],
                        ['login', 'সাইন ইন/আউট'],
                        ['requests', 'অনুরোধ'],
                        ['profile', 'প্রোফাইল'],
                        ['camps', 'ক্যাম্প'],
                        ['admin', 'অ্যাডমিন'],
                    ]}
                />
                <label className="flex h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-sm">
                    <input
                        type="checkbox"
                        checked={filters.errors}
                        onChange={(e) => go({ errors: e.target.checked })}
                    />
                    শুধু ব্যর্থ <small lang="en">Failed only</small>
                </label>
                <Input
                    type="date"
                    className="h-11 w-40"
                    value={filters.day ?? ''}
                    onChange={(e) => go({ day: e.target.value || null })}
                    aria-label="Day"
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
                        placeholder="নাম, ফোন, কাজ…"
                        aria-label="Search"
                    />
                </form>
            </div>
            <Table head={['সময়', 'কে', 'কাজ', 'ফল', 'ডিভাইস', 'বিস্তারিত']}>
                {entries.data.map((a) => (
                    <tr key={a.id} className="align-top">
                        <td className="px-3 py-2 text-xs whitespace-nowrap">
                            {a.at}
                        </td>
                        <td className="px-3 py-2 text-xs">
                            <div className="font-semibold">
                                {a.who ?? 'অতিথি · Guest'}
                                {a.role && a.role !== 'user' && (
                                    <Pill className="ml-1 bg-amber-soft">
                                        {a.role}
                                    </Pill>
                                )}
                            </div>
                            {a.phone && (
                                <div className="font-mono text-muted">
                                    {a.phone}
                                </div>
                            )}
                        </td>
                        <td className="px-3 py-2 text-xs">
                            <div>{LABELS[a.action] ?? a.action}</div>
                            <div className="font-mono text-xs text-muted">
                                {a.action}
                                {a.subject && <> · {a.subject}</>}
                            </div>
                        </td>
                        <td className="px-3 py-2 text-xs">
                            {a.result === 'error' ? (
                                <Pill className="bg-blood-50 text-blood-700">
                                    ব্যর্থ
                                </Pill>
                            ) : (
                                <Pill className="bg-forest-50 text-forest-700">
                                    ঠিক
                                </Pill>
                            )}
                        </td>
                        <td className="px-3 py-2 text-xs whitespace-nowrap">
                            {a.device}
                            {a.ip && (
                                <div
                                    className="font-mono text-xs text-muted"
                                    title="IP hash (same value = same network)"
                                >
                                    IP {a.ip}
                                </div>
                            )}
                        </td>
                        <td className="max-w-80 min-w-56 px-3 py-2">
                            <Details d={a.details} />
                        </td>
                    </tr>
                ))}
            </Table>
            <Pager
                prev={entries.prev_page_url}
                next={entries.next_page_url}
                current={entries.current_page}
                last={entries.last_page}
            />
        </>
    );
}
