import { Head, Link, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { DistrictSelect } from '@/components/blood';
import { DonorRow, Pager, rowList } from '@/components/cards';
import { DropPlusIcon, SearchIcon, UserIcon } from '@/components/icons';
import { EmptyState, Input, PageHeader, buttonClass } from '@/components/ui';
import { GROUPS, bnDigits, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { DivisionOption, DonorCard, Paginated } from '@/types';

type Props = {
    filters: {
        group: string | null;
        district: string | null;
        q: string;
        ready: boolean;
    };
    donors: Paginated<DonorCard>;
    readyCount: number | null;
    compatible: string[] | null;
    districts: DivisionOption[];
};

export default function Donors({
    filters,
    donors,
    readyCount,
    compatible,
    districts,
}: Props) {
    const [q, setQ] = useState(filters.q);
    const first = useRef(true);

    function go(next: Partial<Props['filters']>) {
        const params = { ...filters, q, ...next };
        router.get(
            '/donors',
            {
                group: params.group || undefined,
                district: params.district || undefined,
                q: params.q || undefined,
                ready: params.ready ? 1 : undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['filters', 'donors', 'readyCount', 'compatible'],
            },
        );
    }

    // Search as you type, after a short pause.
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const t = setTimeout(() => go({ q }), 350);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    const requestHref = `/requests/new?group=${encodeURIComponent(filters.group ?? '')}${filters.district ? `&district=${filters.district}` : ''}`;

    return (
        <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
            <Head title="রক্তদাতা খুঁজুন" />
            <PageHeader
                title="রক্তদাতা খুঁজুন"
                en="Find a donor — phone numbers are never shown"
            />

            <div className="sticky top-16 z-30 -mx-4 bg-paper/95 px-4 pt-1 pb-3 backdrop-blur">
                <div className="mb-2 text-xs font-medium text-muted">
                    রোগীর গ্রুপ · Patient's group
                </div>
                <div
                    className="flex gap-1.5 overflow-x-auto pb-1"
                    role="tablist"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={!filters.group}
                        onClick={() => go({ group: null })}
                        className={cn(
                            'h-11 shrink-0 rounded-tag border-2 border-t-4 px-4 text-sm font-semibold transition-colors',
                            !filters.group
                                ? 'border-forest-900 bg-forest-900 text-white'
                                : 'border-line bg-white text-ink',
                        )}
                    >
                        সব
                    </button>
                    {GROUPS.map((g) => (
                        <button
                            key={g}
                            type="button"
                            role="tab"
                            aria-selected={filters.group === g}
                            onClick={() => go({ group: g })}
                            className={cn(
                                'h-11 min-w-12 shrink-0 rounded-tag border-2 border-t-4 px-3 font-display text-lg font-bold tabular-nums transition-colors',
                                filters.group === g
                                    ? 'border-blood-600 bg-blood-600 text-white'
                                    : 'border-line bg-white text-forest-900 hover:border-blood-500',
                            )}
                        >
                            {groupLabel(g)}
                        </button>
                    ))}
                </div>
                <div className="mt-2 grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_14rem_auto]">
                    <div className="relative">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
                        <Input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="নাম, ব্যাচ (যেমন ২০১০) বা এলাকা…"
                            aria-label="Search by name, batch or area"
                            className="h-11 pl-11"
                        />
                    </div>
                    <DistrictSelect
                        districts={districts}
                        value={filters.district ?? ''}
                        onChange={(d) => go({ district: d || null })}
                        allLabel="সব জেলা / All districts"
                        aria-label="District"
                        className="col-span-2 h-11 sm:col-span-1"
                    />
                    <label className="col-span-2 flex h-11 cursor-pointer items-center gap-2 rounded-control border border-line bg-white px-3 text-sm font-medium sm:col-span-1">
                        <input
                            type="checkbox"
                            checked={filters.ready}
                            onChange={(e) => go({ ready: e.target.checked })}
                            className="size-4 accent-blood-600"
                        />
                        শুধু প্রস্তুত
                    </label>
                </div>
            </div>

            {filters.group && compatible && (
                <p className="mt-2 text-sm text-muted">
                    {groupLabel(filters.group)} রোগী রক্ত নিতে পারেন:{' '}
                    <b className="text-ink">
                        {compatible.map(groupLabel).join(', ')}
                    </b>
                </p>
            )}

            {filters.group && (readyCount ?? 0) > 0 && (
                <Link
                    href={requestHref}
                    className="mt-4 flex items-center gap-3 rounded-card bg-blood-600 p-4 text-white transition hover:bg-blood-700"
                >
                    <DropPlusIcon className="size-7 shrink-0" />
                    <span className="flex-1">
                        <span className="block font-semibold">
                            সবাইকে একসাথে অনুরোধ পাঠান
                        </span>
                        <span className="text-sm text-white/85">
                            {bnDigits(readyCount ?? 0)} জন প্রস্তুত দাতা এসএমএস পাবেন
                            · Text all ready donors
                        </span>
                    </span>
                    <span
                        className={buttonClass(
                            'amber',
                            'sm',
                            'hidden sm:inline-flex',
                        )}
                    >
                        অনুরোধ →
                    </span>
                </Link>
            )}

            <div className="mt-4 mb-3 text-sm text-muted">
                {bnDigits(donors.total)} জন রক্তদাতা{' '}
                <span lang="en">· {donors.total} donors</span>
            </div>

            {donors.data.length === 0 ? (
                <EmptyState
                    icon={<UserIcon />}
                    title="কাউকে পাওয়া যায়নি · No donors found"
                >
                    অন্য জেলা বেছে নিন বা খোঁজ মুছে দিন। দরকার হলে{' '}
                    <Link
                        href={requestHref}
                        className="font-semibold text-blood-600 underline"
                    >
                        অনুরোধ পাঠান
                    </Link>
                    , আশেপাশের জেলার দাতাদেরও জানানো হবে।
                </EmptyState>
            ) : (
                <ul className={rowList}>
                    {donors.data.map((d) => (
                        <DonorRow
                            key={d.id}
                            d={d}
                            patientGroup={filters.group}
                        />
                    ))}
                </ul>
            )}
            <Pager
                prev={donors.prev_page_url}
                next={donors.next_page_url}
                current={donors.current_page}
                last={donors.last_page}
            />
        </div>
    );
}
