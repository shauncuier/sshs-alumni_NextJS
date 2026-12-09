import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarIcon,
    CheckIcon,
    ClockIcon,
    MapPinIcon,
    PhoneIcon,
    UserIcon,
} from '@/components/icons';
import { Alert, Button, Card, HeroBand, buttonClass } from '@/components/ui';
import { bnDigits, telHref } from '@/lib/blood';
import type { CampCard } from './index';

type Props = {
    camp: CampCard & {
        description: string | null;
        contact_phone: string | null;
    };
    myStatus: string | null;
};

export default function Camp({ camp: c, myStatus }: Props) {
    const user = usePage().props.auth.user;
    const full = !!c.capacity && c.registered >= c.capacity;
    const registered = myStatus === 'registered' || myStatus === 'attended';

    return (
        <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
            <Head title={c.title_bn || c.title} />
            <HeroBand width="max-w-2xl">
                <Link
                    href="/camps"
                    className="mb-3 inline-block text-sm text-white/80 hover:text-white hover:underline"
                >
                    ← সব ক্যাম্প
                </Link>
                <h1 className="text-[1.875rem] leading-tight font-bold md:text-[2.5rem]">
                    {c.title_bn || c.title}
                </h1>
                {c.title_bn && (
                    <p lang="en" className="mt-1 text-white/75">
                        {c.title}
                    </p>
                )}
            </HeroBand>
            <Card className="overflow-hidden">
                <div className="flex flex-col gap-3 p-5">
                    <Row icon={<CalendarIcon />}>{c.date}</Row>
                    <Row icon={<ClockIcon />}>{c.time}</Row>
                    <Row icon={<MapPinIcon />}>
                        {c.venue}, {c.district_name}
                    </Row>
                    <Row icon={<UserIcon />}>
                        {bnDigits(c.registered)}
                        {c.capacity ? ` / ${bnDigits(c.capacity)}` : ''} জন{' '}
                        {c.upcoming ? 'নিবন্ধিত' : 'অংশ নিয়েছেন'}
                    </Row>
                    {c.organizer && (
                        <p className="text-sm text-muted">
                            আয়োজক: {c.organizer}
                        </p>
                    )}
                    {c.description && (
                        <p className="rounded-control bg-paper p-4 text-sm leading-relaxed whitespace-pre-line">
                            {c.description}
                        </p>
                    )}
                    {c.contact_phone && (
                        <a
                            href={telHref(c.contact_phone)}
                            className={buttonClass(
                                'outline',
                                'sm',
                                'self-start',
                            )}
                        >
                            <PhoneIcon className="size-4" /> {c.contact_phone}
                        </a>
                    )}
                </div>
            </Card>
            {c.upcoming && (
                <div className="mt-5">
                    {registered ? (
                        <Alert
                            tone="success"
                            className="flex flex-wrap items-center gap-3"
                        >
                            <CheckIcon className="size-5" />{' '}
                            <span className="flex-1">
                                আপনি নিবন্ধিত। আগের দিন এসএমএস পাবেন।
                            </span>
                            <button
                                type="button"
                                className="text-sm font-semibold underline"
                                onClick={() =>
                                    router.post(
                                        `/camps/${c.id}/cancel`,
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                বাতিল
                            </button>
                        </Alert>
                    ) : full ? (
                        <Alert tone="warning">
                            সিট পূর্ণ · The camp is full.
                        </Alert>
                    ) : user ? (
                        <Button
                            size="lg"
                            className="w-full"
                            onClick={() =>
                                router.post(
                                    `/camps/${c.id}/register`,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            নিবন্ধন করুন · Register
                        </Button>
                    ) : (
                        <Link
                            href="/login"
                            className={buttonClass('primary', 'lg', 'w-full')}
                        >
                            সাইন ইন করে নিবন্ধন করুন
                        </Link>
                    )}
                </div>
            )}
        </div>
    );
}

function Row({
    icon,
    children,
}: {
    icon: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div className="flex items-center gap-3 font-medium">
            <span className="text-forest-600 [&_svg]:size-5">{icon}</span>
            {children}
        </div>
    );
}
