import { Head, Link, router, usePage, usePoll } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from '@/components/bi';
import { GroupBadge } from '@/components/blood';
import { StatusPill } from '@/components/cards';
import {
    CalendarIcon,
    CheckIcon,
    MapPinIcon,
    PhoneIcon,
    ShieldIcon,
    UserIcon,
} from '@/components/icons';
import { Alert, Button, Card, Pill, buttonClass } from '@/components/ui';
import { bnDigits, groupLabel, telHref } from '@/lib/blood';
import type { RequestCard } from '@/types';

type Responder = {
    id: number;
    name: string;
    batch: number | null;
    group: string | null;
    place: string | null;
    phone: string;
    status: string;
    at: string;
};
type Props = {
    request: RequestCard & {
        note: string | null;
        contact_name: string | null;
        contact_phone: string | null;
        target_name: string | null;
        notified: number;
        escalation_level: number;
        created_at: string;
    };
    viewer: 'owner' | 'donor' | 'public';
    token: string | null;
    myResponse: string | null;
    canOffer: boolean;
    donorGroup: string | null;
    compatible: string[];
    responders: Responder[];
    shareUrl: string;
};

export default function ShowRequest(props: Props) {
    const { request: r, viewer } = props;
    const active = r.status === 'open' || r.status === 'matched';
    usePoll(
        20000,
        { only: ['request', 'responders'] },
        { autoStart: viewer === 'owner' && active },
    );

    return (
        <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
            <Head
                title={`${groupLabel(r.group)} রক্ত দরকার — ${r.district_name}`}
            />

            <Card className="overflow-hidden">
                <div
                    className={
                        active
                            ? 'bg-blood-600 px-5 py-5 text-white'
                            : 'bg-forest-900 px-5 py-5 text-white'
                    }
                >
                    <div className="flex items-center gap-4">
                        <span className="flex h-18 w-16 shrink-0 items-center justify-center rounded-tag border-t-8 border-blood-700 bg-white font-display text-3xl font-bold text-blood-700">
                            {groupLabel(r.group)}
                        </span>
                        <div className="flex-1">
                            <div className="font-display text-2xl leading-tight font-bold">
                                {groupLabel(r.group)} রক্ত দরকার,{' '}
                                {bnDigits(r.units)} ব্যাগ
                            </div>
                            <div lang="en" className="text-sm text-white/80">
                                {r.group} blood needed, {r.units} bag
                                {r.units > 1 ? 's' : ''}
                            </div>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={r.status} />
                        {r.urgent && (
                            <Pill className="bg-blood-600 text-white">
                                জরুরি · Urgent
                            </Pill>
                        )}
                        <span className="text-xs text-muted">কোড {r.code}</span>
                    </div>
                    <Info
                        icon={<MapPinIcon />}
                        bn={r.hospital}
                        en={r.district_name}
                    />
                    <Info
                        icon={<CalendarIcon />}
                        bn={`${r.needed_by_label}-এর মধ্যে`}
                        en={`Needed by ${r.needed_by}`}
                    />
                    {r.units_received > 0 && (
                        <Info
                            icon={<CheckIcon />}
                            bn={`${bnDigits(r.units_received)} / ${bnDigits(r.units)} ব্যাগ পাওয়া গেছে`}
                            en="Bags received"
                        />
                    )}
                    {r.note && (
                        <p className="rounded-control bg-paper px-4 py-3 text-sm">
                            {r.note}
                        </p>
                    )}
                    <p className="text-xs text-muted">
                        {r.created_ago} · {bnDigits(r.responders)} জন রাজি
                    </p>
                </div>
            </Card>

            <div className="mt-5">
                {viewer === 'owner' && <OwnerPanel {...props} />}
                {viewer !== 'owner' && <DonorPanel {...props} />}
            </div>
        </div>
    );
}

function Info({
    icon,
    bn,
    en,
}: {
    icon: React.ReactNode;
    bn: React.ReactNode;
    en: React.ReactNode;
}) {
    return (
        <div className="flex items-start gap-3">
            <span className="mt-0.5 text-forest-600 [&_svg]:size-5">
                {icon}
            </span>
            <Bi bn={bn} en={en} stack className="font-medium" />
        </div>
    );
}

function DonorPanel({
    request: r,
    token,
    myResponse,
    canOffer,
    donorGroup,
    compatible,
    viewer,
}: Props) {
    const user = usePage().props.auth.user;
    const active = r.status === 'open' || r.status === 'matched';
    const [busy, setBusy] = useState(false);
    const answer = (status: string) =>
        router.post(
            `/r/${r.code}/respond`,
            { status, token },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );

    if (myResponse === 'can_donate' || myResponse === 'donated') {
        return (
            <Card className="p-5">
                <div className="mb-3 flex items-center gap-2 font-semibold text-forest-800">
                    <CheckIcon className="size-5 text-forest-600" />
                    {myResponse === 'donated'
                        ? 'আপনি রক্ত দিয়েছেন। ধন্যবাদ!'
                        : 'আপনি রাজি হয়েছেন। ধন্যবাদ!'}
                </div>
                {r.contact_phone && (
                    <a
                        href={telHref(r.contact_phone)}
                        className="flex items-center gap-3 rounded-card bg-forest-900 p-4 text-white hover:bg-forest-800"
                    >
                        <span className="flex size-11 items-center justify-center rounded-full bg-amber-brand text-forest-900">
                            <PhoneIcon className="size-5" />
                        </span>
                        <span className="flex-1">
                            <span className="block text-sm text-forest-200">
                                {r.contact_name} — কল করুন
                            </span>
                            <span className="text-xl font-bold tabular-nums">
                                {r.contact_phone}
                            </span>
                        </span>
                    </a>
                )}
                {active && myResponse === 'can_donate' && (
                    <div className="mt-4 grid grid-cols-2 gap-2">
                        <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => answer('donated')}
                        >
                            রক্ত দিয়েছি
                        </Button>
                        <Button
                            variant="outline"
                            disabled={busy}
                            onClick={() => answer('withdrawn')}
                        >
                            আর পারছি না
                        </Button>
                    </div>
                )}
            </Card>
        );
    }

    if (viewer === 'donor' || canOffer) {
        if (!active)
            return (
                <Alert>
                    এই অনুরোধ আর খোলা নেই। ধন্যবাদ! · This request is closed.
                </Alert>
            );
        if (donorGroup && !compatible.includes(donorGroup)) {
            return (
                <Alert tone="warning">
                    আপনার গ্রুপ ({groupLabel(donorGroup)}) এই রোগীর সাথে মেলে না।
                </Alert>
            );
        }
        return (
            <Card className="p-5">
                <div className="mb-1 text-lg font-bold text-forest-900">
                    আপনি কি রক্ত দিতে পারবেন?
                </div>
                <p lang="en" className="mb-4 text-sm text-muted">
                    Can you give? If yes, you'll see the family's number and
                    they'll get yours.
                </p>
                {myResponse === 'cannot' && (
                    <p className="mb-3 text-sm text-muted">
                        আপনি আগে "না" বলেছিলেন। মত বদলালে নিচে চাপুন।
                    </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                    <Button
                        size="lg"
                        disabled={busy}
                        onClick={() => answer('can_donate')}
                    >
                        হ্যাঁ, পারব
                    </Button>
                    <Button
                        size="lg"
                        variant="outline"
                        disabled={busy || myResponse === 'cannot'}
                        onClick={() => answer('cannot')}
                    >
                        এবার না
                    </Button>
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                    <ShieldIcon className="size-4" /> শেষ রক্তদানের ১২০ দিন পর আবার
                    দেওয়া যায়।
                </p>
            </Card>
        );
    }

    return (
        <Card className="p-5">
            <div className="font-semibold text-forest-900">
                রক্ত দিতে পারেন: {compatible.map(groupLabel).join(', ')}
            </div>
            <p className="mt-1 text-sm text-muted">
                এই গ্রুপের কেউ হলে সাইন ইন করে "হ্যাঁ" বলুন। রক্তদাতা না হলে আগে যোগ দিন।
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
                {user ? (
                    <Link href="/join" className={buttonClass('primary')}>
                        রক্তদাতা হোন
                    </Link>
                ) : (
                    <>
                        <Link
                            href={`/login`}
                            className={buttonClass('primary')}
                        >
                            সাইন ইন করে সাহায্য করুন
                        </Link>
                        <Link href="/join" className={buttonClass('outline')}>
                            রক্তদাতা হোন
                        </Link>
                    </>
                )}
                <ShareButton />
            </div>
        </Card>
    );
}

function OwnerPanel({ request: r, responders }: Props) {
    const active = r.status === 'open' || r.status === 'matched';
    const close = (status: string) => {
        if (
            status !== 'fulfilled' &&
            !confirm('অনুরোধটি বন্ধ করবেন? দাতাদের আর জানানো হবে না।')
        )
            return;
        router.post(`/r/${r.code}/close`, { status }, { preserveScroll: true });
    };

    return (
        <div className="flex flex-col gap-4">
            {active && (
                <Alert tone="info">
                    {r.target_name ? (
                        <>
                            শুধু <b>{r.target_name}</b>-কে জানানো হয়েছে।
                        </>
                    ) : (
                        <>
                            {bnDigits(r.notified)} জন দাতাকে জানানো হয়েছে।
                            {r.escalation_level > 0 &&
                                ' কেউ সাড়া না দেওয়ায় আরও দাতাদের জানানো হয়েছে।'}
                        </>
                    )}{' '}
                    কেউ রাজি হলে এখানে ও এসএমএসে দেখবেন। এই পাতা নিজে থেকেই আপডেট
                    হয়।
                </Alert>
            )}

            <Card className="p-5">
                <h2 className="mb-3 flex items-center gap-2 font-bold text-forest-900">
                    <UserIcon className="size-5" /> রাজি দাতা{' '}
                    <small lang="en" className="font-normal">
                        Donors who said yes
                    </small>
                </h2>
                {responders.length === 0 ? (
                    <p className="text-sm text-muted">
                        এখনো কেউ সাড়া দেননি। · No one yet.
                    </p>
                ) : (
                    <ul className="flex flex-col gap-2.5">
                        {responders.map((d) => (
                            <li
                                key={d.id}
                                className="flex flex-wrap items-center gap-3 rounded-control border border-line p-3"
                            >
                                {d.group && (
                                    <GroupBadge group={d.group} size="sm" />
                                )}
                                <div className="min-w-0 flex-1">
                                    <div className="font-semibold">
                                        {d.name}
                                    </div>
                                    <div className="text-xs text-muted">
                                        {d.batch && (
                                            <>এসএসসি {bnDigits(d.batch)} · </>
                                        )}
                                        {d.place} · {d.at}
                                    </div>
                                </div>
                                <a
                                    href={telHref(d.phone)}
                                    className={buttonClass('secondary', 'sm')}
                                >
                                    <PhoneIcon className="size-4" /> {d.phone}
                                </a>
                                {d.status === 'donated' ? (
                                    <Pill className="bg-forest-50 text-forest-700">
                                        <CheckIcon className="size-3.5" />{' '}
                                        দিয়েছেন
                                    </Pill>
                                ) : (
                                    active && (
                                        <button
                                            type="button"
                                            className={buttonClass(
                                                'outline',
                                                'sm',
                                            )}
                                            onClick={() =>
                                                router.post(
                                                    `/r/${r.code}/donors/${d.id}/donated`,
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            রক্ত দিয়েছেন ✓
                                        </button>
                                    )
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {active && (
                <Card className="flex flex-col gap-3 p-5">
                    <div className="font-semibold text-forest-900">
                        রক্ত পেয়েছেন?{' '}
                        <small lang="en" className="font-normal">
                            Got the blood?
                        </small>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-muted">পাওয়া ব্যাগ:</span>
                        {Array.from({ length: r.units + 1 }, (_, n) => (
                            <button
                                key={n}
                                type="button"
                                onClick={() =>
                                    router.post(
                                        `/r/${r.code}/received`,
                                        { units_received: n },
                                        { preserveScroll: true },
                                    )
                                }
                                className={
                                    n === r.units_received
                                        ? 'size-10 rounded-full bg-forest-900 font-bold text-white'
                                        : 'size-10 rounded-full border border-line bg-white font-bold'
                                }
                            >
                                {bnDigits(n)}
                            </button>
                        ))}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <Button
                            variant="secondary"
                            onClick={() => close('fulfilled')}
                        >
                            <CheckIcon className="size-5" /> সব রক্ত পেয়েছি
                        </Button>
                        <Button
                            variant="danger-outline"
                            onClick={() => close('cancelled')}
                        >
                            আর দরকার নেই
                        </Button>
                    </div>
                </Card>
            )}
            <ShareButton />
        </div>
    );
}

function ShareButton() {
    const [copied, setCopied] = useState(false);
    const share = async () => {
        const url =
            window.location.origin +
            window.location.pathname.split('/').slice(0, 3).join('/');
        if (navigator.share) {
            try {
                await navigator.share({ title: document.title, url });
                return;
            } catch {
                /* cancelled */
            }
        }
        await navigator.clipboard?.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };
    return (
        <button
            type="button"
            onClick={share}
            className={buttonClass('outline')}
        >
            {copied ? 'লিংক কপি হয়েছে ✓' : 'শেয়ার করুন · Share'}
        </button>
    );
}
