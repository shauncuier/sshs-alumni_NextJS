import { Head, router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { DistrictSelect } from '@/components/blood';
import {
    BuildingIcon,
    CheckIcon,
    ClockIcon,
    MapPinIcon,
    PhoneIcon,
    SearchIcon,
} from '@/components/icons';
import {
    Card,
    EmptyState,
    Input,
    PageHeader,
    Pill,
    buttonClass,
} from '@/components/ui';
import { telHref } from '@/lib/blood';
import type { DivisionOption } from '@/types';

type Bank = {
    id: number;
    name: string;
    name_bn: string | null;
    type: string;
    district_name: string;
    address: string | null;
    phones: string[];
    hours: string | null;
    is_24h: boolean;
    map_url: string | null;
    verified: boolean;
};
type Props = {
    banks: Bank[];
    filters: { district: string | null; q: string };
    districts: DivisionOption[];
};

const typeLabel: Record<string, string> = {
    hospital: 'হাসপাতাল',
    blood_bank: 'ব্লাড ব্যাংক',
    organization: 'সংগঠন',
};

export default function Banks({ banks, filters, districts }: Props) {
    const [q, setQ] = useState(filters.q);
    const first = useRef(true);
    const go = (next: Partial<Props['filters']>) => {
        const f = { ...filters, q, ...next };
        router.get(
            '/banks',
            { district: f.district || undefined, q: f.q || undefined },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const t = setTimeout(() => go({ q }), 350);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    return (
        <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
            <Head title="ব্লাড ব্যাংক ও হাসপাতাল" />
            <PageHeader
                title="ব্লাড ব্যাংক ও হাসপাতাল"
                en="Blood banks & hospitals — tap to call"
            />
            <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_16rem]">
                <div className="relative">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
                    <Input
                        type="search"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="নাম বা ঠিকানা…"
                        aria-label="Search"
                        className="pl-11"
                    />
                </div>
                <DistrictSelect
                    districts={districts}
                    value={filters.district ?? ''}
                    onChange={(d) => go({ district: d || null })}
                    allLabel="সব জেলা / All districts"
                    aria-label="District"
                />
            </div>
            {banks.length === 0 ? (
                <EmptyState
                    icon={<BuildingIcon />}
                    title="কিছু পাওয়া যায়নি · Nothing found"
                />
            ) : (
                <div className="grid gap-3 md:grid-cols-2">
                    {banks.map((b) => (
                        <Card key={b.id} className="flex flex-col gap-2 p-4">
                            <div className="flex items-start gap-2">
                                <BuildingIcon className="mt-0.5 size-5 shrink-0 text-forest-600" />
                                <div className="min-w-0 flex-1">
                                    <div className="font-display text-lg leading-snug font-semibold text-forest-900">
                                        {b.name_bn || b.name}
                                    </div>
                                    {b.name_bn && (
                                        <div
                                            lang="en"
                                            className="text-xs text-muted"
                                        >
                                            {b.name}
                                        </div>
                                    )}
                                </div>
                                {b.verified && (
                                    <Pill
                                        className="bg-forest-50 text-forest-700"
                                        title="Verified"
                                    >
                                        <CheckIcon className="size-3.5" />
                                        যাচাই করা
                                    </Pill>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                                <span>{typeLabel[b.type] ?? b.type}</span>
                                <span className="inline-flex items-center gap-1">
                                    <MapPinIcon className="size-3.5" />{' '}
                                    {b.address ? `${b.address}, ` : ''}
                                    {b.district_name}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <ClockIcon className="size-3.5" />{' '}
                                    {b.is_24h ? '২৪ ঘণ্টা' : (b.hours ?? '—')}
                                </span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-2">
                                {b.phones.map((ph) => (
                                    <a
                                        key={ph}
                                        href={telHref(ph)}
                                        className={buttonClass(
                                            'secondary',
                                            'sm',
                                        )}
                                    >
                                        <PhoneIcon className="size-4" /> {ph}
                                    </a>
                                ))}
                                {b.map_url && (
                                    <a
                                        href={b.map_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={buttonClass('outline', 'sm')}
                                    >
                                        ম্যাপ
                                    </a>
                                )}
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
