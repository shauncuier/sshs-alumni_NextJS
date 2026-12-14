import { Link } from '@inertiajs/react';
import { bnDigits, COMPONENTS } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type {
    DonorCard as Donor,
    RequestCard as Req,
    RequestStatus,
} from '@/types';
import { GroupBadge } from './blood';
import {
    CalendarIcon,
    ChevronRightIcon,
    ClockIcon,
    MapPinIcon,
    UserIcon,
} from './icons';
import { Pill, buttonClass } from './ui';

const statusText: Record<RequestStatus, [string, string, string]> = {
    open: ['খোলা', 'Open', 'bg-blood-50 text-blood-700'],
    matched: ['দাতা পাওয়া গেছে', 'Donor found', 'bg-amber-soft text-[#7a5800]'],
    fulfilled: ['রক্ত পেয়েছেন', 'Fulfilled', 'bg-forest-50 text-forest-700'],
    closed: ['বন্ধ', 'Closed', 'bg-paper text-muted'],
    expired: ['মেয়াদ শেষ', 'Expired', 'bg-paper text-muted'],
    cancelled: ['বাতিল', 'Cancelled', 'bg-paper text-muted'],
};

/** Rows of requests or donors share one ruled panel instead of separate cards. */
export const rowList =
    'divide-y divide-line/70 overflow-hidden rounded-card bg-white shadow-card';

export function StatusPill({ status }: { status: RequestStatus }) {
    const [bn, en, cls] = statusText[status];
    return (
        <Pill className={cls}>
            {bn}{' '}
            <span lang="en" className="font-normal opacity-75">
                {en}
            </span>
        </Pill>
    );
}

export function RequestCard({ r, href }: { r: Req; href?: string }) {
    const live = ['open', 'matched'].includes(r.status);
    return (
        <Link
            href={href ?? `/r/${r.code}`}
            className="group flex min-w-0 items-center gap-4 p-4 transition-colors hover:bg-forest-50/60"
        >
            <GroupBadge group={r.group} muted={!live} />
            <div className="min-w-0 flex-1">
                <div className="truncate font-display text-lg leading-snug font-semibold text-forest-900">
                    {r.hospital}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {r.urgent && (
                        <Pill className="bg-blood-600 text-white">
                            {r.urgency === 'critical' ? 'খুব জরুরি' : 'জরুরি'}
                        </Pill>
                    )}
                    <Pill className="bg-paper text-ink">
                        {bnDigits(r.units)} ব্যাগ
                        {r.component !== 'whole' &&
                            ` ${COMPONENTS[r.component][0]}`}
                    </Pill>
                    {r.status !== 'open' && <StatusPill status={r.status} />}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="size-3.5" aria-hidden />{' '}
                        {r.district_name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <CalendarIcon className="size-3.5" aria-hidden />{' '}
                        {r.needed_by_label}
                    </span>
                    {r.responders > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-forest-700">
                            <UserIcon className="size-3.5" aria-hidden />{' '}
                            {bnDigits(r.responders)} জন রাজি
                        </span>
                    )}
                </div>
            </div>
            <ChevronRightIcon
                className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
                aria-hidden
            />
        </Link>
    );
}

export function DonorRow({
    d,
    patientGroup,
}: {
    d: Donor;
    patientGroup?: string | null;
}) {
    return (
        <li className="flex flex-wrap items-center gap-3.5 p-4 sm:flex-nowrap">
            <GroupBadge group={d.group} muted={!d.ready} />
            <div className="min-w-0 flex-[1_1_10rem]">
                <div className="truncate font-display text-[1.05rem] font-semibold text-forest-900">
                    {d.name_bn || d.name}
                </div>
                {d.name_bn && (
                    <div lang="en" className="truncate text-xs text-muted">
                        {d.name}
                    </div>
                )}
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
                    {d.batch && <span>এসএসসি {bnDigits(d.batch)}</span>}
                    {d.place && (
                        <span className="inline-flex items-center gap-1">
                            <MapPinIcon className="size-3.5" /> {d.place}
                        </span>
                    )}
                    {d.donations > 0 && (
                        <span>{bnDigits(d.donations)} বার দিয়েছেন</span>
                    )}
                </div>
            </div>
            {d.ready ? (
                <Link
                    href={`/requests/new?to=${d.id}${patientGroup ? `&group=${encodeURIComponent(patientGroup)}` : ''}`}
                    className={buttonClass(
                        'outline',
                        'sm',
                        'w-full border-blood-600 text-blood-600 hover:bg-blood-50 sm:w-auto',
                    )}
                >
                    অনুরোধ পাঠান
                </Link>
            ) : (
                <span
                    className={cn(
                        'inline-flex items-center gap-1 rounded-full bg-paper px-2.5 py-1 text-xs text-muted',
                    )}
                >
                    <ClockIcon className="size-3.5" />
                    {d.next_date ? `${d.next_date} থেকে` : 'বিরতিতে'}
                </span>
            )}
        </li>
    );
}

export function Pager({
    prev,
    next,
    current,
    last,
}: {
    prev: string | null;
    next: string | null;
    current: number;
    last: number;
}) {
    if (last <= 1) return null;
    return (
        <nav
            aria-label="Pages"
            className="mt-6 flex items-center justify-center gap-3"
        >
            {prev ? (
                <Link
                    href={prev}
                    preserveScroll={false}
                    className={buttonClass('outline', 'sm')}
                >
                    ← আগের
                </Link>
            ) : (
                <span className={buttonClass('outline', 'sm', 'opacity-40')}>
                    ← আগের
                </span>
            )}
            <span className="text-sm text-muted tabular-nums">
                {bnDigits(current)} / {bnDigits(last)}
            </span>
            {next ? (
                <Link href={next} className={buttonClass('outline', 'sm')}>
                    পরের →
                </Link>
            ) : (
                <span className={buttonClass('outline', 'sm', 'opacity-40')}>
                    পরের →
                </span>
            )}
        </nav>
    );
}
