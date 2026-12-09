import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { AwardIcon } from '@/components/icons';
import { Card, EmptyState, PageHeader, StatTile } from '@/components/ui';
import { bnDigits, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';

type Row = {
    name: string;
    name_bn: string | null;
    batch: number | null;
    group: string | null;
    count: number;
    badge: { bn: string } | null;
};
type Props = {
    year: Row[];
    allTime: Row[];
    thisYear: number;
    totalDonations: number;
    donationsYear: number;
};

export default function Leaderboard({
    year,
    allTime,
    thisYear,
    totalDonations,
    donationsYear,
}: Props) {
    const [tab, setTab] = useState<'year' | 'all'>('year');
    const rows = tab === 'year' ? year : allTime;

    return (
        <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
            <Head title="শীর্ষ রক্তদাতা" />
            <PageHeader
                width="max-w-2xl"
                title="শীর্ষ রক্তদাতা"
                en="Top donors — only those who chose to be listed"
            />
            <div className="mb-5 grid grid-cols-2 gap-3">
                <StatTile
                    label={`${bnDigits(thisYear)} সালে রক্তদান`}
                    en={`Donations in ${thisYear}`}
                    value={bnDigits(donationsYear)}
                    tone="blood"
                />
                <StatTile
                    label="মোট রক্তদান"
                    en="All donations"
                    value={bnDigits(totalDonations)}
                />
            </div>
            <div
                role="tablist"
                className="mb-4 grid grid-cols-2 gap-1 rounded-control bg-white p-1"
            >
                {(
                    [
                        ['year', `${bnDigits(thisYear)} সাল`],
                        ['all', 'সব সময়'],
                    ] as const
                ).map(([k, l]) => (
                    <button
                        key={k}
                        role="tab"
                        aria-selected={tab === k}
                        onClick={() => setTab(k)}
                        className={cn(
                            'h-10 rounded-control text-sm font-semibold',
                            tab === k
                                ? 'bg-forest-900 text-white'
                                : 'text-muted',
                        )}
                    >
                        {l}
                    </button>
                ))}
            </div>
            {rows.length === 0 ? (
                <EmptyState icon={<AwardIcon />} title="এখনো কেউ নেই">
                    <Link href="/join" className="underline">
                        রক্তদাতা হোন
                    </Link>
                </EmptyState>
            ) : (
                <Card>
                    <ol className="divide-y divide-line">
                        {rows.map((r, i) => (
                            <li
                                key={i}
                                className="flex items-center gap-3 px-4 py-3"
                            >
                                <span
                                    className={cn(
                                        'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                                        i < 3
                                            ? 'bg-amber-brand text-forest-900'
                                            : 'bg-paper text-muted',
                                    )}
                                >
                                    {bnDigits(i + 1)}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="truncate font-semibold">
                                        {r.name_bn || r.name}
                                    </div>
                                    <div className="text-xs text-muted">
                                        {r.batch && (
                                            <>এসএসসি {bnDigits(r.batch)} · </>
                                        )}
                                        {r.group && groupLabel(r.group)}
                                        {r.badge && <> · {r.badge.bn}</>}
                                    </div>
                                </div>
                                <span className="text-xl font-bold text-blood-600 tabular-nums">
                                    {bnDigits(r.count)}
                                </span>
                            </li>
                        ))}
                    </ol>
                </Card>
            )}
        </div>
    );
}
