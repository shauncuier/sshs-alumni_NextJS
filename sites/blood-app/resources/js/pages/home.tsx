import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from '@/components/bi';
import { DistrictSelect } from '@/components/blood';
import { RequestCard, rowList } from '@/components/cards';
import {
    BuildingIcon,
    CheckIcon,
    ClockIcon,
    DropPlusIcon,
    HeartIcon,
    InfoIcon,
    MapPinIcon,
    PhoneIcon,
    SearchIcon,
    ShieldIcon,
} from '@/components/icons';
import { buttonClass } from '@/components/ui';
import { GROUPS, bnDigits, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { BloodGroup, DivisionOption, RequestCard as Req } from '@/types';

type Faq = { q: string; q_en: string; a: string; a_en: string };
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
    compatible: Record<BloodGroup, BloodGroup[]>;
    districts: DivisionOption[];
    defaultDistrict: string;
    gapDays: number;
    hasBanks: boolean;
    faq: Faq[];
};

function SectionTitle({ bn, en, id }: { bn: string; en: string; id?: string }) {
    return (
        <h2 id={id} className="text-xl font-bold text-forest-900 md:text-2xl">
            {bn}{' '}
            <small lang="en" className="text-sm font-medium text-muted">
                {en}
            </small>
        </h2>
    );
}

export default function Home({
    canGive,
    stats,
    openRequests,
    compatible,
    districts,
    defaultDistrict,
    gapDays,
    hasBanks,
    faq,
}: Props) {
    const [group, setGroup] = useState<BloodGroup | null>(null);
    const [district, setDistrict] = useState(defaultDistrict);
    const query = new URLSearchParams({
        ...(group ? { group } : {}),
        district,
    }).toString();

    return (
        <>
            <Head title="জরুরি রক্ত খুঁজুন, রক্ত দিন" />

            {/* 1. Hero: three taps to a request. */}
            <section className="rounded-b-[2rem] bg-linear-to-br from-blood-600 via-blood-700 to-[#5a0c16] text-white md:rounded-b-[3rem]">
                <div className="mx-auto grid max-w-6xl gap-5 px-4 pt-5 pb-8 md:grid-cols-[1fr_1.05fr] md:items-center md:gap-8 md:gap-12 md:pt-14 md:pb-16">
                    <div className="">
                        <p className="mb-2.5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white md:mb-3">
                            <HeartIcon className="size-3.5" /> প্রাক্তন সবুজিয়ান
                            পরিষদের বিনামূল্যে সেবা
                        </p>
                        <h1 className="text-[1.7rem] leading-tight font-bold md:text-5xl md:leading-tight">
                            জরুরি রক্ত দরকার?
                            <br />
                            <span className="text-amber-brand">
                                এক মিনিটে দাতাদের জানান।
                            </span>
                        </h1>
                        <p
                            lang="en"
                            className="mt-1.5 text-sm text-white/75 md:mt-2 md:text-base"
                        >
                            Need blood urgently? Reach ready donors in a minute.
                        </p>
                        <p className="mt-4 hidden max-w-md text-white/85 sm:block">
                            {bnDigits(stats.donors)} জন রক্তদাতা — সবুজিয়ান পরিবারের
                            সদস্য ও স্বেচ্ছাসেবী। এখনই{' '}
                            <b className="text-white">
                                {bnDigits(stats.ready)} জন
                            </b>{' '}
                            রক্ত দিতে প্রস্তুত।
                        </p>
                        <ul className="mt-5 hidden flex-col gap-2 text-sm text-white/90 md:flex">
                            {[
                                ['সম্পূর্ণ বিনামূল্যে', 'Free, always'],
                                [
                                    'মিলে যাওয়া দাতারা সাথে সাথে এসএমএস পান',
                                    'Matching donors get an SMS at once',
                                ],
                                [
                                    'দাতা রাজি হলে তার নম্বর আপনার কাছে আসে',
                                    'You get the donor’s number when they agree',
                                ],
                            ].map(([bn, en]) => (
                                <li key={en} className="flex items-start gap-2">
                                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-amber-brand" />
                                    <Bi
                                        bn={bn}
                                        en={en}
                                        enClassName="!text-white/70"
                                    />
                                </li>
                            ))}
                        </ul>
                    </div>

                    <section
                        className="rounded-card bg-white p-4 text-ink shadow-lift md:p-6"
                        aria-labelledby="quick-request"
                    >
                        <h2
                            id="quick-request"
                            className="mb-3 flex items-baseline justify-between px-1"
                        >
                            <Bi
                                bn="① রোগীর রক্তের গ্রুপ"
                                en="Patient's group"
                                className="font-semibold text-forest-900"
                            />
                            <span className="hidden shrink-0 text-xs text-muted sm:inline">
                                প্রস্তুত দাতা
                            </span>
                        </h2>
                        <div
                            className="grid grid-cols-4 gap-2"
                            role="group"
                            aria-label="Patient's blood group"
                        >
                            {GROUPS.map((g) => {
                                const on = group === g;
                                return (
                                    <button
                                        key={g}
                                        type="button"
                                        aria-pressed={on}
                                        onClick={() => setGroup(on ? null : g)}
                                        className={cn(
                                            'flex flex-col items-center justify-center rounded-2xl border-2 py-2.5 transition-[background-color,border-color,box-shadow] active:scale-95',
                                            on
                                                ? 'border-blood-600 bg-blood-600 text-white shadow-glow'
                                                : 'border-transparent bg-blood-50 text-blood-700 hover:border-blood-500',
                                        )}
                                    >
                                        <span className="font-display text-2xl leading-tight font-bold tabular-nums md:text-3xl">
                                            {groupLabel(g)}
                                        </span>
                                        <small
                                            className={cn(
                                                'mt-0.5 text-xs',
                                                on
                                                    ? 'text-white/85'
                                                    : 'text-blood-700',
                                            )}
                                        >
                                            {bnDigits(canGive[g] ?? 0)} জন
                                        </small>
                                    </button>
                                );
                            })}
                        </div>

                        <label
                            htmlFor="quick-district"
                            className="mt-4 mb-1.5 block px-1 font-semibold text-forest-900"
                        >
                            <Bi bn="② হাসপাতাল কোন জেলায়" en="District" />
                        </label>
                        <DistrictSelect
                            id="quick-district"
                            districts={districts}
                            value={district}
                            onChange={setDistrict}
                            className="h-12 w-full"
                        />

                        <p
                            className="mt-3 min-h-10 rounded-control bg-paper px-3 py-2 text-sm text-muted"
                            aria-live="polite"
                        >
                            {group ? (
                                <>
                                    <b className="text-forest-900">
                                        {groupLabel(group)}
                                    </b>{' '}
                                    রোগীকে দিতে পারেন:{' '}
                                    {compatible[group]
                                        .map(groupLabel)
                                        .join(', ')}{' '}
                                    — সব জেলায়{' '}
                                    <b className="text-forest-900">
                                        {bnDigits(canGive[group] ?? 0)} জন
                                    </b>{' '}
                                    প্রস্তুত।
                                </>
                            ) : (
                                'গ্রুপ জানা না থাকলেও অনুরোধ পাঠাতে পারবেন।'
                            )}
                        </p>

                        <Link
                            href={`/requests/new?${query}`}
                            className={buttonClass(
                                'primary',
                                'lg',
                                'mt-3 w-full',
                            )}
                        >
                            <DropPlusIcon className="size-5" />
                            <Bi
                                bn="③ অনুরোধ পাঠান"
                                en="Request blood"
                                enClassName="text-white/80"
                            />
                        </Link>
                        <div className="mt-3 flex items-center justify-between gap-2 px-1 text-xs text-muted">
                            <span>আপনার ফোনে একটি কোড যাবে।</span>
                            <Link
                                href={`/donors?${query}`}
                                className="inline-flex items-center gap-1 font-semibold text-forest-700 hover:underline"
                            >
                                <SearchIcon className="size-3.5" />
                                দাতাদের দেখুন
                            </Link>
                        </div>
                    </section>
                </div>
            </section>

            {/* 2. Live numbers. */}
            <section
                className="relative mx-auto -mt-6 max-w-6xl px-4 md:-mt-8"
                aria-label="Numbers"
            >
                <dl className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-card bg-white text-center shadow-lift">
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
                            <dd className="order-1 num text-3xl font-bold text-forest-900">
                                {bnDigits(n)}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            {/* 3. Requests open now. */}
            {openRequests.length > 0 && (
                <section className="mx-auto mt-12 max-w-6xl px-4">
                    <div className="mb-4 flex items-end justify-between gap-3">
                        <div>
                            <SectionTitle bn="এখন রক্ত দরকার" en="Needed now" />
                            <p className="mt-1 text-sm text-muted">
                                আপনি দিতে পারলে অনুরোধে চেপে সাড়া দিন।
                            </p>
                        </div>
                        <Link
                            href="/requests"
                            className="shrink-0 text-sm font-semibold text-blood-600 hover:underline"
                        >
                            সব দেখুন →
                        </Link>
                    </div>
                    <div className={rowList}>
                        {openRequests.map((r) => (
                            <RequestCard key={r.code} r={r} />
                        ))}
                    </div>
                </section>
            )}

            {/* 4. Practical help for a family that is waiting. */}
            <section className="mx-auto mt-12 max-w-6xl px-4">
                <SectionTitle bn="অনুরোধ পাঠানোর পর যা করবেন" en="While you wait" />
                <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        {
                            icon: BuildingIcon,
                            t: 'হাসপাতালে নিশ্চিত হোন',
                            d: 'ব্লাড ব্যাংক থেকে রোগীর গ্রুপ, কয় ব্যাগ আর কখনের মধ্যে লাগবে জেনে নিন।',
                        },
                        {
                            icon: PhoneIcon,
                            t: 'ফোন খোলা রাখুন',
                            d: 'রাজি হওয়া দাতা অনুরোধে দেওয়া নম্বরে ফোন করবেন। নম্বরটি ব্যস্ত বা বন্ধ রাখবেন না।',
                        },
                        {
                            icon: MapPinIcon,
                            t: 'সঠিক ঠিকানা দিন',
                            d: 'দাতাকে হাসপাতাল, ওয়ার্ড/বেড নম্বর আর ব্লাড ব্যাংক কোথায় তা পরিষ্কার জানান।',
                        },
                        {
                            icon: ShieldIcon,
                            t: 'রক্ত কেনাবেচা নয়',
                            d: 'টাকার বিনিময়ে রক্ত দেওয়া পেশাদার দাতা এড়িয়ে চলুন। এটি রোগীর জন্য নিরাপদ নয়।',
                        },
                    ].map((c) => (
                        <li
                            key={c.t}
                            className="flex gap-3 rounded-card bg-white p-4 shadow-card"
                        >
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-blood-50 text-blood-600">
                                <c.icon className="size-5" />
                            </span>
                            <div>
                                <div className="font-semibold text-forest-900">
                                    {c.t}
                                </div>
                                <p className="mt-1 text-sm text-muted">{c.d}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            {/* 5. How it works. */}
            <section className="mx-auto mt-12 max-w-6xl px-4">
                <SectionTitle bn="কীভাবে কাজ করে" en="How it works" />
                <ol className="mt-5 grid gap-3 md:grid-cols-3">
                    {[
                        [
                            'অনুরোধ পাঠান',
                            'রোগীর গ্রুপ, হাসপাতাল আর তারিখ দিন। আপনার নম্বর এসএমএস কোডে নিশ্চিত হয়।',
                        ],
                        [
                            'দাতারা এসএমএস পান',
                            'মিলে যাওয়া প্রস্তুত দাতারা লিংকে চেপে "হ্যাঁ" বা "না" বলেন। কেউ রাজি না হলে আরও দাতাকে জানানো হয়।',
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
            </section>

            {/* 6. Who can give to whom; follows the group picked above. */}
            <section className="mx-auto mt-12 max-w-6xl px-4">
                <SectionTitle
                    bn="কে কাকে রক্ত দিতে পারেন"
                    en="Who can give to whom"
                />
                <p className="mt-1 text-sm text-muted">
                    লাল রক্তকণিকার (whole blood / RBC) সাধারণ নিয়ম। চূড়ান্ত সিদ্ধান্ত
                    হাসপাতালের ক্রসম্যাচ।
                </p>
                <div className="mt-5 overflow-hidden rounded-card bg-white shadow-card">
                    <table className="w-full text-sm">
                        <thead className="bg-paper text-left text-xs text-muted">
                            <tr>
                                <th className="px-4 py-2.5 font-semibold">
                                    রোগী · Patient
                                </th>
                                <th className="px-4 py-2.5 font-semibold">
                                    যাদের রক্ত নিতে পারেন · Can receive from
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {GROUPS.map((g) => (
                                <tr
                                    key={g}
                                    className={cn(group === g && 'bg-blood-50')}
                                >
                                    <th
                                        scope="row"
                                        className="px-4 py-2.5 text-left font-display text-lg font-bold text-blood-700 tabular-nums"
                                    >
                                        {groupLabel(g)}
                                    </th>
                                    <td className="px-4 py-2.5">
                                        <span className="flex flex-wrap gap-1.5">
                                            {compatible[g].map((d) => (
                                                <span
                                                    key={d}
                                                    className="rounded-tag border border-line px-2 py-0.5 font-display text-sm font-semibold text-forest-800 tabular-nums"
                                                >
                                                    {groupLabel(d)}
                                                </span>
                                            ))}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* 7. Become a donor. */}
            <section className="mx-auto mt-12 max-w-6xl px-4">
                <div className="grid gap-6 overflow-hidden rounded-card bg-amber-soft p-6 md:grid-cols-[1.2fr_1fr] md:items-center md:p-10">
                    <div>
                        <p className="text-sm font-semibold text-blood-700">
                            সবুজিয়ানরা, এগিয়ে আসুন · Alumni, step up
                        </p>
                        <h2 className="mt-1 text-2xl font-bold text-forest-900 md:text-3xl">
                            রক্ত দিন, একটি জীবন বাঁচান।
                        </h2>
                        <p className="mt-3 text-forest-800">
                            রক্ত দিতে ১০–১৫ মিনিট লাগে, আর {bnDigits(gapDays)} দিন
                            পর আবার দিতে পারেন। পরিষদের সদস্যদের রক্তের গ্রুপ দেওয়া
                            থাকলে আপনি আগে থেকেই তালিকায় আছেন — সাইন ইন করে দেখে
                            নিন।
                        </p>
                        <div className="mt-5 flex flex-wrap gap-3">
                            <Link
                                href="/join"
                                className={buttonClass('primary', 'lg')}
                            >
                                <HeartIcon className="size-5" />
                                <Bi
                                    bn="রক্তদাতা হোন"
                                    en="Become a donor"
                                    enClassName="text-white/80"
                                />
                            </Link>
                            <Link
                                href="/eligibility"
                                className={buttonClass('secondary', 'lg')}
                            >
                                কে দিতে পারেন?
                            </Link>
                        </div>
                    </div>
                    <ul className="flex flex-col gap-3">
                        {[
                            {
                                icon: ShieldIcon,
                                t: 'নম্বর কখনো প্রকাশ হয় না',
                                d: 'শুধু আপনি রাজি হলে রোগীর পরিবার নম্বর পায়।',
                            },
                            {
                                icon: CheckIcon,
                                t: 'প্রতিবার আপনার সিদ্ধান্ত',
                                d: 'প্রতিটি অনুরোধে "হ্যাঁ" বা "না" বলুন।',
                            },
                            {
                                icon: ClockIcon,
                                t: 'যেকোনো সময় বিরতি',
                                d: 'অসুস্থ বা ব্যস্ত থাকলে এক চাপে বিরতি নিন।',
                            },
                        ].map((c) => (
                            <li
                                key={c.t}
                                className="flex gap-3 rounded-card bg-white/70 p-4"
                            >
                                <c.icon className="mt-0.5 size-5 shrink-0 text-forest-700" />
                                <div>
                                    <div className="font-semibold text-forest-900">
                                        {c.t}
                                    </div>
                                    <p className="text-sm text-muted">{c.d}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* 8. Questions people ask. */}
            <section
                className="mx-auto mt-12 max-w-3xl px-4"
                aria-labelledby="faq"
            >
                <SectionTitle id="faq" bn="প্রায়ই জিজ্ঞাসিত প্রশ্ন" en="Questions" />
                <div className="mt-5 divide-y divide-line overflow-hidden rounded-card bg-white shadow-card">
                    {faq.map((f) => (
                        <details key={f.q_en} className="group">
                            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-5 py-4 font-semibold text-forest-900 hover:bg-paper [&::-webkit-details-marker]:hidden">
                                <Bi bn={f.q} en={f.q_en} stack />
                                <span
                                    aria-hidden
                                    className="mt-0.5 text-xl leading-none text-blood-600 transition group-open:rotate-45"
                                >
                                    +
                                </span>
                            </summary>
                            <div className="px-5 pb-4 text-sm text-ink">
                                <p>{f.a}</p>
                                <p lang="en" className="mt-1.5 text-muted">
                                    {f.a_en}
                                </p>
                            </div>
                        </details>
                    ))}
                </div>
            </section>

            {/* 9. More on the site. */}
            <nav
                aria-label="More"
                className="mx-auto mt-10 mb-14 flex max-w-6xl flex-wrap justify-center gap-2 px-4"
            >
                {[
                    {
                        href: '/eligibility',
                        label: 'কে রক্ত দিতে পারেন',
                        Icon: InfoIcon,
                    },
                    { href: '/camps', label: 'রক্তদান ক্যাম্প', Icon: HeartIcon },
                    {
                        href: '/leaderboard',
                        label: 'শীর্ষ রক্তদাতা',
                        Icon: CheckIcon,
                    },
                    ...(hasBanks
                        ? [
                              {
                                  href: '/banks',
                                  label: 'ব্লাড ব্যাংক',
                                  Icon: BuildingIcon,
                              },
                          ]
                        : []),
                ].map(({ href, label, Icon }) => (
                    <Link
                        key={href}
                        href={href}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-forest-800 hover:border-forest-600"
                    >
                        <Icon className="size-4" />
                        {label}
                    </Link>
                ))}
            </nav>
        </>
    );
}
