import { Head, Link } from '@inertiajs/react';
import { GroupBadge } from '@/components/blood';
import { PhoneIcon } from '@/components/icons';
import { Card, PageHeader, StatTile } from '@/components/ui';
import { bnDigits, groupLabel, telHref } from '@/lib/blood';
import type { RequestCard } from '@/types';

type Props = {
    kpi: {
        donors: number;
        ready: number;
        pending: number;
        open: number;
        fulfilRate: number | null;
        donationsMonth: number;
        smsToday: number;
        smsCap: number;
        smsMonthParts: number;
        smsMonthCost: number;
    };
    days: {
        date: string;
        label: string;
        requests: number;
        fulfilled: number;
    }[];
    groups: { group: string; n: number; ready: number }[];
    districts: { name: string; n: number }[];
    urgent: (RequestCard & { contact_phone: string; contact_name: string })[];
};

export default function Dashboard({
    kpi,
    days,
    groups,
    districts,
    urgent,
}: Props) {
    const maxDay = Math.max(1, ...days.map((d) => d.requests));
    const maxGroup = Math.max(1, ...groups.map((g) => g.n));
    const maxDistrict = Math.max(1, ...districts.map((d) => d.n));

    return (
        <>
            <Head title="অ্যাডমিন" />
            <PageHeader plain title="ড্যাশবোর্ড" en="Dashboard" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                    label="তালিকাভুক্ত দাতা"
                    en={`${kpi.ready} available now`}
                    value={bnDigits(kpi.donors)}
                />
                <StatTile
                    label="খোলা অনুরোধ"
                    en="Open requests"
                    value={bnDigits(kpi.open)}
                    tone="blood"
                />
                <StatTile
                    label="রক্ত পেয়েছেন (৩০ দিন)"
                    en="Fulfilment rate"
                    value={
                        kpi.fulfilRate === null
                            ? '—'
                            : `${bnDigits(kpi.fulfilRate)}%`
                    }
                />
                <StatTile
                    label="এ মাসে রক্তদান"
                    en="Donations this month"
                    value={bnDigits(kpi.donationsMonth)}
                    tone="amber"
                />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Link href="/admin/donors?show=pending" className="contents">
                    <StatTile
                        label="যাচাই বাকি"
                        en="Pending sign-ups →"
                        value={bnDigits(kpi.pending)}
                        tone={kpi.pending ? 'blood' : 'forest'}
                    />
                </Link>
                <StatTile
                    label="আজ এসএমএস"
                    en={`cap ${kpi.smsCap}`}
                    value={`${bnDigits(kpi.smsToday)}`}
                />
                <StatTile
                    label="এ মাসে এসএমএস পার্ট"
                    en="SMS parts this month"
                    value={bnDigits(kpi.smsMonthParts)}
                />
                <StatTile
                    label="এ মাসের খরচ"
                    en="SMS cost (BDT)"
                    value={`৳${bnDigits(kpi.smsMonthCost)}`}
                />
            </div>

            {urgent.length > 0 && (
                <Card className="mt-5 border-blood-100 p-4">
                    <h2 className="mb-3 font-bold text-blood-700">
                        জরুরি, কেউ সাড়া দেননি{' '}
                        <small lang="en" className="font-normal">
                            Urgent, no donor yet
                        </small>
                    </h2>
                    <ul className="flex flex-col gap-2">
                        {urgent.map((r) => (
                            <li
                                key={r.code}
                                className="flex flex-wrap items-center gap-3 rounded-control bg-blood-50 p-3"
                            >
                                <GroupBadge group={r.group} size="sm" />
                                <Link
                                    href={`/r/${r.code}`}
                                    className="min-w-0 flex-1"
                                >
                                    <div className="truncate font-semibold">
                                        {r.hospital}
                                    </div>
                                    <div className="text-xs text-muted">
                                        {r.district_name} · {r.needed_by_label}{' '}
                                        · {bnDigits(r.units)} ব্যাগ
                                    </div>
                                </Link>
                                <a
                                    href={telHref(r.contact_phone)}
                                    className="inline-flex items-center gap-1 text-sm font-semibold text-forest-800"
                                >
                                    <PhoneIcon className="size-4" />{' '}
                                    {r.contact_name} {r.contact_phone}
                                </a>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}

            <Card className="mt-5 p-4">
                <h2 className="mb-3 font-bold text-forest-900">
                    গত ৩০ দিনের অনুরোধ{' '}
                    <small lang="en" className="font-normal">
                        Requests, last 30 days (dark = fulfilled)
                    </small>
                </h2>
                <div
                    className="flex h-40 items-end gap-[3px]"
                    role="img"
                    aria-label="Requests per day"
                >
                    {days.map((d) => (
                        <div
                            key={d.date}
                            className="group relative flex flex-1 flex-col justify-end"
                            style={{ height: '100%' }}
                            title={`${d.label}: ${d.requests} requests, ${d.fulfilled} fulfilled`}
                        >
                            <div
                                className="flex flex-col justify-end overflow-hidden rounded-t bg-blood-100"
                                style={{
                                    height: `${(d.requests / maxDay) * 100}%`,
                                }}
                            >
                                <div
                                    className="bg-forest-700"
                                    style={{
                                        height: d.requests
                                            ? `${(d.fulfilled / d.requests) * 100}%`
                                            : 0,
                                    }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted">
                    <span>{days[0]?.label}</span>
                    <span>{days[days.length - 1]?.label}</span>
                </div>
            </Card>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <Card className="p-4">
                    <h2 className="mb-3 font-bold text-forest-900">
                        গ্রুপ অনুযায়ী দাতা{' '}
                        <small lang="en" className="font-normal">
                            Donors by group (dark = available)
                        </small>
                    </h2>
                    <ul className="flex flex-col gap-2">
                        {groups.map((g) => (
                            <li
                                key={g.group}
                                className="flex items-center gap-3 text-sm"
                            >
                                <span className="w-9 font-bold text-blood-600">
                                    {groupLabel(g.group)}
                                </span>
                                <span className="relative h-5 flex-1 overflow-hidden rounded bg-paper">
                                    <span
                                        className="absolute inset-y-0 left-0 bg-forest-100"
                                        style={{
                                            width: `${(g.n / maxGroup) * 100}%`,
                                        }}
                                    />
                                    <span
                                        className="absolute inset-y-0 left-0 bg-forest-700"
                                        style={{
                                            width: `${(g.ready / maxGroup) * 100}%`,
                                        }}
                                    />
                                </span>
                                <span className="w-16 text-right text-xs text-muted tabular-nums">
                                    {g.ready}/{g.n}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card className="p-4">
                    <h2 className="mb-3 font-bold text-forest-900">
                        জেলা অনুযায়ী{' '}
                        <small lang="en" className="font-normal">
                            Top districts
                        </small>
                    </h2>
                    <ul className="flex flex-col gap-2">
                        {districts.map((d) => (
                            <li
                                key={d.name}
                                className="flex items-center gap-3 text-sm"
                            >
                                <span className="w-24 truncate">{d.name}</span>
                                <span className="h-5 flex-1 overflow-hidden rounded bg-paper">
                                    <span
                                        className="block h-full bg-amber-brand"
                                        style={{
                                            width: `${(d.n / maxDistrict) * 100}%`,
                                        }}
                                    />
                                </span>
                                <span className="w-10 text-right text-xs text-muted tabular-nums">
                                    {d.n}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </>
    );
}
