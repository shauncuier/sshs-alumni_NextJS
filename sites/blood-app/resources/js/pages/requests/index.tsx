import { Head, Link, router } from '@inertiajs/react';
import { DistrictSelect } from '@/components/blood';
import { RequestCard, rowList } from '@/components/cards';
import { DropPlusIcon, ListIcon } from '@/components/icons';
import { ButtonLink, EmptyState, PageHeader } from '@/components/ui';
import type { DivisionOption, RequestCard as Req } from '@/types';

type Props = {
    filters: { district: string | null };
    active: Req[];
    recent: Req[];
    districts: DivisionOption[];
};

export default function Requests({
    filters,
    active,
    recent,
    districts,
}: Props) {
    return (
        <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
            <Head title="রক্তের অনুরোধ" />
            <PageHeader
                title="রক্তের অনুরোধ"
                en="Blood requests — tap one to help"
            >
                <ButtonLink href="/requests/new" variant="outline">
                    <DropPlusIcon className="size-5" /> নতুন অনুরোধ
                </ButtonLink>
            </PageHeader>
            <p className="-mt-3 mb-4 text-sm text-muted">
                আগে অনুরোধ পাঠিয়েছেন?{' '}
                <Link
                    href="/track"
                    className="font-semibold text-forest-700 underline"
                >
                    রেফারেন্স দিয়ে খুঁজুন
                </Link>{' '}
                <small lang="en">Track yours</small>
            </p>

            <DistrictSelect
                districts={districts}
                value={filters.district ?? ''}
                onChange={(d) =>
                    router.get('/requests', d ? { district: d } : {}, {
                        preserveScroll: true,
                        preserveState: true,
                        replace: true,
                    })
                }
                allLabel="সব জেলা / All districts"
                aria-label="District"
                className="mb-5 sm:max-w-xs"
            />

            {active.length === 0 ? (
                <EmptyState
                    icon={<ListIcon />}
                    title="এখন কোনো খোলা অনুরোধ নেই · No open requests"
                >
                    কারো রক্ত দরকার হলে এখানে দেখা যাবে।
                </EmptyState>
            ) : (
                <div className={rowList}>
                    {active.map((r) => (
                        <RequestCard key={r.code} r={r} />
                    ))}
                </div>
            )}

            {recent.length > 0 && (
                <section className="mt-10">
                    <h2 className="mb-3 text-lg font-bold text-forest-900">
                        সম্প্রতি রক্ত পেয়েছেন{' '}
                        <small lang="en" className="text-sm">
                            Recently helped
                        </small>
                    </h2>
                    <div className={rowList}>
                        {recent.map((r) => (
                            <RequestCard key={r.code} r={r} />
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
