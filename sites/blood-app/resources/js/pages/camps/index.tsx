import { Head, Link } from '@inertiajs/react';
import { rowList } from '@/components/cards';
import { MapPinIcon, TentIcon } from '@/components/icons';
import { EmptyState, PageHeader } from '@/components/ui';
import { bnDigits } from '@/lib/blood';

export type CampCard = {
    id: number;
    title: string;
    title_bn: string | null;
    venue: string;
    district_name: string;
    date: string;
    day: string;
    month: string;
    time: string;
    organizer: string | null;
    capacity: number | null;
    registered: number;
    upcoming: boolean;
};

export function CampRow({ c }: { c: CampCard }) {
    return (
        <Link
            href={`/camps/${c.id}`}
            className="flex items-center gap-4 p-4 transition-colors hover:bg-forest-50/60"
        >
            <span
                className={
                    c.upcoming
                        ? 'flex size-16 shrink-0 flex-col items-center justify-center rounded-card bg-forest-900 text-white'
                        : 'flex size-16 shrink-0 flex-col items-center justify-center rounded-card bg-paper text-muted'
                }
            >
                <span className="num text-3xl leading-none font-bold">
                    {bnDigits(c.day)}
                </span>
                <span className="text-xs">{c.month}</span>
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-lg font-semibold text-forest-900">
                    {c.title_bn || c.title}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                    <MapPinIcon className="size-3.5" />{' '}
                    <span className="truncate">
                        {c.venue}, {c.district_name}
                    </span>
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                    {c.time} ·{' '}
                    {c.upcoming
                        ? `${bnDigits(c.registered)}${c.capacity ? `/${bnDigits(c.capacity)}` : ''} জন নিবন্ধিত`
                        : `${bnDigits(c.registered)} জন রক্ত দিয়েছেন`}
                </span>
            </span>
        </Link>
    );
}

export default function Camps({
    upcoming,
    past,
}: {
    upcoming: CampCard[];
    past: CampCard[];
}) {
    return (
        <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
            <Head title="রক্তদান ক্যাম্প" />
            <PageHeader
                width="max-w-3xl"
                title="রক্তদান ক্যাম্প"
                en="Blood donation camps"
            />
            {upcoming.length === 0 ? (
                <EmptyState
                    icon={<TentIcon />}
                    title="শিগগিরই কোনো ক্যাম্প নেই · No camps coming up"
                />
            ) : (
                <div className={rowList}>
                    {upcoming.map((c) => (
                        <CampRow key={c.id} c={c} />
                    ))}
                </div>
            )}
            {past.length > 0 && (
                <section className="mt-10">
                    <h2 className="mb-3 text-lg font-bold text-forest-900">
                        আগের ক্যাম্প{' '}
                        <small lang="en" className="text-sm">
                            Past camps
                        </small>
                    </h2>
                    <div className={rowList}>
                        {past.map((c) => (
                            <CampRow key={c.id} c={c} />
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
