import { Head, Link } from '@inertiajs/react';
import { Bi } from '@/components/bi';
import { RequestCard } from '@/components/cards';
import { DropPlusIcon, HeartIcon, SearchIcon } from '@/components/icons';
import { ButtonLink } from '@/components/ui';
import { GROUPS, bnDigits, groupLabel } from '@/lib/blood';
import type { BloodGroup, RequestCard as Req } from '@/types';

type Props = {
    canGive: Record<BloodGroup, number>;
    stats: {
        ready: number;
        donors: number;
        open: number;
        fulfilledMonth: number;
        fulfilledAll: number;
    };
    openRequests: Req[];
};

export default function Home({ canGive, stats, openRequests }: Props) {
    return (
        <>
            <Head title="রক্ত খুঁজুন, রক্ত দিন" />

            <section className="bg-forest-900 text-white">
                <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-10 md:grid-cols-[1.1fr_1fr] md:items-center md:pt-14 md:pb-16">
                    <div className="fade-in">
                        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-amber-brand">
                            <HeartIcon className="size-3.5" /> প্রাক্তন সবুজিয়ান
                            পরিষদ
                        </p>
                        <h1 className="text-3xl leading-tight font-bold md:text-5xl md:leading-tight">
                            রক্ত দরকার?
                            <br />
                            <span className="text-amber-brand">
                                রোগীর গ্রুপে চাপুন।
                            </span>
                        </h1>
                        <p lang="en" className="mt-2 text-forest-200">
                            Need blood? Tap the patient's group.
                        </p>
                        <p className="mt-4 max-w-md text-forest-100">
                            {bnDigits(stats.donors)} জন রক্তদাতা — সবুজিয়ান পরিবারের
                            সদস্য ও স্বেচ্ছাসেবী। এখনই{' '}
                            <b className="text-white">
                                {bnDigits(stats.ready)} জন
                            </b>{' '}
                            রক্ত দিতে প্রস্তুত।
                        </p>
                    </div>

                    <div className="fade-in rounded-3xl bg-white p-4 text-ink shadow-2xl md:p-5">
                        <div className="mb-3 flex items-baseline justify-between px-1">
                            <Bi
                                bn="রোগীর রক্তের গ্রুপ"
                                en="Patient's group"
                                className="font-semibold text-forest-900"
                            />
                            <span className="text-xs text-muted">প্রস্তুত দাতা</span>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                            {GROUPS.map((g) => (
                                <Link
                                    key={g}
                                    href={`/donors?group=${encodeURIComponent(g)}`}
                                    prefetch
                                    className="flex flex-col items-center justify-center rounded-2xl border-2 border-blood-100 bg-blood-50 py-3 transition hover:-translate-y-0.5 hover:border-blood-600 hover:bg-blood-600 hover:text-white active:scale-95 [&:hover_small]:text-white/80"
                                >
                                    <span className="text-2xl font-bold tabular-nums">
                                        {groupLabel(g)}
                                    </span>
                                    <small className="mt-0.5 text-[0.7rem] text-blood-700">
                                        {bnDigits(canGive[g] ?? 0)} জন
                                    </small>
                                </Link>
                            ))}
                        </div>
                        <ButtonLink
                            href="/requests/new"
                            size="lg"
                            className="mt-4 w-full"
                        >
                            <DropPlusIcon className="size-5" />
                            <Bi
                                bn="সবাইকে অনুরোধ পাঠান"
                                en="Request blood"
                                enClassName="text-white/80"
                            />
                        </ButtonLink>
                    </div>
                </div>
            </section>

            <section className="mx-auto -mt-1 max-w-6xl px-4">
                <dl className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-b-card border border-t-0 border-line bg-white text-center shadow-card">
                    {[
                        [stats.ready, 'প্রস্তুত দাতা', 'Ready donors'],
                        [stats.open, 'খোলা অনুরোধ', 'Open requests'],
                        [stats.fulfilledAll, 'রক্ত পেয়েছেন', 'Helped'],
                    ].map(([n, bn, en]) => (
                        <div key={en} className="flex flex-col px-2 py-4">
                            <dt className="order-2 text-xs text-muted">
                                {bn}{' '}
                                <span lang="en" className="hidden sm:inline">
                                    · {en}
                                </span>
                            </dt>
                            <dd className="order-1 text-2xl font-bold text-forest-900 tabular-nums">
                                {bnDigits(n)}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            {openRequests.length > 0 && (
                <section className="mx-auto mt-10 max-w-6xl px-4">
                    <div className="mb-4 flex items-end justify-between">
                        <h2 className="text-xl font-bold text-forest-900">
                            এখন রক্ত দরকার{' '}
                            <small lang="en" className="text-sm">
                                Needed now
                            </small>
                        </h2>
                        <Link
                            href="/requests"
                            className="text-sm font-semibold text-blood-600 hover:underline"
                        >
                            সব দেখুন →
                        </Link>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                        {openRequests.map((r) => (
                            <RequestCard key={r.code} r={r} />
                        ))}
                    </div>
                </section>
            )}

            <section className="mx-auto mt-10 grid max-w-6xl gap-3 px-4 md:grid-cols-3">
                {[
                    {
                        href: '/requests/new',
                        icon: DropPlusIcon,
                        bn: 'রক্ত চাই',
                        en: 'Request blood',
                        text: 'একবার পূরণ করুন, মিলে যাওয়া সব প্রস্তুত দাতা এসএমএস পাবেন।',
                        tone: 'bg-blood-600 text-white',
                    },
                    {
                        href: '/donors',
                        icon: SearchIcon,
                        bn: 'দাতা খুঁজুন',
                        en: 'Find a donor',
                        text: 'গ্রুপ, জেলা, নাম বা ব্যাচ দিয়ে খুঁজে একজনকে সরাসরি অনুরোধ পাঠান।',
                        tone: 'bg-forest-900 text-white',
                    },
                    {
                        href: '/join',
                        icon: HeartIcon,
                        bn: 'রক্তদাতা হোন',
                        en: 'Become a donor',
                        text: 'এক মিনিটে যোগ দিন। ফোন নম্বর কখনো প্রকাশ করা হয় না।',
                        tone: 'bg-amber-brand text-forest-900',
                    },
                ].map((c) => (
                    <Link
                        key={c.href}
                        href={c.href}
                        className="group flex gap-4 rounded-card border border-line bg-white p-5 shadow-card transition hover:-translate-y-0.5"
                    >
                        <span
                            className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${c.tone}`}
                        >
                            <c.icon className="size-6" />
                        </span>
                        <span>
                            <Bi
                                bn={c.bn}
                                en={c.en}
                                stack
                                className="font-bold text-forest-900"
                            />
                            <span className="mt-1.5 block text-sm text-muted">
                                {c.text}
                            </span>
                        </span>
                    </Link>
                ))}
            </section>

            <section className="mx-auto mt-12 mb-14 max-w-6xl px-4">
                <h2 className="mb-5 text-xl font-bold text-forest-900">
                    কীভাবে কাজ করে{' '}
                    <small lang="en" className="text-sm">
                        How it works
                    </small>
                </h2>
                <ol className="grid gap-4 md:grid-cols-3">
                    {[
                        [
                            'অনুরোধ পাঠান',
                            'রোগীর গ্রুপ, হাসপাতাল, তারিখ। আপনার নম্বর এসএমএস কোডে নিশ্চিত হয়।',
                        ],
                        [
                            'দাতারা এসএমএস পান',
                            'মিলে যাওয়া প্রস্তুত দাতারা লিংকে চেপে "হ্যাঁ" বা "না" বলেন।',
                        ],
                        [
                            'সরাসরি যোগাযোগ',
                            'কেউ "হ্যাঁ" বললে তার নাম ও নম্বর আপনাকে এসএমএসে পাঠানো হয়।',
                        ],
                    ].map(([t, d], i) => (
                        <li
                            key={t}
                            className="flex gap-4 rounded-card bg-forest-50 p-5"
                        >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-forest-900 font-bold text-amber-brand">
                                {bnDigits(i + 1)}
                            </span>
                            <div>
                                <div className="font-semibold text-forest-900">
                                    {t}
                                </div>
                                <p className="mt-1 text-sm text-muted">{d}</p>
                            </div>
                        </li>
                    ))}
                </ol>
                <p className="mt-6 text-center text-sm text-muted">
                    <Link
                        href="/eligibility"
                        className="font-medium text-forest-700 underline underline-offset-4"
                    >
                        কে রক্ত দিতে পারেন?
                    </Link>{' '}
                    ·{' '}
                    <Link
                        href="/leaderboard"
                        className="font-medium text-forest-700 underline underline-offset-4"
                    >
                        শীর্ষ রক্তদাতা
                    </Link>{' '}
                    ·{' '}
                    <Link
                        href="/camps"
                        className="font-medium text-forest-700 underline underline-offset-4"
                    >
                        রক্তদান ক্যাম্প
                    </Link>
                </p>
            </section>
        </>
    );
}
